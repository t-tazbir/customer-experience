# CX Issue Tracking System

Internal issue management workspace for authorized CX employees and managers. Customers do not log in or submit issues. Management has read-only issue/dashboard access.

## Stack

- Node.js 20+, npm workspaces, Express 4, strict TypeScript, MySQL 8/mysql2
- Express sessions with persistent `express-mysql-session` storage, Argon2id, Zod
- Vite, Tailwind CSS, vanilla JavaScript, Chart.js

## Setup

1. Copy `.env.example` to the repository root as `.env`. The backend always reads this file from the workspace root. Use `openssl rand -hex 32` for `SESSION_SECRET`; the placeholder is rejected. Set database host/name/user/password. `DB_PASSWORD` may be empty only for a local passwordless MySQL account.
2. Install packages: `npm install`.
3. For a new database, review `database/schema.sql` and run `mysql -u root -p < database/schema.sql`. This script creates missing tables and seeds roles; it does not alter existing objects.
4. For an existing Milestone 2 database, review `database/migrations/003_employee_workspace.sql` and apply it once with a schema-owner account: `mysql -u root -p cx_issue_tracking < database/migrations/003_employee_workspace.sql`. It adds customer/apartment status and address columns, issue/follow-up fields, indexes, issue-number counters, and reset-token storage without dropping tables or records. Check existing customer phones for duplicates before the unique mobile index. Review and backfill active legacy issues' `next_followup_date` values from CX records; the migration does not assume the old `due_at` date was a follow-up date.
5. Provision the persistent session table with `database/provision-sessions.sql` if it is missing. `sessions` is required; startup fails clearly when it is unavailable and never falls back to memory.
6. Create the first active Admin out of band with an Argon2id password hash. No default credentials are seeded.
7. Start the API and frontend in separate terminals: `npm run dev:backend` and `npm run dev:frontend`. Open `http://localhost:5173`.

## Password reset email

Password reset requires SMTP. Production should use an implicit-TLS SMTP endpoint (commonly port 465), `SMTP_SECURE=true`, and a restricted sender account. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` in `.env`. The reset token is stored only as a SHA-256 hash and is never returned or logged.

For local testing, run Mailpit and set `SMTP_HOST=127.0.0.1`, `SMTP_PORT=1025`, `SMTP_SECURE=false`, leave SMTP username/password empty, and set `SMTP_FROM=cx-issue@example.test`. View captured mail in Mailpit's local web UI. Non-TLS SMTP is rejected in production; authenticated SMTP always requires TLS.

## Commands

- `npm run dev:backend` — Express API with TypeScript watch mode.
- `npm run dev:frontend` — Vite development server.
- `npm run build` — backend TypeScript compile and frontend production build.
- `npm test` — backend test suite.

### Read-only workspace database audit

Before applying the employee workspace migration to an existing installation, inspect the live schema and compare it with `database/schema.sql` and `database/migrations/003_employee_workspace.sql`. The diagnostic SQL is read-only:

```sh
mysql -u "$DB_USER" -p cx_issue_tracking < workspace-schema-audit.sql
```

For phpMyAdmin, select the `cx_issue_tracking` database, open the SQL tab, paste the contents of `workspace-schema-audit.sql`, and run it. The script explicitly audits `cx_issue_tracking` even if another database is selected by a connection. All audit results come from `INFORMATION_SCHEMA`; InnoDB row counts are estimates. It compares required table/column definitions, enum types, index kinds and ordered columns, and foreign-key mappings. It does not read application records, password hashes, session data, reset tokens, or customer values. Review results before applying any migration. The application returns HTTP 503 with `DATABASE_SCHEMA_UNAVAILABLE` when MySQL reports a missing table or column; it does not attempt an automatic migration.

See [API documentation](docs/api-documentation.md), [architecture](docs/architecture.md), and [PROJECT_STATUS.md](PROJECT_STATUS.md) for endpoint and verification details. Database migrations must be reviewed before applying to an existing database.
