# Project Status

## 1. Project Overview
CX Issue Tracking System is an internal application for authorized CX employees to create and manage customer-related issues. Customers do not log in or submit issues. The initial workspace was empty apart from environment metadata; no approved schema or prior documentation was available.

## 2. Confirmed Business Requirements
- Roles: Admin, CX Employee, CX Manager, and Management (COO and Department Head share Management).
- Management is read-only for issue operations. CX Employees and CX Managers monitor/manage issues under authorization rules.
- Preserve issue and follow-up history in later milestones.
- This milestone is limited to backend foundation, authentication, and frontend dashboard foundation. CRUD features are not included.

## 3. Technology Stack
- Backend: Node.js, Express 4, TypeScript strict mode, MySQL 8/mysql2, Express sessions, express-mysql-session, Argon2, Zod, Helmet, CORS, express-rate-limit.
- Frontend: HTML, Tailwind CSS 4, vanilla JavaScript, Vite, Chart.js.

## 4. Current Architecture
Modular monolith in root npm workspaces. Backend auth separates HTTP routes, service, MySQL repository, validation, and middleware. Frontend is a Vite static application. See `docs/architecture.md`.

## 5. Implemented Features
- Express app factory, environment validation, MySQL pool configuration, health route, Helmet, bounded JSON parsing, configured-origin CORS, centralized errors, and login limiter.
- Login/logout/current-user routes; Argon2id verification, generic invalid login response, session regeneration, safe session user object, MySQL session store configuration, and auth/role middleware.
- Responsive static corporate dashboard with sidebar groups, header/profile affordance, metric cards, charts, recent issue table, and clear not-implemented navigation placeholders.
- Required documentation and environment example.

## 6. Incomplete Features
- Backend dependency installation was blocked by unavailable npm registry DNS (`EAI_AGAIN registry.npmjs.org`). Dependencies are declared but not installed; TypeScript compilation and automated tests therefore could not run.
- Approved schema DDL is missing. `database/schema.sql` is a non-destructive placeholder and does not make the database installable.
- `users` and `roles` auth column names are assumptions documented in architecture docs. The `sessions` table must be separately provisioned for persistent sessions.
- Login screen and frontend session bootstrap/login/logout wiring are implemented. Dashboard metrics and profile identity are illustrative static content.
- All business modules (user/project/customer/apartment/category/subcategory/issue/follow-up/report/activity) are unimplemented.

## 7. Database Structure
Approved table names supplied: roles, users, projects, customers, apartments, customer_apartments, issue_categories, issue_subcategories, issues, issue_followups, issue_activity_logs. No DDL/columns/keys were present, so no business DDL was invented. Current auth query expects `roles(id,name)`, `users(id,email,full_name,password_hash,role_id,is_active)`. Session storage expects compatible `sessions` table. No database change is proposed as approved.

## 8. API Endpoints
- `GET /api/health` — liveness.
- `POST /api/auth/login` — validated, rate-limited session login.
- `POST /api/auth/logout` — destroy session.
- `GET /api/auth/me` — authenticated safe user profile.
- No business CRUD endpoints exist.

## 9. Security Implementation
Parameterized auth lookup, Argon2id verification, generic credential failure, session ID regeneration, HttpOnly cookie, configurable SameSite, production Secure enforcement, MySQL session store with table auto-creation disabled, login rate limiting, Helmet, strict configured CORS, Zod login validation, private-route and role middleware. No password hash is returned.

## 10. Environment Configuration
See `.env.example`. Required: `SESSION_SECRET` (minimum 32 characters), `DB_USER`, and `DB_PASSWORD`. Production requires `SESSION_COOKIE_SECURE=true`. Configure `FRONTEND_ORIGIN`, session cookie settings, database host/port/name, and rate limits per environment.

## 11. Tests and Results
Auth tests were added for unauthorized access, invalid payload/credentials, login/profile/logout session behavior, and role middleware. `npm test` was attempted but could not start because `tsx` is unavailable; npm installation failed because registry DNS resolution returned `EAI_AGAIN`. `npm run build` was attempted but could not start because `tsc` is unavailable. `node --check frontend/src/main.js` and `node --check frontend/vite.config.js` passed. No automated test suite or TypeScript build is claimed as passing.

## 12. Known Issues
- The exact approved schema is absent. Auth query cannot be confirmed against it; sessions DDL is also not supplied.
- Static dashboard data is illustrative and must not be treated as live reporting.
- Most dashboard actions remain presentational placeholders; navigation explicitly identifies unfinished features.
- npm dependencies cannot currently be fetched from the registry in this environment, so server-side execution/build remains unverified.

## 13. Current Development Phase
Milestone 1 implementation and verification.

## 14. Exact Next Development Tasks
1. In a network-enabled environment, run `npm install`, then run `npm test` and `npm run build`; fix any surfaced issues.
2. Obtain and review the approved schema DDL and align auth mappings without silently changing it.
3. Agree/provision the MySQL session table compatible with express-mysql-session.
4. Replace illustrative dashboard values and profile identity once authorized API data endpoints are scoped and available.
5. Begin the next authorized feature milestone only after scope approval; do not start CRUD in this milestone.

## 15. Important Technical Decisions
- No business DDL was created because the approved design was missing.
- Session table auto-creation is disabled to avoid unapproved schema mutations.
- Authentication uses one explicit assumed user/role column contract pending approved DDL confirmation.
- Dashboard content is static and unfinished navigation reports that status to the user.
- Vite proxies `/api` to the backend during development; production reverse-proxy/API hosting still needs environment-specific deployment configuration.
