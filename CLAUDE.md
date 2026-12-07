# CapaSolve — Claude Code instructions

Multi-tenant manufacturing scheduling SaaS. The app lives in `capasolve/` (TanStack Start + React 19, Neon Postgres + Neon Auth, deployed on Vercel).

**Start here for ongoing work:** `docs/PRODUCTION_READINESS_NOV_2026.md`. The last section is the handoff and next steps; update it after each batch.

## Commands (run in `capasolve/`)
| Task | Command |
|---|---|
| Dev server | `npm run dev` (http://localhost:5173) |
| Typecheck | `npm run typecheck` |
| Lint (0 errors, ≤20 warnings) | `npm run lint` |
| Unit tests | `npm test` |
| E2E | `npm run test:e2e` |
| Build | `npm run build` |
| Migrations | `npm run db:migrate:status` / `npm run db:migrate` (dev branch only unless told otherwise) |

- **Windows:** run vitest from **PowerShell** with `Set-Location D:\schedulersaas\capasolve`. From Git Bash (`/d/...`) every suite fails with `reading 'config'`.
- Delegate full test, lint and build runs (or a "ship check") to `rajeet-kit:ship-checker`, and broad searches to `rajeet-kit:code-scout`.
- `vite preview` does not work with this build. To smoke-test production, import `.vercel/output/functions/__server.func/index.mjs` and call `.fetch(Request)`.

## Hard rules
1. **No database, storage or AI access from browser code.** `src/lib/neon.ts` throws in the browser. Add a `createServerFn(...).validator(zod)` in a `*.server.ts` file and call `requireOrgContext(token, roles)` first.
2. **Never trust a client `orgId`.** Take it from the context, and check ownership of every referenced id (`AND org_id = …`).
3. **No secrets in `VITE_*` variables.** CI fails if a connection string reaches `.vercel/output/static`.
4. **Return generic errors** via `toClientError(err, "…")`; it also reports the error to monitoring.
5. **Schema changes go in a new `capasolve/migrations/NNNN_*.sql`** with a `-- Rollback:` block. Never edit an applied migration; never add changes to `scripts/migrate-neon.mjs` (frozen baseline).
6. **REST API changes** must update `docs/openapi.yaml` and `src/routes/api-reference.tsx`.
7. **Never run `scripts/deep-functional-tests.mjs` or migrations against production** without explicit approval.
8. Commit on a branch (not `main`), conventional messages (`feat:`, `fix:`, `security:`…), and only when asked.

## Key files
- `src/server.ts`: security headers, CORS, `/api/auth` proxy, `/api/health`, `/api/client-errors`, `/api/v1` dispatch
- `src/lib/session.server.ts`: session verification, `requireOrgContext`, `toClientError`
- `src/lib/account.server.ts`: account bootstrap, invitations, team, profile, API keys
- `src/api/router.ts` + `src/api/v1/*`: REST API (hashed scoped keys, shared rate limit)
- `src/lib/scheduler.ts`: solver; `src/lib/store.ts`: Zustand store

## Docs
`README.md` (overview), `capasolve/README.md` (dev guide), `SECURITY.md`, `docs/DATABASE.md`, `docs/TESTING.md`, `docs/OPERATIONS_RUNBOOK.md`, `docs/openapi.yaml`, `CHANGELOG.md`.
