# Architecture

## Current shape

The application is a modular monolith with separate npm workspaces:

- `backend`: Express REST API, strict TypeScript, shared configuration, MySQL pool, security middleware, and the authentication feature.
- `frontend`: Vite served semantic HTML, Tailwind CSS, vanilla JavaScript, and Chart.js. It is currently a static dashboard foundation.
- `database`: reserved for approved MySQL DDL. The starter workspace did not include the approved schema, so the checked-in SQL file does not create or modify tables.

Feature modules own their routes, services, and repositories. The auth service handles credential verification and generic login failures; the MySQL repository owns parameterized SQL. Express routes handle HTTP/session orchestration. Shared middleware handles validation, authentication, and role checks.

## Session and security flow

The API uses an Express session with a MySQL-backed store in production. Login validates the payload, looks up the user by normalized email, verifies Argon2id, regenerates the session ID, and stores only a safe user view in session data. Logout destroys the server-side session and clears the cookie. The MySQL session table must be provisioned in advance; automatic table creation is disabled.

Helmet, configured-origin credentialed CORS, a bounded JSON parser, login rate limiting, HttpOnly cookies, and production Secure cookies are configured centrally. `requireRoles` provides backend role checks for future private routes. Management remains read-only by authorization policy; no issue mutation routes exist in this milestone.

## Current schema contract gap

The approved schema was not included. Current auth SQL expects `roles(id, name)` and `users(id, email, full_name, password_hash, role_id, is_active)`. The session store expects an express-mysql-session-compatible `sessions` table. These are implementation assumptions, not approved DDL. Confirm them against the approved schema before applying database changes or connecting production data.

## Frontend

The current dashboard layout includes responsive sidebar navigation, a header/profile affordance, summary cards, Chart.js charts, and a recent-issues table with illustrative data. Non-dashboard links display an explicit not-implemented message. Authentication UI wiring and API-backed dashboard data remain future work.
