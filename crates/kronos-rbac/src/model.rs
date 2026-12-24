use std::collections::BTreeSet;

use chrono::{DateTime, Utc};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

/// Granularity tier of an application permission.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AccessLevel {
    Read,
    Write,
    Manage,
}

/// Static metadata describing one assignable application action.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PermissionDef {
    pub key: &'static str,
    pub domain: &'static str,
    pub label: &'static str,
    pub description: &'static str,
    pub access: AccessLevel,
}

/// Catalog of all permissions supported by an application.
#[derive(Debug, Clone, Copy)]
pub struct PermissionCatalog {
    defs: &'static [PermissionDef],
}

impl PermissionCatalog {
    pub const fn new(defs: &'static [PermissionDef]) -> Self {
        Self { defs }
    }

    pub fn all(&self) -> &'static [PermissionDef] {
        self.defs
    }

    pub fn all_keys(&self) -> BTreeSet<String> {
        self.defs.iter().map(|d| d.key.to_string()).collect()
    }

    pub fn is_valid(&self, key: &str) -> bool {
        self.defs.iter().any(|d| d.key == key)
    }
}

/// A named permission group matched 1:1 by exact name against Authentik groups.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PermissionGroup {
    pub name: String,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub permissions: BTreeSet<String>,
    #[serde(default)]
    pub builtin: bool,
    #[serde(default)]
    pub auto_discovered: bool,
    pub updated_at: DateTime<Utc>,
}

/// Configuration for group naming conventions and bootstrap/builtin groups.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(default, deny_unknown_fields)]
pub struct RbacConfig {
    /// Prefix used to auto-discover Authentik groups belonging to this service (e.g. `grp-halcyon-`).
    pub group_prefix: String,
    /// Authentik group names treated as full-permission bootstrap administrators.
    pub admin_groups: Vec<String>,
    /// Built-in standard user group seeded at startup (e.g. `grp-halcyon-access`).
    pub default_access_group: String,
    /// Built-in administrator group seeded at startup (e.g. `grp-halcyon-admin`).
    pub default_admin_group: String,
    /// People and groups of the identity provider, to choose from when giving rights.
    pub directory: crate::directory::DirectoryConfig,
}

impl Default for RbacConfig {
    fn default() -> Self {
        Self::for_app("app")
    }
}

impl RbacConfig {
    /// Derives the standard `grp-<app>-*` naming conventions for `app_slug`.
    pub fn for_app(app_slug: &str) -> Self {
        let slug = app_slug.trim().to_ascii_lowercase();
        let admin = format!("grp-{slug}-admin");
        let access = format!("grp-{slug}-access");
        Self {
            group_prefix: format!("grp-{slug}-"),
            admin_groups: vec![admin.clone()],
            default_access_group: access,
            default_admin_group: admin,
            directory: crate::directory::DirectoryConfig::default(),
        }
    }
}
