# Project Development Instructions

## Architecture and stack
- Build a modular monolith: feature modules own routes, controllers, services, and repositories; shared configuration, middleware, and database access live under backend `src`.
- Backend: Node.js, Express, TypeScript strict mode, MySQL 8 through `mysql2`, Zod validation, Argon2id passwords, and Express sessions stored in MySQL.
- Frontend: semantic HTML, Tailwind CSS, vanilla JavaScript, Vite, and Chart.js. Do not add React, Vue, Angular, or another frontend framework.
- Keep HTTP handlers thin. Put business rules in services and SQL in repositories.

## Coding standards
- Use clear names, small modules, explicit types, and async error propagation.
- Validate every untrusted request body, query, and path parameter before use.
- Use parameterized SQL only. Use transactions when a business operation touches multiple related records.
- Return only fields needed by clients; never select or serialize credential hashes into API responses.
- Keep UI navigation for unfinished features visibly marked as not implemented.

## Security rules
- Hash passwords with Argon2id. Never store, log, or return plaintext passwords.
- Protect private APIs with session authentication and enforce authorization on the backend.
- Regenerate session IDs at login; destroy sessions at logout; use HttpOnly cookies and Secure cookies in production.
- Restrict CORS to configured trusted origins and enable credential support only for those origins.
- Use login rate limiting, Helmet, bounded JSON request sizes, and generic login failure messages.
- Never commit `.env`, secrets, or database credentials. Maintain `.env.example` with placeholders only.

## Database rules
- `database/schema.sql` is the approved schema source. Do not alter approved tables or columns without explaining and documenting the proposed migration in `PROJECT_STATUS.md`.
- Do not infer unspecified production schema details as approved. Record missing DDL/column assumptions and request the approved design before applying schema changes.
- Keep DB access parameterized, use least-privilege application credentials, and close pools cleanly.
- Persistent session storage needs its own provisioned `sessions` table; do not let app startup silently create or modify database tables.

## Testing requirements
- Add and run tests for authentication, authorization, invalid credentials, session lifecycle, and unauthorized API access when changing those areas.
- Run the available tests and build checks before reporting completion. Record the exact commands and results; never claim an unrun check passed.
- Keep tests deterministic and avoid connecting to a production database.

## Documentation requirements
- At the start of each development session, read `AGENTS.md`, `PROJECT_STATUS.md`, and `README.md`.
- Update `PROJECT_STATUS.md` at the end of each session with actual implementation and verification status, known gaps, and exact next tasks.
- Update architecture and API docs when routes, security, schema assumptions, or architectural decisions change.
