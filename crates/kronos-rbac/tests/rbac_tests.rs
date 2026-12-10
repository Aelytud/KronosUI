#![allow(clippy::unwrap_used)]

use std::net::SocketAddr;
use std::sync::Arc;

use axum::Router;
use axum::body::Body;
use axum::extract::connect_info::MockConnectInfo;
use axum::routing::get;
use http::{Request, StatusCode, header};
use http_body_util::BodyExt;
use kronos_auth::{Auth, AuthConfig, Principal};
use kronos_http::{Server, ServerConfig};
use kronos_rbac::{
    AccessLevel, FileRbacStore, MemoryRbacStore, PermissionCatalog, PermissionDef, RbacConfig,
    RbacService, router,
};
use tower::ServiceExt;

const DEFS: &[PermissionDef] = &[
    PermissionDef {
        key: "items.read",
        domain: "Items",
        label: "Read items",
        description: "View items",
        access: AccessLevel::Read,
    },
    PermissionDef {
        key: "items.write",
        domain: "Items",
        label: "Write items",
        description: "Create or modify items",
        access: AccessLevel::Write,
    },
    PermissionDef {
        key: "rbac.read",
        domain: "Access",
        label: "View access",
        description: "View groups and permissions",
        access: AccessLevel::Read,
    },
    PermissionDef {
        key: "rbac.manage",
        domain: "Access",
        label: "Manage access",
        description: "Create, edit and delete permission groups",
        access: AccessLevel::Manage,
    },
];

const CATALOG: PermissionCatalog = PermissionCatalog::new(DEFS);

fn make_service(store: Arc<dyn kronos_rbac::RbacStore>) -> RbacService {
    RbacService::new(
        store,
        CATALOG,
        RbacConfig::for_app("demo"),
        ["items.read"],
        vec!["authentik Admins".to_string()],
    )
}

fn build_app(rbac: RbacService, groups: Vec<String>) -> Router {
    let mut auth_cfg = AuthConfig::default();
    auth_cfg.dev.enabled = true;
    auth_cfg.dev.username = "alice".into();
    auth_cfg.dev.groups = groups;

    let server_cfg = ServerConfig {
        public_url: Some("https://demo.example.com".parse().unwrap()),
        ..ServerConfig::default()
    };

    let auth = Auth::builder(auth_cfg, &server_cfg)
        .permission_resolver(Arc::new(rbac.clone()))
        .build()
        .unwrap();

    let api = Router::new()
        .route(
            "/api/v1/items",
            get(|p: Principal| async move {
                p.require_permission("items.read")?;
                Ok::<_, kronos_http::ApiError>("ok")
            }),
        )
        .merge(router(rbac));

    Server::new(server_cfg)
        .app(auth.install(api))
        .layer(MockConnectInfo(
            "127.0.0.1:1234".parse::<SocketAddr>().unwrap(),
        ))
}

async fn json_body(resp: axum::response::Response) -> serde_json::Value {
    let bytes = resp.into_body().collect().await.unwrap().to_bytes();
    serde_json::from_slice(&bytes).unwrap()
}

#[tokio::test]
async fn seeds_defaults_and_auto_discovers_prefixed_groups() {
    let rbac = make_service(Arc::new(MemoryRbacStore::new()));
    rbac.ensure_defaults().await.unwrap();

    let groups = rbac.list_groups().await.unwrap();
    assert_eq!(groups.len(), 2);
    assert!(
        groups
            .iter()
            .any(|g| g.name == "grp-demo-admin" && g.builtin)
    );
    assert!(groups.iter().any(|g| {
        g.name == "grp-demo-access" && g.builtin && g.permissions.contains("items.read")
    }));

    // User with grp-demo-editors (not yet created) triggers auto-discovery with 0 permissions.
    let app = build_app(
        rbac.clone(),
        vec!["grp-demo-editors".into(), "unrelated-group".into()],
    );
    let resp = app
        .clone()
        .oneshot(Request::get("/api/v1/items").body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::FORBIDDEN);

    let after = rbac.list_groups().await.unwrap();
    assert!(
        after
            .iter()
            .any(|g| g.name == "grp-demo-editors" && g.auto_discovered && g.permissions.is_empty())
    );
    assert!(!after.iter().any(|g| g.name == "unrelated-group"));
}

#[tokio::test]
async fn rbac_routes_enforce_permissions_and_invalidate_cache() {
    let rbac = make_service(Arc::new(MemoryRbacStore::new()));
    rbac.ensure_defaults().await.unwrap();

    let admin_app = build_app(rbac.clone(), vec!["grp-demo-admin".into()]);
    let user_app = build_app(rbac.clone(), vec!["grp-demo-readers".into()]);

    // Initially grp-demo-readers has 0 perms -> 403 on /items and /rbac/groups
    let resp = user_app
        .clone()
        .oneshot(Request::get("/api/v1/items").body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::FORBIDDEN);

    let resp = user_app
        .clone()
        .oneshot(
            Request::get("/api/v1/rbac/groups")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::FORBIDDEN);

    // Admin grants items.read to grp-demo-readers via PUT
    let resp = admin_app
        .clone()
        .oneshot(
            Request::put("/api/v1/rbac/groups/grp-demo-readers")
                .header(header::CONTENT_TYPE, "application/json")
                .header(header::ORIGIN, "https://demo.example.com")
                .body(Body::from(
                    r#"{"description":"Readers","permissions":["items.read"]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let updated = json_body(resp).await;
    assert_eq!(updated["autoDiscovered"], false);
    assert_eq!(updated["permissions"][0], "items.read");

    // Cache was invalidated -> user_app now passes /items and sees permissions on /auth/me
    let resp = user_app
        .clone()
        .oneshot(Request::get("/api/v1/items").body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);

    let me = json_body(
        user_app
            .oneshot(Request::get("/api/v1/auth/me").body(Body::empty()).unwrap())
            .await
            .unwrap(),
    )
    .await;
    assert_eq!(me["permissions"][0], "items.read");

    // Built-in group cannot be deleted
    let resp = admin_app
        .clone()
        .oneshot(
            Request::delete("/api/v1/rbac/groups/grp-demo-admin")
                .header(header::ORIGIN, "https://demo.example.com")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::BAD_REQUEST);

    // Custom group can be deleted
    let resp = admin_app
        .oneshot(
            Request::delete("/api/v1/rbac/groups/grp-demo-readers")
                .header(header::ORIGIN, "https://demo.example.com")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
}

#[tokio::test]
async fn file_store_persists_across_reloads() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("rbac.json");

    {
        let store = Arc::new(FileRbacStore::new(&path).unwrap());
        let rbac = make_service(store);
        rbac.ensure_defaults().await.unwrap();
        rbac.upsert_group(
            "custom-team",
            Some("Custom".into()),
            vec!["items.write".into()],
        )
        .await
        .unwrap();
    }

    let reloaded = Arc::new(FileRbacStore::new(&path).unwrap());
    let rbac2 = make_service(reloaded);
    let groups = rbac2.list_groups().await.unwrap();
    assert!(
        groups
            .iter()
            .any(|g| g.name == "custom-team" && g.permissions.contains("items.write"))
    );
}
