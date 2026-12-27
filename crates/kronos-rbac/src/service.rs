use std::collections::{BTreeSet, HashMap};
use std::sync::{Arc, OnceLock};
use std::time::{Duration, Instant};

use anyhow::Result;
use async_trait::async_trait;
use axum::http::StatusCode;
use chrono::Utc;
use kronos_auth::{PermissionResolver, Principal, Standing};
use kronos_http::ApiError;
use tokio::sync::RwLock;
use tracing::{info, warn};

use crate::directory::Directory;
use crate::model::{PermissionCatalog, PermissionGroup, RbacConfig};
use crate::store::RbacStore;

const CACHE_TTL: Duration = Duration::from_secs(30);

#[derive(Debug, Clone)]
struct CachedPermissions {
    at: Instant,
    permissions: BTreeSet<String>,
}

struct Inner {
    store: Arc<dyn RbacStore>,
    catalog: PermissionCatalog,
    config: RbacConfig,
    default_access_permissions: BTreeSet<String>,
    bootstrap_admin_groups: BTreeSet<String>,
    cache: RwLock<HashMap<String, CachedPermissions>>,
    directory: OnceLock<Directory>,
}

/// Shared RBAC service managing group permissions, `grp-<app>-*` auto-discovery, and resolution.
#[derive(Clone)]
pub struct RbacService {
    inner: Arc<Inner>,
}

impl std::fmt::Debug for RbacService {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("RbacService")
            .field("group_prefix", &self.inner.config.group_prefix)
            .field(
                "default_admin_group",
                &self.inner.config.default_admin_group,
            )
            .field(
                "default_access_group",
                &self.inner.config.default_access_group,
            )
            .finish_non_exhaustive()
    }
}

impl RbacService {
    pub fn new(
        store: Arc<dyn RbacStore>,
        catalog: PermissionCatalog,
        config: RbacConfig,
        default_access_permissions: impl IntoIterator<Item = &'static str>,
        bootstrap_admin_groups: impl IntoIterator<Item = String>,
    ) -> Self {
        let mut admins: BTreeSet<String> = config.admin_groups.iter().cloned().collect();
        admins.insert(config.default_admin_group.clone());
        admins.extend(bootstrap_admin_groups);

        let default_access_permissions = default_access_permissions
            .into_iter()
            .filter(|k| catalog.is_valid(k))
            .map(ToString::to_string)
            .collect();

        Self {
            inner: Arc::new(Inner {
                store,
                catalog,
                config,
                default_access_permissions,
                bootstrap_admin_groups: admins,
                cache: RwLock::new(HashMap::new()),
                directory: OnceLock::new(),
            }),
        }
    }

    /// Adds the people and groups of the identity provider; `None` leaves the service without.
    #[must_use]
    pub fn with_directory(self, directory: Option<Directory>) -> Self {
        if let Some(directory) = directory {
            let _ = self.inner.directory.set(directory);
        }
        self
    }

    pub fn directory(&self) -> Option<&Directory> {
        self.inner.directory.get()
    }

    pub fn catalog(&self) -> PermissionCatalog {
        self.inner.catalog
    }

    pub fn config(&self) -> &RbacConfig {
        &self.inner.config
    }

    pub fn admin_group_names(&self) -> Vec<String> {
        self.inner.bootstrap_admin_groups.iter().cloned().collect()
    }

    pub fn is_degraded(&self) -> bool {
        self.inner.store.is_degraded()
    }

    /// Seeds the built-in admin (`grp-<app>-admin`) and standard access (`grp-<app>-access`)
    /// groups if they do not exist yet. Existing user edits to `grp-<app>-access` are preserved.
    pub async fn ensure_defaults(&self) -> Result<()> {
        let now = Utc::now();
        let all_perms = self.inner.catalog.all_keys();
        let admin_name = &self.inner.config.default_admin_group;

        match self.inner.store.get_group(admin_name).await? {
            None => {
                let admin = PermissionGroup {
                    name: admin_name.clone(),
                    description: Some("Built-in full administrator group".to_string()),
                    permissions: all_perms,
                    builtin: true,
                    auto_discovered: false,
                    updated_at: now,
                };
                self.inner.store.upsert_group(&admin).await?;
                info!(group = %admin_name, "seeded built-in RBAC admin group");
            }
            Some(mut existing) => {
                let mut changed = !existing.builtin;
                existing.builtin = true;
                for required in ["rbac.read", "rbac.manage"] {
                    if self.inner.catalog.is_valid(required)
                        && existing.permissions.insert(required.to_string())
                    {
                        changed = true;
                    }
                }
                if changed {
                    existing.updated_at = now;
                    self.inner.store.upsert_group(&existing).await?;
                }
            }
        }

        let access_name = &self.inner.config.default_access_group;
        if self.inner.store.get_group(access_name).await?.is_none() {
            let access = PermissionGroup {
                name: access_name.clone(),
                description: Some("Built-in standard user access group".to_string()),
                permissions: self.inner.default_access_permissions.clone(),
                builtin: true,
                auto_discovered: false,
                updated_at: now,
            };
            self.inner.store.upsert_group(&access).await?;
            info!(group = %access_name, "seeded built-in RBAC default access group");
        }

        self.invalidate_cache().await;
        Ok(())
    }

    pub async fn list_groups(&self) -> Result<Vec<PermissionGroup>> {
        let mut groups = self.inner.store.list_groups().await?;
        groups.sort_by(|a, b| b.builtin.cmp(&a.builtin).then_with(|| a.name.cmp(&b.name)));
        Ok(groups)
    }

    pub async fn upsert_group(
        &self,
        name: &str,
        description: Option<String>,
        permissions: Vec<String>,
    ) -> std::result::Result<PermissionGroup, ApiError> {
        if self.is_degraded() {
            return Err(
                ApiError::new(StatusCode::SERVICE_UNAVAILABLE, "rbac_store_readonly")
                    .detail("RBAC persistence path is not writable; group changes cannot be saved"),
            );
        }

        let trimmed = name.trim();
        if trimmed.is_empty() || trimmed.contains('/') || trimmed.contains('\\') {
            return Err(ApiError::bad_request(
                "group name must be non-empty and cannot contain slashes",
            ));
        }

        let mut validated = BTreeSet::new();
        for perm in permissions {
            let key = perm.trim();
            if key.is_empty() {
                continue;
            }
            if !self.inner.catalog.is_valid(key) {
                return Err(ApiError::validation("invalid permission key")
                    .field("permissions", format!("unknown permission '{key}'")));
            }
            validated.insert(key.to_string());
        }

        let existing = self
            .inner
            .store
            .get_group(trimmed)
            .await
            .map_err(ApiError::internal)?;

        let is_default_admin = trimmed == self.inner.config.default_admin_group;
        let is_default_access = trimmed == self.inner.config.default_access_group;
        let builtin =
            existing.as_ref().is_some_and(|g| g.builtin) || is_default_admin || is_default_access;

        if is_default_admin {
            for required in ["rbac.read", "rbac.manage"] {
                if self.inner.catalog.is_valid(required) {
                    validated.insert(required.to_string());
                }
            }
        }

        let group = PermissionGroup {
            name: trimmed.to_string(),
            description: match description {
                Some(raw) => {
                    let trimmed_desc = raw.trim();
                    (!trimmed_desc.is_empty()).then(|| trimmed_desc.to_string())
                }
                None => existing.and_then(|g| g.description),
            },
            permissions: validated,
            builtin,
            auto_discovered: false,
            updated_at: Utc::now(),
        };

        let saved = self
            .inner
            .store
            .upsert_group(&group)
            .await
            .map_err(ApiError::internal)?;
        self.invalidate_cache().await;
        Ok(saved)
    }

    pub async fn delete_group(&self, name: &str) -> std::result::Result<(), ApiError> {
        if self.is_degraded() {
            return Err(
                ApiError::new(StatusCode::SERVICE_UNAVAILABLE, "rbac_store_readonly")
                    .detail("RBAC persistence path is not writable; group changes cannot be saved"),
            );
        }

        let trimmed = name.trim();
        let Some(existing) = self
            .inner
            .store
            .get_group(trimmed)
            .await
            .map_err(ApiError::internal)?
        else {
            return Err(ApiError::not_found(format!("group '{trimmed}' not found")));
        };
        if existing.builtin
            || trimmed == self.inner.config.default_admin_group
            || trimmed == self.inner.config.default_access_group
        {
            return Err(ApiError::bad_request(format!(
                "built-in group '{trimmed}' cannot be deleted"
            )));
        }

        self.inner
            .store
            .delete_group(trimmed)
            .await
            .map_err(ApiError::internal)?;
        self.invalidate_cache().await;
        Ok(())
    }

    pub async fn invalidate_cache(&self) {
        let mut cache = self.inner.cache.write().await;
        cache.clear();
    }

    fn is_bootstrap_admin(&self, principal: &Principal) -> bool {
        principal.has_role("admin")
            || principal
                .groups
                .iter()
                .any(|g| self.inner.bootstrap_admin_groups.contains(g))
    }

    fn cache_key(principal: &Principal) -> String {
        format!(
            "{}\u{1f}{}\u{1f}{}",
            principal.subject,
            principal
                .roles
                .iter()
                .cloned()
                .collect::<Vec<_>>()
                .join(","),
            principal.groups.join("\u{1f}")
        )
    }
}

#[async_trait]
impl PermissionResolver for RbacService {
    async fn standing(&self, principal: &Principal, signed_in_at: Option<i64>) -> Standing {
        self.directory().map_or(Standing::Unknown, |directory| {
            directory.standing(principal, signed_in_at)
        })
    }

    async fn resolve_permissions(&self, principal: &Principal) -> Result<BTreeSet<String>> {
        let key = Self::cache_key(principal);
        {
            let cache = self.inner.cache.read().await;
            if let Some(hit) = cache.get(&key)
                && hit.at.elapsed() < CACHE_TTL
            {
                return Ok(hit.permissions.clone());
            }
        }

        let stored = self.inner.store.list_groups().await?;
        let mut by_name: HashMap<String, PermissionGroup> =
            stored.into_iter().map(|g| (g.name.clone(), g)).collect();

        // Auto-discover any Authentik group matching `grp-<app>-*` so admins can configure it
        // in the UI without typing its name manually. Newly discovered groups start with 0 perms.
        let prefix = &self.inner.config.group_prefix;
        if !prefix.is_empty() {
            for gname in &principal.groups {
                if gname.starts_with(prefix) && !by_name.contains_key(gname) {
                    let is_default_admin = gname == &self.inner.config.default_admin_group;
                    let is_default_access = gname == &self.inner.config.default_access_group;
                    let discovered = PermissionGroup {
                        name: gname.clone(),
                        description: Some("Auto-discovered from Authentik".to_string()),
                        permissions: if is_default_admin {
                            self.inner.catalog.all_keys()
                        } else if is_default_access {
                            self.inner.default_access_permissions.clone()
                        } else {
                            BTreeSet::new()
                        },
                        builtin: is_default_admin || is_default_access,
                        auto_discovered: !(is_default_admin || is_default_access),
                        updated_at: Utc::now(),
                    };
                    match self.inner.store.upsert_group(&discovered).await {
                        Ok(saved) => {
                            by_name.insert(saved.name.clone(), saved);
                        }
                        Err(err) => {
                            warn!(
                                group = %discovered.name,
                                error = %err,
                                "failed to persist auto-discovered RBAC group; continuing in-memory"
                            );
                            by_name.insert(discovered.name.clone(), discovered);
                        }
                    }
                }
            }
        }

        let mut resolved = BTreeSet::new();
        for gname in &principal.groups {
            if let Some(group) = by_name.get(gname) {
                resolved.extend(group.permissions.iter().cloned());
            }
        }

        if self.is_bootstrap_admin(principal) {
            resolved.extend(self.inner.catalog.all_keys());
            resolved.insert("*".to_string());
        }

        let mut cache = self.inner.cache.write().await;
        if cache.len() > 2048 {
            cache.retain(|_, v| v.at.elapsed() < CACHE_TTL);
        }
        cache.insert(
            key,
            CachedPermissions {
                at: Instant::now(),
                permissions: resolved.clone(),
            },
        );

        Ok(resolved)
    }
}
