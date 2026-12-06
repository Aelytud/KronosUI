use std::sync::Arc;

use {{app}}_core::Config;

/// Shared state of all handlers (cheap to clone).
#[derive(Debug, Clone)]
pub struct AppState {
    pub config: Arc<Config>,
}

impl AppState {
    pub fn new(config: Arc<Config>) -> Self {
        Self { config }
    }
}
