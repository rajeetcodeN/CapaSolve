# CapaSolve — Developer Guide

Product overview, architecture and the documentation map are in the [root README](../README.md).
This file is for engineers working in `capasolve/`.

## Prerequisites

- Node.js 22 LTS (CI uses 22) and npm
- A Neon project (Postgres + Auth; object storage optional). Use a **dev branch**, never production.

## Setup

```bash
npm ci
cp .env.example .env      # then fill in the server-side values below
npm run db:migrate        # baseline + versioned migrations (against your dev branch!)
npm run dev               # http://localhost:5173
```

### Environment variables

All of these are **server-only**. Do **not** create `VITE_` copies: anything prefixed `VITE_` is
compiled into the public browser bundle, and CI fails if a connection string appears there.

```ini
DATABASE_URL="postgresql://<user>:<password>@<endpoint>-pooler.<region>.aws.neon.tech/neondb?sslmode=require"
DATABASE_URL_UNPOOLED="postgresql://<user>:<password>@<endpoint>.<region>.aws.neon.tech/neondb?sslmode=require"
NEON_AUTH_BASE_URL="https://<endpoint>.neonauth.<region>.aws.neon.tech/neondb/auth"

# Optional
AWS_ENDPOINT_URL_S3=...      # Neon object storage (schedule backups)
AWS_REGION=us-east-2
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
NEON_BUCKET_NAME=assets
MISTRAL_API_KEY=...          # AI assistant
MISTRAL_MODEL=mistral-small-latest
AI_REQUESTS_PER_HOUR=60
SENTRY_DSN=...               # error reporting
ALLOWED_ORIGINS=             # extra CORS origins, comma-separated
```

The full reference with required/optional flags is in
[`docs/OPERATIONS_RUNBOOK.md` §1](../docs/OPERATIONS_RUNBOOK.md).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server with SSR and server functions |
| `npm run build` | Production build (`.vercel/output`, Nitro Vercel preset) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint + Prettier (0 errors required; max 20 warnings) |
| `npm run format` | Prettier write |
| `npm test` | Vitest unit and integration tests |
| `npm run test:e2e` | Playwright (starts the dev server, or uses `E2E_BASE_URL`) |
| `npm run db:migrate` | Baseline schema + pending `migrations/*.sql` |
| `npm run db:migrate:status` | List applied and pending migrations |

> **Windows:** run vitest from PowerShell or a `D:\` path. From Git Bash (`/d/...`) every suite
> fails with `Cannot read properties of undefined (reading 'config')` because of a drive-letter
> case mismatch.

## Project layout

```
capasolve/
├── e2e/                    Playwright specs (public + authenticated)
├── migrations/             Versioned SQL migrations (NNNN_name.sql, each with rollback notes)
├── scripts/
│   ├── migrate-neon.mjs    Idempotent baseline schema (do not add new changes here)
│   └── run-migrations.mjs  Versioned migration runner
└── src/
    ├── server.ts           Server entry: security headers, CORS, /api/auth proxy, /api/health,
    │                       /api/client-errors, /api/v1 dispatch
    ├── api/                REST API (/api/v1) — router.ts + v1/{schedule,orders,machines,capacity}
    ├── lib/
    │   ├── *.server.ts     Server functions & server-only helpers
    │   │   ├── session.server.ts      Session verification + org context (requireOrgContext)
    │   │   ├── account.server.ts      Account bootstrap, invitations, team, profile, API keys
    │   │   ├── sync.server.ts         Cloud save / load of schedules
    │   │   ├── rate-limit.server.ts   Shared Postgres-backed rate limiter
    │   │   └── monitoring.server.ts   Structured error logging + Sentry
    │   ├── api/auth.ts     API-key + session authentication for REST
    │   ├── neon.ts         Server-only SQL client (throws in the browser)
    │   ├── neon-auth.ts    Browser client for Neon Auth via /api/auth
    │   ├── scheduler.ts    Finite-capacity scheduling engine
    │   └── store.ts        Zustand app store
    ├── components/         UI (Radix primitives in components/ui)
    └── routes/             File-based routes (TanStack Router)
```

## Conventions (security-relevant)

1. **No database access from the browser.** Add a `createServerFn` in a `*.server.ts` file, validate input with zod, and call `requireOrgContext(token, roles)` first. Take the org id from the context, never from client input.
2. **Check ownership of any referenced id** (`WHERE id = $1 AND org_id = $2`) before reading or writing it.
3. **Return generic errors to clients.** Use `toClientError(err, "…")`, which also reports the error.
4. **Schema changes go in a new `migrations/NNNN_*.sql` file** with a `-- Rollback:` block. Never edit an applied migration.
5. **Put new code under test.** Add a vitest test for server logic and a Playwright spec for user-visible flows.

More: [`CONTRIBUTING.md`](../CONTRIBUTING.md), [`docs/TESTING.md`](../docs/TESTING.md),
[`SECURITY.md`](../SECURITY.md).

## Troubleshooting

- **Google sign-in fails with a domain error:** add your origin (e.g. `http://localhost:5173`) in Neon Console → Auth → Domains.
- **`/api/auth/*` returns 503:** `NEON_AUTH_BASE_URL` is not set.
- **`/api/v1/*` returns 500 mentioning `scopes` or `rate_limits`:** run `npm run db:migrate`.
- **"Database access is server-only" error in the browser:** some client code imports `sql`. Move that logic into a server function.
