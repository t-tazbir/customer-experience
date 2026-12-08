# Project Status

## 1. Project Overview

Internal CX Issue Tracking System. Customers do not log in or submit issues. Milestone 3 adds the CX workspace on top of the existing authentication and User Management code.

## 2. Confirmed Business Requirements

- Roles: Admin, CX Employee, CX Manager, and Management. Management is read-only for issue data; Admin owns project writes; CX employees/managers manage CX issues, customers, categories, and follow-ups.
- Inactive users cannot authenticate. Roles are enforced in backend middleware.
- Issue numbers use `CX-YYYY-00001`; the yearly sequence must be concurrency-safe.
- Follow-ups and issue activity are historical records. Follow-up rows are append-only.
- Business date calculations use Asia/Dhaka. Resolved and Closed issues are excluded from overdue calculations.

## 3. Technology Stack

Node.js, Express 4, TypeScript strict mode, MySQL 8/mysql2, express-session with express-mysql-session, Argon2id, Zod, Vite, Tailwind CSS, vanilla JavaScript, and Chart.js. SMTP password-reset delivery uses Node's TLS/network APIs without adding a mail dependency.

## 4. Current Architecture

Modular monolith with backend feature modules for auth, users, projects, customers, categories, issues, and account/password workflows. Each feature separates routes/controllers/services/repositories except the existing user/auth conventions. Frontend pages call protected REST APIs with the session cookie.

## 5. Implemented Features

- Project list/detail API and UI, issue/open/customer/apartment counts, Admin create/edit/deactivate, CX read-only access.
- Customer search/list/detail/create/update, mobile normalization and duplicate checks, associated projects/apartments/issues, additive customer-apartment linking, and transactional customer-plus-link writes.
- Category/subcategory list/create/edit/activate/deactivate APIs and UI. Database unique keys prevent duplicate category names and duplicate subcategory names per category.
- Issue option endpoints; issue creation validates active project/customer/apartment/category/subcategory/employee relationships. Customer and apartment are optional. Issue writes and creation activity logs use a transaction.
- Paginated/searchable issue list with project/category/priority/status/assignee filters and created/follow-up sorting; assigned and overdue views; issue details, activity history, status/priority/follow-up date updates, and activity snapshots.
- Follow-up calendar-range API/UI, today/upcoming/overdue dashboard lists, transactional follow-up creation plus issue date update and activity log, and immutable follow-up history.
- Dashboard values and four charts now load from MySQL aggregate APIs; illustrative dashboard and login statistics were removed.
- Profile update, Argon2id password change, current-password verification, session invalidation/regeneration, generic forgot-password response, rate-limited single-use reset tokens stored as hashes, expiry, session revocation after reset, SMTP delivery, and reset UI.
- Management can read dashboard and issues but is blocked from issue mutations. Project writes remain Admin-only. User role changes are not exposed in profile routes.

## 6. Incomplete Features

- No live MySQL or SMTP integration has been verified in this environment. Browser end-to-end workflows also remain unverified.
- The reconstructed schema still requires comparison with the actual approved/installed database before applying migration 003. Existing active issues need verified `next_followup_date` backfill; old `due_at` is deliberately not assumed to have follow-up meaning.
- The full report/analytics modules, apartment CRUD, calendar month navigation, issue-list export, and richer profile/session management are outside the implemented slice or remain placeholders.
- SMTP reset delivery requires operator configuration. Without `SMTP_HOST`, forgot-password returns the generic response but does not send mail or create a token.
- The app currently exposes issue list/details to Management read-only; authorization is backend-enforced. Tests do not yet exercise all endpoints against a MySQL test database.

## 7. Database Structure

`database/schema.sql` now includes the existing business tables and adds `customers.address`, customer/apartment active flags, nullable issue customer, `issue_date`, `next_followup_date`, follow-up status/next date, `issue_number_counters`, `password_reset_tokens`, a unique customer phone key, and an issue follow-up index. Existing `sessions` DDL remains compatible with express-mysql-session 3.0.3.

`database/migrations/003_employee_workspace.sql` applies the Milestone 3 changes to an existing Milestone 2 database. It only adds/updates fields, indexes, and tables; it does not drop tables or delete records. It must be reviewed and applied once. The unique phone index requires checking duplicate legacy phone values first. No SQL was executed because MySQL is unavailable here.

`workspace-schema-audit.sql` is a read-only MySQL 8 diagnostic. It targets `cx_issue_tracking` explicitly and compares required tables, columns, types, nullability, enum definitions, index kinds and ordered columns, and foreign-key mappings with the reconstructed schema/migration. It inspects the session, counter, and password-reset table structures. All queries use `SELECT` and `INFORMATION_SCHEMA`; it does not read application rows or return credential hashes, session contents, reset-token values, or phone values. InnoDB `TABLE_ROWS` values are estimates. Static validation found 14 SELECT statements, no modifying statements, and valid JSON manifests for the expected columns/indexes/foreign keys. MySQL execution and server-side SQL parsing remain unverified because MySQL access is unavailable.

Latest manual database report: the operator says the database contains user records only and that `issue_number_counters` was created manually. This environment still cannot connect to MySQL (`EPERM`), so the live table/column/index inventory is unverified. Migration 003 creates `issue_number_counters` after its customer, apartment, issue, and follow-up ALTERs; MySQL DDL auto-commits, so a failure in an earlier ALTER can leave a partial migration before the counter creation. Its ADD COLUMN / ADD INDEX operations are not idempotent and can fail on rerun. It also creates `password_reset_tokens`; `sessions` is provisioned separately. No SQL was run here and no users or schema were changed.

Current investigation: repository review confirms the issue-create path expects `issue_number_counters`; account recovery expects `password_reset_tokens`; session invalidation and session auth expect `sessions`. The remaining workspace repositories require the base tables plus Milestone 3 additions described above. The MySQL connection attempt again failed with `EPERM`, and no `mysql` client is installed. Therefore exact missing-object findings are pending the operator's phpMyAdmin metadata audit. No state-specific migration was generated or applied because doing so without actual column/index metadata could repeat existing ALTERs or assume incompatible base columns. User-reported state (existing user data, no customer/project/issue records, counter table manually created) is recorded as unverified externally supplied information.

Latest audit summary supplied by the operator: 13 of 14 required tables exist; `password_reset_tokens` is absent. `customers` has legacy `name`/`mobile` fields rather than the application's `full_name`/`phone`, `apartments` lacks `floor_label`/`is_active`, existing IDs include `BIGINT UNSIGNED`, `customer_apartments` has a different primary key, follow-up status enum differs, and indexes/foreign keys have differing names/compositions. This summary does not include the actual `COLUMN_TYPE` values, pivot primary-key columns, old enum values, or complete index/FK mappings. Until those result sets are available, migration 003 is unsafe: it assumes `customers.phone` and `apartments.floor_label`, unconditionally adds columns/indexes, and converts issue IDs to `INT UNSIGNED`. A custom migration plan is additive: preserve old customer fields and copy values into application columns; add apartment fields; retain existing ID widths and FK mappings; add pair uniqueness and only genuinely missing FK/index mappings; create reset-token storage with a `user_id` type compatible with `users.id`; and extend/change the follow-up enum only after preserving its current values. No application code or database was changed. The customer-name/mobile column mismatch is a confirmed application/schema incompatibility; repository queries currently require `full_name` and `phone`.

## 8. API Endpoints

- Auth/account: `/api/auth/login`, `/logout`, `/me`, `/profile`, `/change-password`, `/forgot-password`, `/reset-password`.
- Existing Admin User Management: `/api/users` routes documented in API docs.
- Projects: `GET/POST /api/projects`, `GET/PUT /api/projects/:id`, `PATCH /api/projects/:id/status`.
- Customers: `GET/POST /api/customers`, `GET/PUT /api/customers/:id`.
- Categories: `/api/categories` plus category and subcategory POST/PUT/status PATCH routes.
- Issues: `/api/issues/options`, list, assigned, overdue, dashboard, calendar, detail, create/update, and follow-up POST routes.

Exact request shapes and roles are documented in `docs/api-documentation.md`.

## 9. Security Implementation

Session-authenticated private APIs; backend role middleware; Zod request validation; parameterized SQL; no hard-delete endpoints; no password hashes in API responses; Argon2id create/change/reset hashes; reset token random bytes stored only as SHA-256; single-use UTC expiration; generic forgot response; rate limits; no reset token logging; SMTP authenticated sessions require TLS; plaintext SMTP is only allowed outside production for local mail capture. Central SQL errors map known duplicate/foreign-key failures without returning database details.

## 10. Environment Configuration

The backend loads root `.env`. Existing settings remain: `NODE_ENV`, API/session configuration, and `DB_*`. New optional settings: `PASSWORD_RESET_RATE_LIMIT_WINDOW_MS` (900000), `PASSWORD_RESET_RATE_LIMIT_MAX` (5), `PASSWORD_RESET_TTL_MINUTES` (30), `SMTP_HOST`, `SMTP_PORT` (465), `SMTP_SECURE` (true), `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM`. Production rejects `SMTP_SECURE=false`. See `.env.example` and README; `.env` is ignored.

## 11. Tests and Results

Focused tests added for Asia/Dhaka date behavior, mandatory follow-up dates, concurrency-safe yearly issue number allocation using a fake connection pool, follow-up transaction grouping, overdue/dashboard predicate consistency, role authorization, password hashing/change, invalid current password, and rejected used/expired/invalid reset tokens. During the workspace error audit, `backend/test/error-handler.test.ts` passed all 4 cases when run directly with `node --import tsx backend/test/error-handler.test.ts`. The current root `npm run build` passed (backend TypeScript and frontend Vite production builds). The current root `npm test` failed before test discovery because `tsx` could not open its IPC socket (`listen EPERM /tmp/tsx-1000/26.pipe`). Earlier direct runs in this development session passed 25 tests across account, workspace authorization/service, auth repository/service, environment, and session-store tests. Direct `users.test.ts` ran 9 assertions: 4 isolated service/repository tests passed; 5 HTTP tests failed because the sandbox blocks localhost sockets (`listen EPERM 127.0.0.1`). No live SQL tests are claimed.

Workspace error audit: route registration, frontend endpoint paths, credentials inclusion, and static repository/schema dependencies were reviewed for all affected modules. The database connection attempt failed with `EPERM` before MySQL could be inspected, so no actual-table/query comparison, browser workflow, or database-backed endpoint test is verified. The repeated 500 reports are consistent with an unapplied or divergent employee-workspace schema (repositories depend on migration 003 columns/tables), but this remains a hypothesis until the read-only audit is run against the target DB. Error middleware now maps known request, permission, missing-schema, and unavailable-database errors to useful status/code responses without returning SQL or stack traces. No migration was run and no database records were changed.

Static module audit results:
- Dashboard: page calls `GET /api/issues/dashboard`; route permits Admin, CX Employee, CX Manager, and Management. Repository aggregates depend on migration 003 issue/follow-up fields.
- Create Issue / All Issues / My Assigned Issues / Overdue Issues: frontend paths map to `/api/issues/options`, `POST /api/issues`, `GET /api/issues`, `GET /api/issues/my-assigned`, and `GET /api/issues/overdue`. Static paths match route order; management reads are excluded from options and mutations. SQL depends on issue counters and the workspace issue/follow-up columns.
- Follow-up Calendar: page calls `GET /api/issues/followups/calendar`; submission calls `POST /api/issues/:id/followups`. Routes are registered before `/:id`, and write authorization is enforced. Repository requires follow-up status/next date columns.
- Projects: list/detail use `GET /api/projects` and `GET /api/projects/:id`; reads are allowed for Admin/CX Employee/CX Manager, writes are Admin-only. Queries also depend on active flags and apartment relationship tables.
- Customers: list/detail/create/update paths match `/api/customers`; Admin/CX Employee/CX Manager are authorized. Queries expect address, active flags, and customer-apartment relationships.
- Categories: list and category/subcategory create/update/status paths match `/api/categories`; Admin/CX Employee/CX Manager are authorized. Queries use the schema's category/subcategory tables and active fields.
- Frontend: workspace requests use relative `/api` URLs with `credentials: 'include'`; API failures throw the server's error message into visible toast handling. The table helper has an explicit empty state; it does not substitute mock rows.

## 12. Known Issues

- Database schema is reconstructed; the local live schema cannot be accessed from this environment. The audit summary is operator-provided; detailed metadata remains unavailable here. The reported user-only row state and manually created counter table are not independently verified.
- Migration 003 is a one-time script and can stop if its assumptions differ from a target schema. Back up and inspect before application.
- Active legacy issues without a verified next follow-up date require CX review before migration rollout.
- SMTP only supports implicit TLS or unauthenticated local non-TLS SMTP; STARTTLS submission on port 587 is not implemented.
- Full browser workflows and full database-backed authorization/transaction tests remain pending.
- The sandbox blocks tsx IPC sockets and local MySQL, limiting standard test and runtime verification.
- Live module failures have not been reproduced against MySQL. `workspace-schema-audit.sql` is a read-only audit script; run it with MySQL access to verify actual tables, columns, indexes, and constraints before selecting or applying a migration.

## 13. Current Development Phase

Milestone 3 implementation is in progress. Backend business APIs and the primary frontend workflows are implemented and compile; production readiness is pending database review/migration and end-to-end verification.

## 14. Exact Next Development Tasks

1. Obtain the full phpMyAdmin audit result sets for columns (including actual types and enum members), indexes, and foreign-key mappings; the supplied summary is insufficient to distinguish equivalent constraints or safely preserve enum values.
2. Prepare a new additive, resumable migration using conditional metadata guards, customer legacy-field copy-forward, original ID widths, and relationship-equivalence checks. Do not rerun migration 003 unchanged.
3. Preserve account and role data; verify customer mobile duplicates before adding uniqueness and verify all FK column types before adding relationships.
3. Run DB-backed API/integration tests and browser workflows for dashboard, projects, customers, categories, issue options/list/detail/create/update, assigned/overdue views, and follow-ups in an environment with MySQL and local sockets.
4. Configure local Mailpit (`SMTP_HOST=127.0.0.1`, port 1025, `SMTP_SECURE=false`) and verify reset delivery, expiry, one-time use, and session invalidation.
5. Complete remaining UI/report polish (calendar range navigation, project detail page, apartment administration if required) and update this status after each verified module.

## 15. Important Technical Decisions

- Issue number increments use a locked yearly counter row, not `MAX(issue_number)`, to avoid concurrent duplicates.
- Follow-up writes are append-only; issue next date and activity history update in the same transaction.
- `due_at` is not copied into `next_followup_date`; they may mean different things. Legacy date values require domain review.
- Reset tokens are hashed, generic responses do not disclose account existence, and token material never reaches logs or API output.
- Migrations do not drop/recreate existing tables. Existing production data has not been modified.
