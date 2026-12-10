use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};

use anyhow::{Context as _, Result};
use async_trait::async_trait;
use tokio::sync::RwLock;
use tracing::warn;

use crate::model::PermissionGroup;

/// Persistence backend for application [`PermissionGroup`] definitions.
#[async_trait]
pub trait RbacStore: Send + Sync {
    async fn list_groups(&self) -> Result<Vec<PermissionGroup>>;
    async fn get_group(&self, name: &str) -> Result<Option<PermissionGroup>>;
    async fn upsert_group(&self, group: &PermissionGroup) -> Result<PermissionGroup>;
    async fn delete_group(&self, name: &str) -> Result<bool>;
}

/// Thread-safe in-memory [`RbacStore`] (for tests and read-only fallback).
#[derive(Debug, Default)]
pub struct MemoryRbacStore {
    groups: RwLock<BTreeMap<String, PermissionGroup>>,
}

impl MemoryRbacStore {
    pub fn new() -> Self {
        Self::default()
    }
}

#[async_trait]
impl RbacStore for MemoryRbacStore {
    async fn list_groups(&self) -> Result<Vec<PermissionGroup>> {
        let guard = self.groups.read().await;
        Ok(guard.values().cloned().collect())
    }

    async fn get_group(&self, name: &str) -> Result<Option<PermissionGroup>> {
        let guard = self.groups.read().await;
        Ok(guard.get(name).cloned())
    }

    async fn upsert_group(&self, group: &PermissionGroup) -> Result<PermissionGroup> {
        let mut guard = self.groups.write().await;
        guard.insert(group.name.clone(), group.clone());
        Ok(group.clone())
    }

    async fn delete_group(&self, name: &str) -> Result<bool> {
        let mut guard = self.groups.write().await;
        Ok(guard.remove(name).is_some())
    }
}

/// JSON-file-backed [`RbacStore`] with atomic temp-file writes and optional read-only fallback.
#[derive(Debug)]
pub struct FileRbacStore {
    path: PathBuf,
    groups: RwLock<BTreeMap<String, PermissionGroup>>,
    read_only_fallback: AtomicBool,
}

impl FileRbacStore {
    /// Opens or initializes an RBAC file store. If the parent directory or filesystem is not
    /// writable (e.g. a distroless container with `readOnlyRootFilesystem: true` and no writable
    /// mount), logs a warning and operates in memory-only fallback mode.
    pub fn open_or_fallback(path: impl Into<PathBuf>) -> Self {
        let path = path.into();
        let initial = match Self::load_existing(&path) {
            Ok(map) => map,
            Err(err) => {
                warn!(path = %path.display(), error = %err, "failed to load RBAC file; starting empty");
                BTreeMap::new()
            }
        };
        let writable = Self::check_writable(&path);
        if !writable {
            warn!(
                path = %path.display(),
                "RBAC file path is not writable; running with in-memory group state"
            );
        }
        Self {
            path,
            groups: RwLock::new(initial),
            read_only_fallback: AtomicBool::new(!writable),
        }
    }

    /// Creates a strict file store that returns errors if the path cannot be read or written.
    pub fn new(path: impl Into<PathBuf>) -> Result<Self> {
        let path = path.into();
        let initial = Self::load_existing(&path)?;
        Ok(Self {
            path,
            groups: RwLock::new(initial),
            read_only_fallback: AtomicBool::new(false),
        })
    }

    fn load_existing(path: &Path) -> Result<BTreeMap<String, PermissionGroup>> {
        if !path.exists() {
            return Ok(BTreeMap::new());
        }
        let raw = std::fs::read_to_string(path)
            .with_context(|| format!("reading RBAC file {}", path.display()))?;
        if raw.trim().is_empty() {
            return Ok(BTreeMap::new());
        }
        let list: Vec<PermissionGroup> = serde_json::from_str(&raw)
            .with_context(|| format!("parsing RBAC file {}", path.display()))?;
        Ok(list.into_iter().map(|g| (g.name.clone(), g)).collect())
    }

    fn check_writable(path: &Path) -> bool {
        let Some(parent) = path.parent() else {
            return false;
        };
        if !parent.as_os_str().is_empty() && std::fs::create_dir_all(parent).is_err() {
            return false;
        }
        let probe = parent.join(".kronos-rbac-probe");
        match std::fs::OpenOptions::new()
            .create(true)
            .write(true)
            .truncate(true)
            .open(&probe)
        {
            Ok(_) => {
                let _ = std::fs::remove_file(&probe);
                true
            }
            Err(_) => false,
        }
    }

    fn persist_map(&self, map: &BTreeMap<String, PermissionGroup>) -> Result<()> {
        if self.read_only_fallback.load(Ordering::Relaxed) {
            return Ok(());
        }
        if let Some(parent) = self.path.parent()
            && !parent.as_os_str().is_empty()
        {
            std::fs::create_dir_all(parent)
                .with_context(|| format!("creating RBAC directory {}", parent.display()))?;
        }
        let values: Vec<&PermissionGroup> = map.values().collect();
        let encoded = serde_json::to_string_pretty(&values)?;
        let tmp = self.path.with_extension("tmp");
        std::fs::write(&tmp, encoded.as_bytes())
            .with_context(|| format!("writing temp RBAC file {}", tmp.display()))?;
        std::fs::rename(&tmp, &self.path)
            .with_context(|| format!("replacing RBAC file {}", self.path.display()))?;
        Ok(())
    }
}

#[async_trait]
impl RbacStore for FileRbacStore {
    async fn list_groups(&self) -> Result<Vec<PermissionGroup>> {
        let guard = self.groups.read().await;
        Ok(guard.values().cloned().collect())
    }

    async fn get_group(&self, name: &str) -> Result<Option<PermissionGroup>> {
        let guard = self.groups.read().await;
        Ok(guard.get(name).cloned())
    }

    async fn upsert_group(&self, group: &PermissionGroup) -> Result<PermissionGroup> {
        let mut guard = self.groups.write().await;
        let prev = guard.insert(group.name.clone(), group.clone());
        if let Err(err) = self.persist_map(&guard) {
            match prev {
                Some(old) => {
                    guard.insert(group.name.clone(), old);
                }
                None => {
                    guard.remove(&group.name);
                }
            }
            return Err(err);
        }
        Ok(group.clone())
    }

    async fn delete_group(&self, name: &str) -> Result<bool> {
        let mut guard = self.groups.write().await;
        let Some(removed) = guard.remove(name) else {
            return Ok(false);
        };
        if let Err(err) = self.persist_map(&guard) {
            guard.insert(name.to_string(), removed);
            return Err(err);
        }
        Ok(true)
    }
}
