# CapaSolve — Testing Guide

| Layer | Tool | Location | Runs in CI |
|---|---|---|---|
| Unit and integration | Vitest | `capasolve/src/**/__tests__/*.test.ts` | Every push and PR (`ci.yml`) |
| End-to-end | Playwright | `capasolve/e2e/*.spec.ts` | Every successful Vercel deployment (`e2e-preview.yml`) |
| Static | TypeScript, ESLint + Prettier | — | Every push and PR |
| Supply chain | `npm audit --omit=dev --audit-level=high` | — | Every push and PR |
| Bundle secret guard | grep for connection strings / secret names in `.vercel/output/static` | — | Every push and PR |
| Migrations | Apply on a Neon branch (manual; see `DATABASE.md`) | `capasolve/migrations` | — |

## Unit and integration (Vitest)

```bash
cd capasolve
npm test            # all suites
npm run test:watch
```

| Suite | Covers |
|---|---|
| `auth.test.ts` | Session verification, no fallback identity, role enforcement, API-key rejection |
| `apiRouter.test.ts` | REST auth (hashed keys, revoked, plan gating, scopes), tenant isolation of orders, validation, rate limits, routing |
| `deep-functional.test.ts` | Solver constraints, modes, permissions, REST solve + orders CRUD (per-tenant), MES lifecycle, CSV normalisation |
| `scheduler.test.ts` | Scheduling engine |
| `store.test.ts` | App store behaviour |
| `dataCleaner.test.ts` | ERP data cleaning |
| `webhook.test.ts` | Webhook dispatcher |

Database access is mocked with `vi.mock("../neon")` / `vi.mock("../db-service")`. Tests never
touch a real database.

> **Windows:** run Vitest from PowerShell or a `D:\` path. From Git Bash (`/d/...`) vitest is
> loaded twice and every suite fails with `reading 'config'`.

## End-to-end (Playwright)

```bash
npx playwright install chromium      # first time only
npm run test:e2e                     # starts `npm run dev` on :5173
E2E_BASE_URL=https://<preview>.vercel.app npm run test:e2e
```

- `e2e/public.spec.ts`: public pages render without errors, protected routes redirect to login, a wrong password is rejected, security headers, `/api/health`, REST API rejects missing or legacy keys, auth proxy rejects cross-site origins.
- `e2e/authenticated.spec.ts`: signs in and checks the dashboard and team settings. Runs only when `E2E_EMAIL` / `E2E_PASSWORD` are set. **Use a dedicated test account in a staging workspace.**

GitHub secrets used by `e2e-preview.yml`: `E2E_EMAIL`, `E2E_PASSWORD`, and
`VERCEL_AUTOMATION_BYPASS_SECRET` (if Vercel Deployment Protection is on).

## What is not covered yet
- Signed-in E2E flows beyond sign-in (schedule save/load, invitations, API-key creation). These need a seeded staging workspace.
- Server functions are exercised through their helpers (`session.server`, `router`), not end-to-end through the TanStack RPC layer.
- Load and performance tests for the solver at plan limits.
- `scripts/deep-functional-tests.mjs` is a manual, live-environment check. It must never be pointed at production data.

## Adding tests
- New server logic gets a Vitest test with mocked SQL, covering both the allowed and the forbidden (cross-tenant / wrong role) path.
- New user-visible flows get a Playwright spec. Prefer `#id` and role selectors over text.
