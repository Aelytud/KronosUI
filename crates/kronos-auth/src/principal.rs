use std::collections::{BTreeMap, BTreeSet};

use axum::extract::{FromRequestParts, OptionalFromRequestParts};
use http::request::Parts;
use kronos_http::ApiError;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

/// How the principal authenticated.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum AuthMethod {
    Oidc,
    ForwardAuth,
    Local,
    ApiToken,
    Dev,
}

/// The authenticated identity, identical across all methods.
///
/// `subject` is stable per user: for Authentik it is the user's uid, which is the same for the
/// OIDC `sub` claim and the outpost `X-authentik-uid` header. Local accounts use
/// `local:<username>`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub struct Principal {
    pub subject: String,
    pub username: String,
    pub display_name: Option<String>,
    pub email: Option<String>,
    /// Language of the account at the identity provider (`locale` claim), e.g. `de` or `de-DE`.
    #[serde(default)]
    pub locale: Option<String>,
    pub groups: Vec<String>,
    /// Application roles derived from `groups` via `auth.roles`.
    pub roles: BTreeSet<String>,
    /// Fine-grained permissions resolved for this user (e.g. via `kronos-rbac`).
    #[serde(default)]
    pub permissions: BTreeSet<String>,
    pub method: AuthMethod,
    /// What an API token is limited to; `permissions` already respects it. For applications that
    /// also grant rights elsewhere, e.g. on a single item.
    #[serde(skip)]
    pub token_scopes: Option<BTreeSet<String>>,
}

impl Principal {
    /// Builds a principal and derives its roles from `role_map` (`role → granting groups`).
    pub fn new(
        subject: impl Into<String>,
        username: impl Into<String>,
        groups: Vec<String>,
        method: AuthMethod,
        role_map: &BTreeMap<String, Vec<String>>,
    ) -> Self {
        let roles = roles_for(&groups, role_map);
        Self {
            subject: subject.into(),
            username: username.into(),
            display_name: None,
            email: None,
            locale: None,
            groups,
            roles,
            permissions: BTreeSet::new(),
            method,
            token_scopes: None,
        }
    }

    pub fn has_role(&self, role: &str) -> bool {
        self.roles.contains(role)
    }

    /// `403 forbidden` unless the principal has `role`.
    pub fn require_role(&self, role: &str) -> Result<(), ApiError> {
        if self.has_role(role) {
            Ok(())
        } else {
            Err(ApiError::forbidden(format!("role '{role}' required")))
        }
    }

    pub fn has_permission(&self, perm: &str) -> bool {
        self.permissions.contains("*") || self.permissions.contains(perm)
    }

    pub fn has_any_permission(&self, perms: &[&str]) -> bool {
        self.permissions.contains("*") || perms.iter().any(|p| self.permissions.contains(*p))
    }

    /// `403 forbidden` unless the principal holds `perm` (or `*`).
    pub fn require_permission(&self, perm: &str) -> Result<(), ApiError> {
        if self.has_permission(perm) {
            Ok(())
        } else {
            Err(ApiError::forbidden(format!("permission '{perm}' required")))
        }
    }

    pub fn is_admin(&self) -> bool {
        self.has_role("admin")
            || self.permissions.contains("*")
            || self.permissions.contains("rbac.manage")
    }
}

/// Maps groups to roles.
pub fn roles_for(groups: &[String], role_map: &BTreeMap<String, Vec<String>>) -> BTreeSet<String> {
    role_map
        .iter()
        .filter(|(_, granting)| granting.iter().any(|g| groups.contains(g)))
        .map(|(role, _)| role.clone())
        .collect()
}

/// Rejects with `401` when the request is not authenticated.
impl<S: Send + Sync> FromRequestParts<S> for Principal {
    type Rejection = ApiError;

    async fn from_request_parts(parts: &mut Parts, _: &S) -> Result<Self, Self::Rejection> {
        parts
            .extensions
            .get::<Self>()
            .cloned()
            .ok_or_else(|| ApiError::unauthorized("authentication required"))
    }
}

/// `Option<Principal>`: `None` for anonymous requests.
impl<S: Send + Sync> OptionalFromRequestParts<S> for Principal {
    type Rejection = std::convert::Infallible;

    async fn from_request_parts(parts: &mut Parts, _: &S) -> Result<Option<Self>, Self::Rejection> {
        Ok(parts.extensions.get::<Self>().cloned())
    }
}

/// Extractor that additionally requires the `admin` role.
#[derive(Debug, Clone)]
pub struct Admin(pub Principal);

impl<S: Send + Sync> FromRequestParts<S> for Admin {
    type Rejection = ApiError;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        let principal =
            <Principal as FromRequestParts<S>>::from_request_parts(parts, state).await?;
        principal.require_role("admin")?;
        Ok(Self(principal))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roles_from_groups() {
        let map = BTreeMap::from([
            ("admin".to_string(), vec!["authentik Admins".to_string()]),
            (
                "operator".to_string(),
                vec!["ops".to_string(), "authentik Admins".to_string()],
            ),
            ("viewer".to_string(), vec!["nobody".to_string()]),
        ]);
        let p = Principal::new(
            "u1",
            "elia",
            vec!["authentik Admins".into()],
            AuthMethod::Oidc,
            &map,
        );
        assert!(p.is_admin());
        assert!(p.has_role("operator"));
        assert!(!p.has_role("viewer"));
        assert!(p.require_role("viewer").is_err());
    }
}
