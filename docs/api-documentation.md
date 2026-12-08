# API documentation

Base path: `/api`. JSON bodies. Private routes use the persistent Express session cookie. Authentication failures return 401; role failures return 403. Validation failures return 400. User-facing responses never include credential hashes or reset tokens.

## Health and authentication

- `GET /health` — public liveness response.
- `POST /auth/login` — rate-limited `{ email, password }`; inactive users are rejected. Success regenerates the session.
- `POST /auth/logout` — destroys the current session (204).
- `GET /auth/me` — authenticated safe user view.
- `PUT /auth/profile` — authenticated self-update `{ email, fullName }`; role cannot be changed here.
- `POST /auth/change-password` — authenticated `{ currentPassword, newPassword, confirmPassword }`; new password is 12–128 characters. Existing sessions are invalidated and the current session is regenerated.
- `POST /auth/forgot-password` — rate-limited `{ email }`; always responds generically whether an account exists. Requires SMTP to deliver reset email.
- `POST /auth/reset-password` — rate-limited `{ token, newPassword, confirmPassword }`; token is single-use and expires after the configured duration (default 30 minutes). Returns 204 on success.

## User management (Admin only)

`GET /users?search=&roleId=&status=active|inactive&page=1&pageSize=20`, `GET /users/roles`, `GET /users/:id`, `POST /users`, `PUT /users/:id`, `PATCH /users/:id/status`, and `POST /users/:id/reset-password`. See Milestone 2 request contracts in the route schemas. No hard-delete endpoint exists.

## Projects

Admin, CX Employee, and CX Manager can read; only Admin can write.

- `GET /projects?search=` — project list with issue/open issue/customer/apartment counts.
- `GET /projects/:id` — project detail/counts.
- `POST /projects` and `PUT /projects/:id` — `{ name, code, description }` (Admin).
- `PATCH /projects/:id/status` — `{ isActive }` (Admin); projects are deactivated rather than deleted.

## Customers

Admin, CX Employee, and CX Manager can view/create/update. Customers have no login access.

- `GET /customers?search=` — searches name, email, and normalized mobile text.
- `GET /customers/:id` — customer, associated projects/apartments, and related issues.
- `POST /customers` and `PUT /customers/:id` — `{ name, mobile, email?, address?, apartmentIds?: number[] }`. Apartment relationships are additive/preserved. Mobile numbers are normalized and duplicates return 409.

## Categories

Admin, CX Employee, and CX Manager can view and manage categories/subcategories.

- `GET /categories` — category list with subcategories and statuses.
- `POST /categories`, `PUT /categories/:id` — `{ name, description? }`.
- `PATCH /categories/:id/status` — `{ isActive }`.
- `POST /categories/subcategories`, `PUT /categories/subcategories/:id` — `{ categoryId, name, description? }`.
- `PATCH /categories/subcategories/:id/status` — `{ isActive }`.

Duplicate category names and duplicate subcategory names within one category are rejected by MySQL unique keys. Categories are not hard-deleted.

## Issues

Admin, CX Employee, and CX Manager can manage issues. Management has read-only access to issue list/details and dashboard.

- `GET /issues/options` — active projects, customers, apartments, categories/subcategories, and active CX employees for issue forms.
- `GET /issues?page=1&pageSize=20&search=&projectId=&categoryId=&priority=&status=&assignedTo=&sort=created|followup&direction=asc|desc` — paginated issue list. Search covers number, customer, and title.
- `GET /issues/my-assigned?...` — current user's assignments.
- `GET /issues/overdue?page=1&pageSize=20&projectId=&priority=&assignedTo=` — business-date overdue list, includes last follow-up and overdue days.
- `GET /issues/:id` — issue details, immutable follow-up history, and activity history.
- `POST /issues` — `{ projectId, customerId?, apartmentId?, categoryId, subcategoryId?, title, description, priority, assignedTo?, issueDate, nextFollowupDate }`; next date is required. Customer/apartment may be null for project-wide issues.
- `PUT /issues/:id` — update supplied issue fields, including status. An active issue must have a next follow-up date. Status values: `Open`, `In Progress`, `Waiting for Customer`, `Resolved`, `Closed`.
- `POST /issues/:id/followups` — `{ followupDate, remarks, status, nextFollowupDate }`. Follow-up statuses: `Completed`, `Waiting for Customer`, `Pending`. Active issues require a next date.
- `GET /issues/followups/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD&mine=true|false` — scheduled follow-ups for a date range.
- `GET /issues/dashboard` — live counts, project/category distributions, monthly creation/resolution, recent issues, and due/overdue follow-ups.

Issue numbers use a per-year counter inside the create transaction. Follow-up insertion, next-date update, and activity log are atomic. There are no follow-up edit/delete routes.

## Error shape

Errors return `{ "error": string, "code": string }`. Validation errors return 400 (`VALIDATION_ERROR`), unauthenticated requests return 401 (`UNAUTHENTICATED`), permission failures return 403 (`FORBIDDEN`), duplicate values and referenced records return 409 (`CONFLICT`), unavailable database/schema dependencies return 503 (`DATABASE_UNAVAILABLE` or `DATABASE_SCHEMA_UNAVAILABLE`), and unexpected failures return a generic 500 (`INTERNAL_SERVER_ERROR`). Internal details are logged server-side only; SQL and credentials are not returned to clients.
