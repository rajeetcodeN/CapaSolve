# CapaSolve — Operations Runbook

> Owner: Ops · Last updated: 26 Nov 2026 · Related: `docs/PRODUCTION_READINESS_NOV_2026.md`

## 1. Environment variables (Vercel → Project → Settings → Environment Variables)

All variables are **server-only**. Never create `VITE_*` copies of these. Anything prefixed
`VITE_` is compiled into the public JavaScript bundle.

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | ✅ | Pooled Neon connection string (server only) |
| `DATABASE_URL_UNPOOLED` | migrations | Direct connection used by `npm run db:migrate` |
| `NEON_AUTH_BASE_URL` | ✅ | Neon Auth endpoint; `/api/auth/*` is proxied here. Returns 503 if missing. |
| `ALLOWED_ORIGINS` | optional | Comma-separated extra origins allowed for CORS (e.g. `https://app.capasolve.com`). Same-origin is always allowed. `*` is ignored. |
| `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `NEON_BUCKET_NAME` | optional | Neon object storage for schedule backups |
| `MISTRAL_API_KEY`, `MISTRAL_MODEL` | optional | AI assistant |
| `AI_REQUESTS_PER_HOUR` | optional | Per-org AI quota (default 60) |
| `SENTRY_DSN` | recommended | Server + browser error reporting (see §4) |

Public (`VITE_*`) variables that are still allowed:
`VITE_MONITORING_ENDPOINT` (optional override).

## 2. Deploy procedure

1. **Migrate first, on a branch:** create a Neon branch from production, point `DATABASE_URL_UNPOOLED` at it and run `npm run db:migrate`. Then check that the app works against the branch (preview deploy).
2. **Migrate production:** `npm run db:migrate:status` (shows pending), then `npm run db:migrate`. Do this **before** deploying code that depends on the new schema (e.g. `/api/v1` needs migration 0001).
3. **Deploy** by merging to `main` (Vercel builds `capasolve/` with the Nitro Vercel preset).
4. **Verify:** `GET https://<domain>/api/health` must return `{"status":"ok","db":"ok"}`. Then sign in, load a schedule and save it.

### Rollback
- **Code:** Vercel → Deployments → promote the previous deployment.
- **Schema:** each file in `capasolve/migrations/` documents its rollback SQL in a `-- Rollback:` block. Apply it manually, then `DELETE FROM public.schema_migrations WHERE version = '<version>';`.
- Never edit an applied migration. The runner refuses changed checksums. Add a new migration instead.

## 3. Backups & restore (Neon)

- Neon keeps a history window for **point-in-time restore** (length depends on the plan). Confirm it under Project → Settings → Storage and set it to at least 7 days for production.
- **Restore drill (run quarterly and record the result in §6):**
  1. Neon Console → Branches → *Create branch* from `production` at a timestamp (e.g. 1 hour ago).
  2. Point a preview deployment's `DATABASE_URL` at the branch; confirm schedules load.
  3. Record the time taken; delete the branch.
- **Real restore:** Neon Console → *Restore* the production branch to a timestamp (Neon keeps a backup branch of the pre-restore state). Announce downtime first.
- Object storage (`<orgId>/scheduler-state.json`) is a secondary copy only; Postgres `schedule_data` is the source of truth.

## 4. Monitoring & alerting

| Signal | Where | Alert |
|---|---|---|
| Uptime | `GET /api/health` (200 ok / 503 degraded) | External uptime monitor every 1 min; page on 2 consecutive failures |
| Server errors | Structured JSON lines on stderr (`{"level":"error","source":...}`) in Vercel logs | Vercel log drain → alert on `level=error` rate |
| Error tracking | `SENTRY_DSN` set: server errors and browser errors (via `/api/client-errors`) go to Sentry | Sentry alert rules: new issue, spike |
| Rate limiting | `public.rate_limits` table; 429 responses in logs | Investigate sustained 429s for one key |
| Auth | 401/403 spikes on `/api/v1` or the auth proxy | Possible credential-stuffing or a revoked key in use |

Error sources (`source` field): `server-fn`, `api-v1`, `auth-proxy`, `ssr`, `server-entry`, `browser`.

## 5. Incident response

1. **Contain:** for leaked credentials, rotate them immediately (Neon password, S3 keys, Mistral key, Sentry DSN). For a compromised API key, revoke it in Settings → API Keys (takes effect immediately).
2. **Assess:** check Neon query logs, Vercel logs and `public.audit_logs` for the affected window.
3. **Recover:** restore data via §3 if needed.
4. **Notify:** customers or authorities if personal data was affected (GDPR: 72 hours).
5. **Review:** write a post-mortem and add a regression test.

## 6. Restore-drill log

| Date | Restored to | Duration | Result | By |
|---|---|---|---|---|
| _pending first drill_ | | | | |
