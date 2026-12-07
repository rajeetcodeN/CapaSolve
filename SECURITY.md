# Security Policy — CapaSolve

## Reporting a vulnerability

Email **security@digitalbiz.tech** with a description, steps to reproduce and the impact you
observed. Please don't open a public issue or disclose the problem before we have responded. We
aim to acknowledge reports within 3 business days.

## Security model

### Trust boundary
- The **browser is untrusted**. It never receives database, storage or AI credentials and never
  connects to Postgres. `src/lib/neon.ts` throws if `sql` is called in a browser, and CI fails if
  a connection string appears in the client bundle.
- All data access goes through **server functions** (`createServerFn`, `src/lib/*.server.ts`) or
  the **REST API** (`/api/v1`, `src/api/`).

### Authentication
| Caller | Credential | Verification |
|---|---|---|
| Web user | Neon Auth session (first-party cookie via the `/api/auth` proxy; the session token is passed to server functions) | `verifySessionToken` checks for an unexpired row in `neon_auth.session`. User ids or emails are never accepted as tokens, and there is no fallback identity. |
| ERP / integration | API key `cap_live_<48 hex>` in `X-API-Key` | SHA-256 hash looked up in `public.api_keys` (not revoked); organization plan must allow API access |

### Authorization and tenant isolation
- `requireOrgContext(token, roles)` resolves the caller's organization and role on the server.
  Handlers take the organization from this context, **never from client input**.
- Ids supplied by clients (schedule, machine group, capacity profile, invitation, member, API key)
  are checked with `… AND org_id = <caller org>` before use.
- Roles: `ADMIN` (team, invitations, API keys), `DEVELOPER` (planner), `GUEST` (operator).
  API keys act as `DEVELOPER` and are limited by scopes (`read`, `write`, `solve`).
- Invitations can only be accepted by the invited email address. Self-signup always creates a new
  organization with a random slug, so a new user cannot join an existing organization by name.
- **Defence in depth:** row-level security is enabled on all tenant tables
  (`migrations/0003_rls_tenant_isolation.sql`). The application connects as the table owner, so
  RLS currently restricts *other* database roles. Running the app as a non-owner role with
  per-request `app.org_id` is planned.

### Transport and browser hardening (`src/server.ts`)
- HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`,
  `Permissions-Policy`, COOP, an enforced CSP (`frame-ancestors`, `object-src`, `base-uri`,
  `form-action`) and a full CSP in report-only mode.
- CORS reflects only same-origin and `ALLOWED_ORIGINS`. Credentials are allowed only on the auth
  proxy. Cross-site requests to `/api/auth/*` from other origins are rejected with 403.

### Abuse controls
- Shared Postgres-backed rate limits: 100 requests/min per API key; AI requests per org per hour
  (`AI_REQUESTS_PER_HOUR`); browser error intake per IP.
- Request size limits: 5 MB on `/api/v1`, 16 KB on `/api/client-errors`; zod validation on all inputs.

### Secrets
- Server-only environment variables (see `docs/OPERATIONS_RUNBOOK.md` §1). Never use `VITE_*`
  for secrets.
- API keys and invitation tokens use the Web Crypto CSPRNG. API keys are shown once and stored
  hashed.

### Error handling and monitoring
- Clients receive generic error messages. Details go to structured server logs and Sentry
  (`src/lib/monitoring.server.ts`).

### Supply chain
- `npm audit --omit=dev --audit-level=high` runs in CI; Dependabot opens weekly update PRs.

## Known limitations / roadmap
- RLS does not yet apply to application queries (see above).
- The full CSP is report-only until it has been validated in production.
- Users who belong to several organizations always open their first one (no org switcher yet).
- Session tokens for server functions are cached in `localStorage` (a session cookie is also
  used). Moving fully to httpOnly-cookie-based server functions is planned.

## Incident history
| Date | Issue | Resolution |
|---|---|---|
| Nov 2026 | Database owner credentials were included in the browser bundle (`VITE_DATABASE_URL`). Several auth flaws allowed account takeover. | Fixed in the Nov 2026 hardening (see `docs/PRODUCTION_READINESS_NOV_2026.md`). Credential rotation is required (action M1). |
