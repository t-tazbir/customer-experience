# Architecture

## Current shape

The application is a modular monolith with root npm workspaces:

- `backend`: Express REST API in strict TypeScript. Feature modules separate routes, controllers, services, and MySQL repositories.
- `frontend`: Vite, Tailwind, vanilla JavaScript, and Chart.js. Pages call the API with the authenticated session cookie.
- `database`: reconstructed MySQL 8 bootstrap schema and additive migrations. The original approved DDL was not present in the starter repository; inspect existing database objects and review migrations before deployment.

The database columns follow `database/schema.sql`: projects use `is_active`; customers use `full_name`, `phone`, `email`, `address`, and `is_active`; apartments use `project_id`, `unit_number`, and `is_active`; issues store `issue_date` and `next_followup_date`; follow-ups store immutable activity rows and their own `status`/`next_followup_date`.

## Access control

All private APIs use the session. Backend role middleware authorizes each route. CX Employees and CX Managers can create/update issues, add follow-ups, view customers/categories and read projects; only Admin can mutate projects and manage users. Management can read issues and dashboard data and cannot mutate issue records. Customers have no accounts or portal.

## Issue and follow-up transactions

Issue creation checks active projects, categories, subcategories, customers, apartments, and responsible CX employees. Apartment/project and customer/apartment relationships are checked before insertion. A row in `issue_number_counters`, keyed by year, is atomically incremented inside the issue creation transaction, producing `CX-YYYY-00001` style identifiers. Issue creation and its initial activity log commit together.

Follow-up creation locks the issue, writes a new append-only follow-up row, updates `issues.next_followup_date`, and inserts an activity log in one transaction. Historical follow-ups have no update or delete endpoint. Active issues/follow-ups require a next date; Resolved and Closed issues do not. Updates preserve before/after JSON activity entries.

Overdue calculations compare `next_followup_date` to the current Asia/Dhaka business date and exclude Resolved/Closed issues. Dashboard metrics and overdue lists use the same predicate.

## Authentication and password recovery

Sessions use `express-mysql-session` and the provisioned `sessions` table. Table auto-creation and in-memory fallback are disabled. Startup verifies the store and required columns before opening the listener.

Passwords use Argon2id. Password changes validate the current password, store a new hash, invalidate existing sessions, and regenerate the active session. Reset tokens use 32 random bytes; only SHA-256 hashes are persisted, with UTC expiry and single-use state. Reset requests have a generic response and rate limit. SMTP uses TLS in production; unauthenticated non-TLS SMTP is supported only for local development capture tools.

## Database changes

`database/schema.sql` describes new installs. `database/migrations/003_employee_workspace.sql` adds the fields/tables/indexes needed by the employee workspace without dropping tables or records. Its `next_followup_date` remains unset for legacy active issues because `due_at` is not assumed to represent a CX follow-up date. Review existing phone duplicates and set valid legacy follow-up dates before production use. SQL execution against MySQL remains pending until a server is available.
