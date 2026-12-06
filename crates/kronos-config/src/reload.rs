//! Hot reload of the config file (feature `reload`).
//!
//! Watches the **directory** of the config file, so Kubernetes `ConfigMap` updates (atomic
//! `..data` symlink swaps) are picked up. A reload that fails to parse or validate is logged and
//! the previous configuration stays active.

use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;

use notify::RecursiveMode;
use notify_debouncer_full::new_debouncer;
use tokio::sync::{mpsc, watch};

use crate::{AppConfig, ConfigError, Source, load};

/// Handle to the live configuration. Cheap to clone.
#[derive(Debug, Clone)]
pub struct Live<T> {
    rx: watch::Receiver<Arc<T>>,
}

impl<T> Live<T> {
    /// A fixed configuration that never reloads (tests, `--no-reload`).
    pub fn fixed(value: T) -> Self {
        // The sender is dropped right away: `get()` keeps returning the value and
        // `subscribe().changed()` resolves with an error, i.e. "no further updates".
        let (_tx, rx) = watch::channel(Arc::new(value));
        Self { rx }
    }

    /// The current configuration snapshot.
    pub fn get(&self) -> Arc<T> {
        self.rx.borrow().clone()
    }

    /// Receiver that is notified on every successful reload.
    pub fn subscribe(&self) -> watch::Receiver<Arc<T>> {
        self.rx.clone()
    }
}

/// Starts watching `path` and returns the live configuration seeded with `initial`.
///
/// The watcher stops when the returned [`Live`] and all its clones/subscribers are dropped.
pub fn watch<T>(path: PathBuf, initial: T) -> Result<Live<T>, ConfigError>
where
    T: AppConfig + Send + Sync + 'static,
{
    let (tx, rx) = watch::channel(Arc::new(initial));
    let dir = path
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .map_or_else(|| PathBuf::from("."), PathBuf::from);

    let (event_tx, mut event_rx) = mpsc::unbounded_channel::<()>();
    let mut debouncer = new_debouncer(
        Duration::from_millis(500),
        None,
        move |res: notify_debouncer_full::DebounceEventResult| {
            if let Ok(events) = res
                && !events.is_empty()
            {
                let _ = event_tx.send(());
            }
        },
    )
    .map_err(|e| ConfigError::Invalid(vec![format!("cannot watch config: {e}")]))?;
    debouncer
        .watch(&dir, RecursiveMode::NonRecursive)
        .map_err(|e| ConfigError::Invalid(vec![format!("cannot watch {}: {e}", dir.display())]))?;

    tokio::spawn(async move {
        let _debouncer = debouncer; // keep watcher alive for the task lifetime
        while event_rx.recv().await.is_some() {
            if tx.is_closed() {
                break;
            }
            match load::<T>(&Source::file(&path)) {
                Ok(cfg) => {
                    tracing::info!(path = %path.display(), "configuration reloaded");
                    let _ = tx.send(Arc::new(cfg));
                }
                Err(err) => {
                    tracing::warn!(path = %path.display(), error = %err, "configuration reload rejected; keeping previous configuration");
                }
            }
        }
    });

    Ok(Live { rx })
}
