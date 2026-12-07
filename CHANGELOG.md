# Changelog

All notable changes to CapaSolve. Format based on [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased] — production hardening (Nov 2026)

Full details and verification: [`docs/PRODUCTION_READINESS_NOV_2026.md`](docs/PRODUCTION_READINESS_NOV_2026.md).

### Beta readiness (Dec 2026, batches E–I)
- **Breaking (REST API):** `/api/v1/machines` and `/api/v1/capacity` now read and write the organization's saved plan, the same data the web app uses. `POST /machines` takes `{ id, machineGroupId, name? }`. `POST /capacity/overrides` takes `{ date, setterCapacityPct?, operatorCapacityPct?, isHoliday? }`, with no `profileId`. Writes to orders, machines and capacity return `409` if the plan changed during the request.
- `/schedule/solve` accepts `setupMatrixRules`.
- Security: the print report escapes all values, sign-out clears local data, CSV exports neutralise formulas, the solver has input limits, and the service worker was rewritten.
- Data safety: cloud save includes machines, setup rules, materials and maintenance. The saved plan loads automatically after sign-in. Save has a version check (migration `0004`). Destructive actions ask for confirmation, and duplicate order IDs are rejected.
- Honesty: Shifts and What-If pages are hidden in production. Static status badges, invented numbers and fake "sent" messages were removed. Rule-based features are labelled as such.
- Free beta: pricing reworded, API keys enabled for every workspace, Terms/Privacy consent at signup, new privacy policy and terms drafts, and admin workspace export and deletion.
- Correctness:
  - Capacity defaults match the solver.
  - Capacity inputs no longer re-solve on every keystroke.
  - The drawer keeps a step on its own date.
  - The solver no longer changes its input, which made setup times drift.
  - Dates are read day-first everywhere.
  - Maintenance blocks only the chosen machine.
  - Invitations survive email verification.
  - Hardcoded 2026 default dates were removed.

### Security
- Removed all database and storage credentials from the browser bundle. Database access is now server-only. **Rotate the Neon password.**
- Email/password sign-in and sign-up go through Neon Auth (passwords were previously not verified).
- Removed the OAuth "session reconciler" that could hand out other users' sessions.
- The password-reset token is no longer shown in the UI.
- Server-side session verification against `neon_auth.session`; no fallback identity.
- Tenant ownership checks on all server functions and REST endpoints. Signup can no longer join an existing org by name, and invitations are bound to the invited email.
- CORS allow-list, auth-proxy origin check, security headers (HSTS, frame blocking, CSP).
- AI endpoint requires login and has a per-org quota.
- Row-level security on all tenant tables (defence in depth).

### Added
- REST API keys stored as SHA-256 hashes, with scopes and revocation; **Settings → API Keys** UI.
- REST endpoints: `/api/v1/machines`, `/api/v1/capacity`, `/api/v1/capacity/overrides`.
- `GET /api/health`, `POST /api/client-errors`; structured error logging and optional Sentry.
- Shared Postgres-backed rate limiting.
- Versioned migrations (`migrations/`, `npm run db:migrate:status`).
- Playwright E2E suite, a preview-deploy E2E workflow, Dependabot, and CI gates for lint, audit and bundle secrets.
- Docs: `SECURITY.md`, `CONTRIBUTING.md`, OpenAPI spec, database reference, testing guide, operations runbook, data-protection notes.

### Changed
- `/api/v1/orders` stores orders per organization in Postgres (previously one in-memory list shared by all tenants).
- API keys use the `cap_live_` prefix. Legacy `cs_live_` / demo keys are rejected.
- `zod` upgraded to v4; `xlsx` moved to the patched SheetJS 0.20.3 build.
- `NEON_AUTH_BASE_URL` is now required (no hardcoded fallback).

### Fixed
- `upsert` generated invalid `ON CONFLICT` SQL, so schedule saves failed silently.
- Invited users landed in their auto-created personal workspace instead of the inviting one.
- Anonymous users could open protected pages directly (missing client-side redirect after hydration).

### Removed
- Legacy `neon-client` query builder, unused realtime stub, unrouted duplicate API handlers, unused AI cleaning server function.

## [0.1.0-beta]
- Initial beta: finite-capacity scheduler, Gantt, capacity planning, ERP data cleaning, MES tracking, AI assistant, team management.
