# HTTP API

## URLs

- Everything under `/api/v1/…`. Breaking changes get `/api/v2` (old version kept for one
  release).
- Resources are plural nouns in `kebab-case`: `/api/v1/servers/{id}`, `/api/v1/api-tokens`.
- Actions that are not CRUD are sub-resources with a verb: `POST /api/v1/servers/{id}/power`,
  `POST /api/v1/automations/{id}/trigger`.
- Path parameters use `{name}` (axum 0.8 syntax).
- Auth endpoints are fixed: `/api/v1/auth/*` (see authentication.md).
- Health, readiness and metrics are **not** on the API port (see observability.md).

## Methods & status codes

| Operation | Method | Success |
| --- | --- | --- |
| list | `GET /things` | 200 `{ items: [...], nextCursor?: string }` |
| read | `GET /things/{id}` | 200 |
| create | `POST /things` | 201 + `Location` header, body = resource |
| replace / update | `PUT` / `PATCH /things/{id}` | 200, body = resource |
| delete | `DELETE /things/{id}` | 204 |
| async action | `POST /things/{id}/action` | 202 |

## JSON

- **camelCase** field names (`#[serde(rename_all = "camelCase")]` on every DTO).
- Timestamps: RFC 3339 UTC strings (`chrono::DateTime<Utc>`), field names end in `At`
  (`createdAt`).
- IDs: strings (UUID v4 or k8s names), never database integers.
- Enums: `snake_case` strings.
- Absent optional values are `null` (not omitted) in responses.
- Lists are wrapped (`{ "items": [...] }`) so pagination/metadata can be added without breaking.
- Pagination: cursor based, `?limit=50&cursor=…` → `nextCursor`.
- DTOs live in `<app>-server/src/dto.rs` (or per route module), separate from DB/domain types.

## Errors (RFC 9457)

Every error response is `application/problem+json`:

```json
{
  "type": "about:blank",
  "title": "Unprocessable Entity",
  "status": 422,
  "code": "validation_failed",
  "detail": "template is invalid",
  "errors": [{ "field": "spec.cpu", "message": "must be > 0" }]
}
```

| Status | `code` | Helper |
| --- | --- | --- |
| 400 | `bad_request`, `invalid_body`, `invalid_query`, `invalid_path` | `ApiError::bad_request`, extractor rejections |
| 401 | `unauthenticated`, `invalid_credentials` | `ApiError::unauthorized` |
| 403 | `forbidden` | `ApiError::forbidden`, `Admin`, `require_role` |
| 404 | `not_found` | `ApiError::not_found` |
| 409 | `conflict` | `ApiError::conflict` |
| 422 | `validation_failed` (+ `errors[]`) | `ApiError::validation(..).field(..)` |
| 429 | `rate_limited` (+ `Retry-After`) | `ApiError::too_many_requests` |
| 500 | `internal_error` (generic detail, cause logged) | `ApiError::internal`, `?` on `anyhow` |
| 502 | `upstream_error` | `ApiError::bad_gateway` |
| 503 | `unavailable` | `ApiError::unavailable` |

Apps may add domain codes (`quota_exceeded`, `template_in_use`) with `ApiError::new(status, code)`.
Clients switch on `code`, never on `detail`. Every response carries `x-request-id`; the same id
is in the server logs.

## Streaming

- Server → browser events: **SSE** (`text/event-stream`) at `/api/v1/<resource>/events`.
- Bidirectional (consoles, terminals): **WebSocket** at `/api/v1/<resource>/{id}/ws`, same
  cookie auth.
