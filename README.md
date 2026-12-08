# CX Issue Tracking System

Internal CX employee issue management and monitoring application. Customers do not log in or submit issues. This repository currently contains the first milestone foundation only; unfinished navigation entries are placeholders.

## Requirements
- Node.js 20 or newer and npm.
- MySQL 8 with an approved database schema and a least-privilege application account.

## Setup
1. Copy `.env.example` to `.env` and set a long random `SESSION_SECRET`, database credentials, and the frontend origin. Set `SESSION_COOKIE_SECURE=true` when served over HTTPS in production.
2. Install dependencies with `npm install`.
3. Provision the approved `cx_issue_tracking` schema and a compatible `sessions` table. The supplied `database/schema.sql` intentionally does not create tables because the approved DDL was not present in the initial workspace.
4. Start the API with `npm run dev:backend` and the UI with `npm run dev:frontend` in separate terminals.
5. Open `http://localhost:5173`. The dashboard currently uses illustrative static figures and is not connected to backend data.

## Commands
- `npm run dev:backend` — API with TypeScript watch mode on port 3000.
- `npm run dev:frontend` — Vite development server on port 5173.
- `npm run build` — compile backend and build frontend assets.
- `npm test` — backend authentication and authorization tests.

The backend exposes `GET /api/health`, `POST /api/auth/login`, `POST /api/auth/logout`, and `GET /api/auth/me`. See [API documentation](docs/api-documentation.md), [architecture](docs/architecture.md), and [project status](PROJECT_STATUS.md).
