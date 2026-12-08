# API documentation

Base path: `/api`. JSON request/response bodies. Private endpoints use the configured session cookie. CORS permits the configured `FRONTEND_ORIGIN` with credentials.

## `GET /api/health`

Public liveness check. Returns `200 { "status": "ok" }`.

## `POST /api/auth/login`

Rate limited. Body must be exactly `{ "email": string, "password": string }`. Email is validated and normalized to lowercase. Successful login returns `200 { "user": { "id", "email", "fullName", "role" } }` and establishes a regenerated session cookie. Invalid credentials return a generic `401 { "error": "Invalid email or password" }`; invalid payload returns `400`.

Roles are `Admin`, `CX Employee`, `CX Manager`, and `Management` as defined by the approved role records. Inactive users cannot authenticate.

## `POST /api/auth/logout`

Destroys the current session and clears its cookie. Returns `204`, including if no session is present.

## `GET /api/auth/me`

Requires an authenticated session. Returns `200 { "user": { "id", "email", "fullName", "role" } }`; otherwise returns `401`.

## Error shape

Expected errors are JSON `{ "error": string }`. Unhandled failures return a generic `500` response without exposing internal details. No project, customer, category, issue, follow-up, reporting, or administration endpoints are implemented in this milestone.
