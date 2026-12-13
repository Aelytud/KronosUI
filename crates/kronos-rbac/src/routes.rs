use axum::Router;
use axum::extract::State;
use axum::routing::{get, put};
use kronos_auth::Principal;
use kronos_http::{ApiError, ApiResult, Json, Path};
use serde::{Deserialize, Serialize};

use crate::model::{PermissionDef, PermissionGroup};
use crate::service::RbacService;

/// Standard RBAC endpoints mounted on every Kronos application:
///
/// - `GET    /api/v1/rbac/permissions`
/// - `GET    /api/v1/rbac/groups`
/// - `PUT    /api/v1/rbac/groups/{name}`
/// - `DELETE /api/v1/rbac/groups/{name}`
pub fn router(rbac: RbacService) -> Router {
    Router::new()
        .route("/api/v1/rbac/permissions", get(list_permissions))
        .route("/api/v1/rbac/groups", get(list_groups))
        .route(
            "/api/v1/rbac/groups/{name}",
            put(upsert_group).delete(delete_group),
        )
        .with_state(rbac)
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct PermissionsResponse {
    permissions: &'static [PermissionDef],
    group_prefix: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct GroupsResponse {
    groups: Vec<PermissionGroup>,
    group_prefix: String,
    admin_groups: Vec<String>,
    persistence_degraded: bool,
}

#[derive(Debug, Default)]
enum PatchString {
    #[default]
    Missing,
    Clear,
    Set(String),
}

fn deserialize_patch_string<'de, D>(deserializer: D) -> Result<PatchString, D::Error>
where
    D: serde::Deserializer<'de>,
{
    Ok(match Option::<String>::deserialize(deserializer)? {
        None => PatchString::Clear,
        Some(s) => PatchString::Set(s),
    })
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct UpsertGroupRequest {
    #[serde(default, deserialize_with = "deserialize_patch_string")]
    description: PatchString,
    #[serde(default)]
    permissions: Vec<String>,
}

#[derive(Debug, Serialize)]
struct DeleteResponse {
    deleted: bool,
}

async fn list_permissions(
    State(rbac): State<RbacService>,
    _principal: Principal,
) -> Json<PermissionsResponse> {
    Json(PermissionsResponse {
        permissions: rbac.catalog().all(),
        group_prefix: rbac.config().group_prefix.clone(),
    })
}

async fn list_groups(
    State(rbac): State<RbacService>,
    principal: Principal,
) -> ApiResult<Json<GroupsResponse>> {
    if !principal.has_any_permission(&["rbac.read", "rbac.manage"]) && !principal.is_admin() {
        return Err(ApiError::forbidden(
            "permission 'rbac.read' or 'rbac.manage' required",
        ));
    }
    let groups = rbac.list_groups().await.map_err(ApiError::internal)?;
    Ok(Json(GroupsResponse {
        groups,
        group_prefix: rbac.config().group_prefix.clone(),
        admin_groups: rbac.admin_group_names(),
        persistence_degraded: rbac.is_degraded(),
    }))
}

async fn upsert_group(
    State(rbac): State<RbacService>,
    principal: Principal,
    Path(name): Path<String>,
    Json(body): Json<UpsertGroupRequest>,
) -> ApiResult<Json<PermissionGroup>> {
    if !principal.is_admin() {
        principal.require_permission("rbac.manage")?;
    }
    let description = match body.description {
        PatchString::Missing => None,
        PatchString::Clear => Some(String::new()),
        PatchString::Set(s) => Some(s),
    };
    let saved = rbac
        .upsert_group(&name, description, body.permissions)
        .await?;
    Ok(Json(saved))
}

async fn delete_group(
    State(rbac): State<RbacService>,
    principal: Principal,
    Path(name): Path<String>,
) -> ApiResult<Json<DeleteResponse>> {
    if !principal.is_admin() {
        principal.require_permission("rbac.manage")?;
    }
    rbac.delete_group(&name).await?;
    Ok(Json(DeleteResponse { deleted: true }))
}
