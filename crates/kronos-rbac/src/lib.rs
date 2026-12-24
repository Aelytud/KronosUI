//! Fine-grained permission catalog, Authentik group mapping, and standard RBAC endpoints.

mod directory;
mod model;
mod routes;
mod service;
mod store;

pub use directory::{Directory, DirectoryConfig, DirectoryData, DirectoryUser};
pub use model::{AccessLevel, PermissionCatalog, PermissionDef, PermissionGroup, RbacConfig};
pub use routes::router;
pub use service::RbacService;
pub use store::{FileRbacStore, MemoryRbacStore, RbacStore};
