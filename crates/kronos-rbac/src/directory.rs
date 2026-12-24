//! The people and groups known to the identity provider, so that rights can be given to someone
//! who never signed in to this application.
//!
//! The application signs in as itself (client credentials grant of its OIDC client) and reads one
//! userinfo claim: `{ "users": [{ uid, username, name, email, groups, access }], "groups": [name] }`.

use std::sync::Arc;
use std::time::{Duration, Instant};

use anyhow::Context;
use kronos_auth::OidcConfig;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tokio::sync::Mutex;
use tracing::warn;

const TIMEOUT: Duration = Duration::from_secs(5);
/// Several parts of a page ask at the same time; they share one answer.
const FRESH: Duration = Duration::from_secs(10);

/// Where the directory comes from. Off by default: it needs a scope mapping at the provider.
#[derive(Debug, Clone, Serialize, Deserialize, JsonSchema, PartialEq, Eq)]
#[serde(default, deny_unknown_fields)]
pub struct DirectoryConfig {
    pub enabled: bool,
    /// Scope requested in addition to `openid`; its mapping returns the claim below.
    pub scope: String,
    /// Userinfo claim holding users and groups.
    pub claim: String,
}

impl Default for DirectoryConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            scope: "directory".to_string(),
            claim: "directory".to_string(),
        }
    }
}

/// A person at the identity provider.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct DirectoryUser {
    /// Same value as the `sub` claim at sign-in.
    pub uid: String,
    pub username: String,
    pub name: String,
    pub email: String,
    /// Names of all groups, inherited ones included.
    pub groups: Vec<String>,
    /// May open this application. Rights given to someone without access take effect later.
    pub access: bool,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
pub struct DirectoryData {
    pub users: Vec<DirectoryUser>,
    pub groups: Vec<String>,
}

struct Inner {
    config: DirectoryConfig,
    oidc: OidcConfig,
    last: Mutex<Option<(Instant, Arc<DirectoryData>)>>,
}

/// Reads the directory on demand and keeps the last answer.
#[derive(Clone)]
pub struct Directory {
    inner: Arc<Inner>,
}

impl std::fmt::Debug for Directory {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Directory")
            .field("config", &self.inner.config)
            .finish_non_exhaustive()
    }
}

impl Directory {
    /// `None` unless the directory is switched on.
    pub fn new(config: &DirectoryConfig, oidc: &OidcConfig) -> Option<Self> {
        config.enabled.then(|| Self {
            inner: Arc::new(Inner {
                config: config.clone(),
                oidc: oidc.clone(),
                last: Mutex::new(None),
            }),
        })
    }

    /// The current directory. When the provider does not answer, the last known one; `None` when
    /// there has never been an answer.
    pub async fn get(&self) -> Option<Arc<DirectoryData>> {
        let mut last = self.inner.last.lock().await;
        if let Some((at, data)) = last.as_ref()
            && at.elapsed() < FRESH
        {
            return Some(data.clone());
        }
        match self.fetch().await {
            Ok(data) => {
                let data = Arc::new(data);
                *last = Some((Instant::now(), data.clone()));
                Some(data)
            }
            Err(err) => {
                warn!(error = %format!("{err:#}"), "could not read the directory of the identity provider");
                last.as_ref().map(|(_, data)| data.clone())
            }
        }
    }

    async fn fetch(&self) -> anyhow::Result<DirectoryData> {
        let Inner { config, oidc, .. } = &*self.inner;
        let issuer = oidc.issuer_url.as_ref().context("no OIDC issuer")?;
        let secret = oidc.client_secret.as_deref().context("no client secret")?;
        let http = reqwest::Client::builder().timeout(TIMEOUT).build()?;

        let discovery: Value = http
            .get(format!(
                "{}/.well-known/openid-configuration",
                issuer.as_str().trim_end_matches('/')
            ))
            .send()
            .await?
            .error_for_status()?
            .json()
            .await?;
        let endpoint = |key: &str| {
            discovery[key]
                .as_str()
                .with_context(|| format!("provider has no {key}"))
        };

        let scope = format!("openid {}", config.scope);
        let token: Value = http
            .post(endpoint("token_endpoint")?)
            .form(&[
                ("grant_type", "client_credentials"),
                ("client_id", oidc.client_id.as_str()),
                ("client_secret", secret),
                ("scope", scope.as_str()),
            ])
            .send()
            .await?
            .error_for_status()
            .context("token request")?
            .json()
            .await?;
        let access = token["access_token"].as_str().context("no access token")?;

        let info: Value = http
            .get(endpoint("userinfo_endpoint")?)
            .bearer_auth(access)
            .send()
            .await?
            .error_for_status()
            .context("userinfo request")?
            .json()
            .await?;
        parse(&info, &config.claim)
    }
}

fn parse(info: &Value, claim: &str) -> anyhow::Result<DirectoryData> {
    let raw = info
        .get(claim)
        .with_context(|| format!("userinfo has no claim {claim}"))?;
    let mut data: DirectoryData =
        serde_json::from_value(raw.clone()).with_context(|| format!("claim {claim}"))?;
    data.users
        .retain(|u| !u.uid.trim().is_empty() && !u.username.trim().is_empty());
    data.groups.retain(|g| !g.trim().is_empty());
    data.users.sort_by(|a, b| a.username.cmp(&b.username));
    data.groups.sort();
    data.groups.dedup();
    Ok(data)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn reads_users_and_groups_and_drops_incomplete_entries() {
        let info = json!({ "directory": {
            "users": [
                { "uid": "2", "username": "sam", "name": "Sam", "email": "s@example.com", "groups": ["family"] },
                { "uid": "", "username": "ghost" },
                { "uid": "1", "username": "alex" }
            ],
            "groups": ["family", " ", "admins", "family"]
        }});
        let data = parse(&info, "directory").unwrap();
        assert_eq!(data.groups, ["admins", "family"]);
        let names: Vec<_> = data.users.iter().map(|u| u.username.as_str()).collect();
        assert_eq!(names, ["alex", "sam"]);
        assert_eq!(data.users[1].groups, ["family"]);
    }

    #[test]
    fn a_missing_or_wrong_claim_is_an_error() {
        assert!(parse(&json!({ "sub": "x" }), "directory").is_err());
        assert!(parse(&json!({ "directory": ["x"] }), "directory").is_err());
    }

    #[test]
    fn is_absent_unless_enabled() {
        let oidc = OidcConfig::default();
        assert!(Directory::new(&DirectoryConfig::default(), &oidc).is_none());
        let on = DirectoryConfig {
            enabled: true,
            ..Default::default()
        };
        assert!(Directory::new(&on, &oidc).is_some());
    }
}
