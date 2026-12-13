use std::collections::BTreeMap;
use std::io::Write as _;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

use anyhow::{Context as _, Result};
use async_trait::async_trait;
use tokio::sync::{Mutex, RwLock};
use tracing::{error, warn};

use crate::model::PermissionGroup;

/// Persistence backend for application [`PermissionGroup`] definitions.
#[async_trait]
pub trait RbacStore: Send + Sync {
    async fn list_groups(&self) -> Result<Vec<PermissionGroup>>;
    async fn get_group(&self, name: &str) -> Result<Option<PermissionGroup>>;
    async fn upsert_group(&self, group: &PermissionGroup) -> Result<PermissionGroup>;
    async fn delete_group(&self, name: &str) -> Result<bool>;
    fn is_degraded(&self) -> bool {
        false
    }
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
    io_lock: Mutex<()>,
    read_only_fallback: AtomicBool,
    tmp_seq: AtomicU64,
}

impl FileRbacStore {
    /// Opens or initializes an RBAC file store. If the parent directory or filesystem is not
    /// writable (e.g. a distroless container with `readOnlyRootFilesystem: true` and no writable
    /// mount), logs a warning and operates in read-only fallback mode.
    pub fn open_or_fallback(path: impl Into<PathBuf>) -> Self {
        let path = path.into();
        let initial = match Self::load_existing(&path) {
            Ok(map) => map,
            Err(err) => {
                if path.exists() {
                    let ts = SystemTime::now()
                        .duration_since(UNIX_EPOCH)
                        .map_or(0, |d| d.as_secs());
                    let backup = PathBuf::from(format!("{}.corrupt.{ts}", path.display()));
                    if let Err(rename_err) = std::fs::rename(&path, &backup) {
                        error!(
                            path = %path.display(),
                            backup = %backup.display(),
                            error = %rename_err,
                            "failed to back up corrupt RBAC file"
                        );
                    } else {
                        warn!(
                            path = %path.display(),
                            backup = %backup.display(),
                            error = %err,
                            "backed up corrupt RBAC file before starting with empty group map"
                        );
                    }
                } else {
                    warn!(path = %path.display(), error = %err, "failed to load RBAC file; starting empty");
                }
                BTreeMap::new()
            }
        };
        let writable = Self::check_writable(&path);
        if !writable {
            warn!(
                path = %path.display(),
                "RBAC file path is not writable; running in degraded read-only mode"
            );
        }
        Self {
            path,
            groups: RwLock::new(initial),
            io_lock: Mutex::new(()),
            read_only_fallback: AtomicBool::new(!writable),
            tmp_seq: AtomicU64::new(0),
        }
    }

    /// Creates a strict file store that returns errors if the path cannot be read or written.
    pub fn new(path: impl Into<PathBuf>) -> Result<Self> {
        let path = path.into();
        let initial = Self::load_existing(&path)?;
        Ok(Self {
            path,
            groups: RwLock::new(initial),
            io_lock: Mutex::new(()),
            read_only_fallback: AtomicBool::new(false),
            tmp_seq: AtomicU64::new(0),
        })
    }

    /// Returns `true` when the store is running in read-only fallback mode due to an unwritable path.
    pub fn is_degraded(&self) -> bool {
        self.read_only_fallback.load(Ordering::Relaxed)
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
        let probe = parent.join(format!(".kronos-rbac-probe-{}", std::process::id()));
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

    fn persist_map_sync(
        path: &Path,
        map: &BTreeMap<String, PermissionGroup>,
        seq: u64,
    ) -> Result<()> {
        if let Some(parent) = path.parent()
            && !parent.as_os_str().is_empty()
        {
            std::fs::create_dir_all(parent)
                .with_context(|| format!("creating RBAC directory {}", parent.display()))?;
        }
        let values: Vec<&PermissionGroup> = map.values().collect();
        let encoded = serde_json::to_string_pretty(&values)?;
        let file_name = path.file_name().and_then(|n| n.to_str()).unwrap_or("rbac");
        let tmp_name = format!(".{file_name}.{}.{}.tmp", std::process::id(), seq);
        let tmp = match path.parent() {
            Some(parent) if !parent.as_os_str().is_empty() => parent.join(tmp_name),
            _ => PathBuf::from(tmp_name),
        };
        {
            let mut file = std::fs::File::create(&tmp)
                .with_context(|| format!("creating temp RBAC file {}", tmp.display()))?;
            if let Err(err) = file
                .write_all(encoded.as_bytes())
                .and_then(|()| file.sync_all())
            {
                let _ = std::fs::remove_file(&tmp);
                return Err(err)
                    .with_context(|| format!("writing temp RBAC file {}", tmp.display()));
            }
        }
        if let Err(err) = std::fs::rename(&tmp, path) {
            let _ = std::fs::remove_file(&tmp);
            return Err(err).with_context(|| format!("replacing RBAC file {}", path.display()));
        }
        #[cfg(unix)]
        if let Some(parent) = path.parent()
            && !parent.as_os_str().is_empty()
            && let Ok(dir) = std::fs::File::open(parent)
        {
            let _ = dir.sync_all();
        }
        Ok(())
    }

    async fn persist_snapshot(&self, snapshot: BTreeMap<String, PermissionGroup>) -> Result<()> {
        if self.is_degraded() {
            return Ok(());
        }
        let path = self.path.clone();
        let seq = self.tmp_seq.fetch_add(1, Ordering::Relaxed);
        tokio::task::spawn_blocking(move || Self::persist_map_sync(&path, &snapshot, seq))
            .await
            .context("RBAC persistence task panicked")??;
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
        let _io = self.io_lock.lock().await;
        let mut next = {
            let guard = self.groups.read().await;
            guard.clone()
        };
        next.insert(group.name.clone(), group.clone());
        self.persist_snapshot(next.clone()).await?;
        let mut guard = self.groups.write().await;
        *guard = next;
        Ok(group.clone())
    }

    async fn delete_group(&self, name: &str) -> Result<bool> {
        let _io = self.io_lock.lock().await;
        let mut next = {
            let guard = self.groups.read().await;
            if !guard.contains_key(name) {
                return Ok(false);
            }
            guard.clone()
        };
        next.remove(name);
        self.persist_snapshot(next.clone()).await?;
        let mut guard = self.groups.write().await;
        *guard = next;
        Ok(true)
    }

    fn is_degraded(&self) -> bool {
        Self::is_degraded(self)
    }
}
