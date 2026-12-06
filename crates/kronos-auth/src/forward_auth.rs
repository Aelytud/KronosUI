//! Forward auth: identity headers from a trusted reverse proxy (Authentik proxy outpost).
//!
//! Fail-closed: headers are only accepted when the TCP peer is inside
//! `auth.forward_auth.trusted_proxies` and – if configured – the shared secret matches.
//! Identity headers from any other peer are rejected with 401, never silently ignored, so a
//! misconfigured network path surfaces immediately.

use std::collections::BTreeMap;
use std::net::IpAddr;

use http::HeaderMap;
use ipnet::IpNet;
use kronos_http::{ApiError, normalize_ip};
use subtle::ConstantTimeEq;

use crate::config::ForwardAuthConfig;
use crate::principal::{AuthMethod, Principal};

#[derive(Debug, Clone)]
pub(crate) struct ForwardAuth {
    cfg: ForwardAuthConfig,
}

impl ForwardAuth {
    pub(crate) fn new(cfg: ForwardAuthConfig) -> Self {
        Self { cfg }
    }

    fn trusted(&self, peer: IpAddr) -> bool {
        let peer = normalize_ip(peer);
        self.cfg
            .trusted_proxies
            .iter()
            .any(|net: &IpNet| net.contains(&peer))
    }

    /// `Ok(None)` when the request carries no identity headers.
    pub(crate) fn authenticate(
        &self,
        peer: IpAddr,
        headers: &HeaderMap,
        role_map: &BTreeMap<String, Vec<String>>,
    ) -> Result<Option<Principal>, ApiError> {
        let h = &self.cfg.headers;
        let uid = header(headers, &h.uid);
        let username = header(headers, &h.username);
        if uid.is_none() && username.is_none() {
            return Ok(None);
        }

        if !self.trusted(peer) {
            tracing::warn!(%peer, "forward-auth headers from untrusted peer rejected");
            return Err(ApiError::unauthorized(
                "identity headers from untrusted proxy",
            ));
        }

        if let Some(expected) = self.cfg.shared_secret.as_deref().filter(|s| !s.is_empty()) {
            let provided = header(headers, &self.cfg.shared_secret_header).unwrap_or_default();
            let ok: bool = provided.as_bytes().ct_eq(expected.as_bytes()).into();
            if !ok {
                tracing::warn!(%peer, "forward-auth shared secret mismatch");
                return Err(ApiError::unauthorized("invalid proxy shared secret"));
            }
        }

        let username = username.or(uid).unwrap_or_default().to_string();
        let subject = uid.unwrap_or(&username).to_string();
        let groups =
            header(headers, &h.groups).map_or_default(|raw| split_groups(raw, &h.groups_separator));

        let mut principal =
            Principal::new(subject, username, groups, AuthMethod::ForwardAuth, role_map);
        principal.display_name = header(headers, &h.name).map(ToString::to_string);
        principal.email = header(headers, &h.email).map(ToString::to_string);
        Ok(Some(principal))
    }
}

fn header<'a>(headers: &'a HeaderMap, name: &str) -> Option<&'a str> {
    headers
        .get(name)
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|s| !s.is_empty())
}

fn split_groups(raw: &str, sep: &str) -> Vec<String> {
    let mut groups: Vec<String> = raw
        .split(sep)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToString::to_string)
        .collect();
    groups.sort();
    groups.dedup();
    groups
}

#[cfg(test)]
mod tests {
    use http::HeaderValue;

    use super::*;

    fn fa(secret: Option<&str>) -> ForwardAuth {
        ForwardAuth::new(ForwardAuthConfig {
            enabled: true,
            trusted_proxies: vec!["10.42.0.0/16".parse().unwrap()],
            shared_secret: secret.map(Into::into),
            ..ForwardAuthConfig::default()
        })
    }

    fn headers() -> HeaderMap {
        let mut h = HeaderMap::new();
        h.insert("x-authentik-uid", HeaderValue::from_static("uid-123"));
        h.insert("x-authentik-username", HeaderValue::from_static("elia"));
        h.insert(
            "x-authentik-email",
            HeaderValue::from_static("e@example.com"),
        );
        h.insert(
            "x-authentik-groups",
            HeaderValue::from_static("ops|authentik Admins|ops"),
        );
        h
    }

    fn roles() -> BTreeMap<String, Vec<String>> {
        BTreeMap::from([("admin".into(), vec!["authentik Admins".into()])])
    }

    #[test]
    fn trusted_peer_yields_principal() {
        let p = fa(None)
            .authenticate("10.42.1.5".parse().unwrap(), &headers(), &roles())
            .unwrap()
            .unwrap();
        assert_eq!(p.subject, "uid-123");
        assert_eq!(p.groups, vec!["authentik Admins", "ops"]);
        assert!(p.is_admin());
        assert_eq!(p.method, AuthMethod::ForwardAuth);
    }

    #[test]
    fn untrusted_peer_is_rejected_and_no_headers_is_none() {
        assert!(
            fa(None)
                .authenticate("203.0.113.5".parse().unwrap(), &headers(), &roles())
                .is_err()
        );
        assert!(
            fa(None)
                .authenticate("203.0.113.5".parse().unwrap(), &HeaderMap::new(), &roles())
                .unwrap()
                .is_none()
        );
    }

    #[test]
    fn shared_secret_enforced() {
        let auth = fa(Some("0123456789abcdef"));
        let peer = "::ffff:10.42.1.5".parse().unwrap();
        assert!(auth.authenticate(peer, &headers(), &roles()).is_err());
        let mut h = headers();
        h.insert(
            "x-kronos-proxy-secret",
            HeaderValue::from_static("0123456789abcdef"),
        );
        assert!(auth.authenticate(peer, &h, &roles()).unwrap().is_some());
    }
}
