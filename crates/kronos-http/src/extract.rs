//! Extractors whose rejections are rendered as problem+json, plus client IP resolution.

use std::net::{IpAddr, SocketAddr};
use std::sync::Arc;

use axum::extract::{ConnectInfo, FromRequest, FromRequestParts};
use axum::response::{IntoResponse, Response};
use http::request::Parts;
use ipnet::IpNet;
use serde::Serialize;

use crate::error::ApiError;

/// `axum::Json` with problem+json rejections. Use it for request bodies **and** responses.
#[derive(Debug, Clone, Copy, Default, FromRequest)]
#[from_request(via(axum::Json), rejection(ApiError))]
pub struct Json<T>(pub T);

impl<T: Serialize> IntoResponse for Json<T> {
    fn into_response(self) -> Response {
        axum::Json(self.0).into_response()
    }
}

/// `axum::extract::Query` with problem+json rejections.
#[derive(Debug, Clone, Copy, Default, FromRequestParts)]
#[from_request(via(axum::extract::Query), rejection(ApiError))]
pub struct Query<T>(pub T);

/// `axum::extract::Path` with problem+json rejections.
#[derive(Debug, Clone, Copy, FromRequestParts)]
#[from_request(via(axum::extract::Path), rejection(ApiError))]
pub struct Path<T>(pub T);

/// Reverse proxies trusted for `X-Forwarded-For` (inserted by [`crate::Server`]).
#[derive(Debug, Clone, Default)]
pub struct TrustedProxies(pub Arc<Vec<IpNet>>);

impl TrustedProxies {
    pub fn contains(&self, ip: IpAddr) -> bool {
        let ip = normalize(ip);
        self.0.iter().any(|net| net.contains(&ip))
    }
}

/// Maps IPv4-mapped IPv6 addresses (`::ffff:10.0.0.1`) to plain IPv4.
pub fn normalize(ip: IpAddr) -> IpAddr {
    match ip {
        IpAddr::V6(v6) => v6.to_ipv4_mapped().map_or(IpAddr::V6(v6), IpAddr::V4),
        v4 @ IpAddr::V4(_) => v4,
    }
}

/// The TCP peer address (the last hop, e.g. the ingress controller or Authentik outpost).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct PeerIp(pub IpAddr);

impl<S: Send + Sync> FromRequestParts<S> for PeerIp {
    type Rejection = ApiError;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        ConnectInfo::<SocketAddr>::from_request_parts(parts, state)
            .await
            .map(|ci| Self(normalize(ci.0.ip())))
            .map_err(|_| ApiError::internal(anyhow::anyhow!("ConnectInfo<SocketAddr> missing")))
    }
}

/// The originating client IP: `X-Forwarded-For` is honoured only when the peer is a trusted
/// proxy; the right-most untrusted hop wins (spoof-safe).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ClientIp(pub IpAddr);

impl ClientIp {
    /// Resolves the client IP from the peer address and headers.
    pub fn resolve(peer: IpAddr, headers: &http::HeaderMap, trusted: &TrustedProxies) -> IpAddr {
        let peer = normalize(peer);
        if !trusted.contains(peer) {
            return peer;
        }
        let hops: Vec<IpAddr> = headers
            .get_all("x-forwarded-for")
            .iter()
            .filter_map(|v| v.to_str().ok())
            .flat_map(|v| v.split(','))
            .filter_map(|h| h.trim().parse::<IpAddr>().ok())
            .map(normalize)
            .collect();
        hops.iter()
            .rev()
            .find(|ip| !trusted.contains(**ip))
            .or_else(|| hops.first())
            .copied()
            .unwrap_or(peer)
    }
}

impl<S: Send + Sync> FromRequestParts<S> for ClientIp {
    type Rejection = ApiError;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        let PeerIp(peer) = PeerIp::from_request_parts(parts, state).await?;
        let trusted = parts
            .extensions
            .get::<TrustedProxies>()
            .cloned()
            .unwrap_or_default();
        Ok(Self(Self::resolve(peer, &parts.headers, &trusted)))
    }
}

#[cfg(test)]
mod tests {
    use http::{HeaderMap, HeaderValue};

    use super::*;

    fn ip(s: &str) -> IpAddr {
        s.parse().unwrap()
    }

    #[test]
    fn xff_only_from_trusted_peer() {
        let trusted = TrustedProxies(Arc::new(vec!["10.0.0.0/8".parse().unwrap()]));
        let mut headers = HeaderMap::new();
        headers.insert(
            "x-forwarded-for",
            HeaderValue::from_static("1.1.1.1, 203.0.113.9, 10.0.0.7"),
        );
        // untrusted peer: header ignored
        assert_eq!(
            ClientIp::resolve(ip("198.51.100.1"), &headers, &trusted),
            ip("198.51.100.1")
        );
        // trusted peer: right-most untrusted hop (spoofed 1.1.1.1 is ignored)
        assert_eq!(
            ClientIp::resolve(ip("10.0.0.2"), &headers, &trusted),
            ip("203.0.113.9")
        );
        // mapped IPv6 peer counts as trusted IPv4
        assert_eq!(
            ClientIp::resolve(ip("::ffff:10.0.0.2"), &headers, &trusted),
            ip("203.0.113.9")
        );
    }
}
