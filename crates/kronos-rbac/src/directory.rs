//! The people and groups known to the identity provider, so that rights can be given to someone
//! who never signed in to this application.
//!
//! The application signs in as itself (client credentials grant of its OIDC client) and reads one
//! userinfo claim: `{ "users": [{ uid, username, name, email, groups, access }], "groups": [name] }`.

use std::sync::{Arc, PoisonError, RwLock};
use std::time::{Duration, Instant};

use anyhow::Context;
use chrono::Utc;
use kronos_auth::{OidcConfig, Principal, Standing};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tokio::sync::Mutex;
use tracing::warn;

const TIMEOUT: Duration = Duration::from_secs(5);
/// Several parts of a page ask at the same time; they share one answer.
const FRESH: Duration = Duration::from_secs(10);
/// How often the directory is read again while people use the application.
const RECHECK: Duration = Duration::from_secs(60);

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

/// The last answer, for checks that must not wait for the provider.
#[derive(Default)]
struct Known {
    /// Unix seconds when it was asked for, and the answer.
    answer: Option<(i64, Arc<DirectoryData>)>,
    tried: Option<Instant>,
}

struct Inner {
    config: DirectoryConfig,
    oidc: OidcConfig,
    last: Mutex<Option<(Instant, Arc<DirectoryData>)>>,
    known: RwLock<Known>,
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
                known: RwLock::default(),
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
        let asked = Utc::now().timestamp();
        match self.fetch().await {
            Ok(data) => {
                let data = Arc::new(data);
                self.inner
                    .known
                    .write()
                    .unwrap_or_else(PoisonError::into_inner)
                    .answer = Some((asked, data.clone()));
                *last = Some((Instant::now(), data.clone()));
                Some(data)
            }
            Err(err) => {
                warn!(error = %format!("{err:#}"), "could not read the directory of the identity provider");
                last.as_ref().map(|(_, data)| data.clone())
            }
        }
    }

    /// Whether someone may still use the application, and with which groups. Answers from the
    /// last directory and never waits; a new one is fetched beside it every [`RECHECK`].
    pub fn standing(&self, principal: &Principal, signed_in_at: Option<i64>) -> Standing {
        let due = |known: &Known| known.tried.is_none_or(|at| at.elapsed() >= RECHECK);
        let (answer, stale) = {
            let known = self
                .inner
                .known
                .read()
                .unwrap_or_else(PoisonError::into_inner);
            (known.answer.clone(), due(&known))
        };
        if stale {
            let mut known = self
                .inner
                .known
                .write()
                .unwrap_or_else(PoisonError::into_inner);
            if due(&known) {
                known.tried = Some(Instant::now());
                let directory = self.clone();
                tokio::spawn(async move { directory.get().await });
            }
        }
        match answer {
            // A sign-in knows better than an answer from before it.
            Some((asked, data)) if signed_in_at.is_none_or(|at| asked > at) => {
                standing(&data, principal)
            }
            _ => Standing::Unknown,
        }
    }

    async fn fetch(&self) -> anyhow::Result<DirectoryData> {
        let Inner { config, oidc, .. } = &*self.inner;
        let issuer = oidc.issuer_url.as_ref().context("no OIDC issuer")?;
        let secret = oidc.client_secret.as_deref().context("no client secret")?;
        let http = reqwest::Client::builder()
            .timeout(TIMEOUT)
            .redirect(reqwest::redirect::Policy::none())
            .build()?;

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

fn standing(data: &DirectoryData, principal: &Principal) -> Standing {
    if let Some(user) = data.users.iter().find(|u| u.uid == principal.subject) {
        return if user.access {
            Standing::Member {
                groups: user.groups.clone(),
            }
        } else {
            Standing::Gone
        };
    }
    // An empty list, or the name under another uid, points to a different setup of the provider
    // and not to someone who left: nobody is locked out over that.
    if data.users.is_empty() || data.users.iter().any(|u| u.username == principal.username) {
        return Standing::Unknown;
    }
    Standing::Gone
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

    fn person(uid: &str, username: &str) -> Principal {
        Principal::new(
            uid,
            username,
            vec!["old".to_string()],
            kronos_auth::AuthMethod::Oidc,
            &std::collections::BTreeMap::new(),
        )
    }

    #[test]
    fn tells_who_left_and_never_locks_out_by_mistake() {
        let data = parse(
            &json!({ "directory": { "groups": [], "users": [
                { "uid": "1", "username": "alex", "groups": ["family"], "access": true },
                { "uid": "2", "username": "sam", "groups": ["family"], "access": false }
            ]}}),
            "directory",
        )
        .unwrap();
        let groups = vec!["family".to_string()];
        assert_eq!(
            standing(&data, &person("1", "alex")),
            Standing::Member { groups }
        );
        assert_eq!(standing(&data, &person("2", "sam")), Standing::Gone);
        assert_eq!(standing(&data, &person("3", "kim")), Standing::Gone);
        assert_eq!(standing(&data, &person("other", "alex")), Standing::Unknown);
        assert_eq!(
            standing(&DirectoryData::default(), &person("1", "alex")),
            Standing::Unknown
        );
    }

    #[tokio::test]
    async fn an_answer_from_before_the_sign_in_does_not_count() {
        let on = DirectoryConfig {
            enabled: true,
            ..Default::default()
        };
        let directory = Directory::new(&on, &OidcConfig::default()).unwrap();
        let kim = person("3", "kim");
        assert_eq!(directory.standing(&kim, None), Standing::Unknown);
        let users = vec![DirectoryUser {
            uid: "1".into(),
            username: "alex".into(),
            ..Default::default()
        }];
        let data = DirectoryData {
            users,
            groups: Vec::new(),
        };
        directory.inner.known.write().unwrap().answer = Some((1000, Arc::new(data)));
        assert_eq!(directory.standing(&kim, Some(1000)), Standing::Unknown);
        assert_eq!(directory.standing(&kim, Some(999)), Standing::Gone);
        assert_eq!(directory.standing(&kim, None), Standing::Gone);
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
