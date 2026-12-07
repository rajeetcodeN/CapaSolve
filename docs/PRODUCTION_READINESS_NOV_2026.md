# CapaSolve — Production Readiness Report (November 2026)

> Review date: **26 Nov 2026** · Branch: `main` (base commit `0ebd710`) · App: `capasolve/`
>
> This file tracks the production-readiness review, what has been fixed, what the team must do
> manually, and what is still open. Work is done in batches of 5 fixes, most critical first.

---

## 1. Overall rating

**Before fixes: 3 / 10 — NOT production ready.**
**After batches 1–3 (code): ~6 / 10.** All critical security issues are closed in code. Remaining
blockers are the manual actions in §2 and the quality-gate / documentation batches (§6–§7).

| Area | Score | Notes |
|---|---|---|
| Features / UX | 7/10 | Rich scheduler, Gantt, capacity tools |
| Scheduling engine | 6/10 | Tested, documented in `docs/code_architecture.md` |
| Code health | 4/10 | 2,000+ line route files, heavy `any`, lint not enforced |
| Security / multi-tenancy | 1/10 → **7/10** | Batches 1–2: real auth, no secrets in client, org checks, CORS, headers, RLS (defence in depth) |
| Backend / API | 2/10 → **6/10** | DB-backed API keys, per-tenant storage, validation, shared rate limits |
| Tests | 4/10 | Pass, but few auth / tenant-isolation / E2E tests |
| CI/CD | 5/10 | Typecheck + tests + build; no lint/audit gates |
| Ops (monitoring, backups, migrations) | 2/10 → **5/10** | Versioned migrations, health check, error reporting, runbook; restore drill pending |
| Documentation | 4/10 | Plentiful but several sections are wrong |

### Automated check results (26 Nov 2026)

| Check | Before | After batch 1 | After batches 2–3 |
|---|---|---|---|
| `tsc --noEmit` | ✅ 0 errors | ✅ 0 errors | ✅ 0 errors |
| `vitest run` | ✅ 59/59 | ✅ 67/67 (8 new auth tests) | ✅ 71/71 (API tests rewritten for tenant isolation) |
| `npm run build` | ✅ | ✅ | ✅ |
| Client bundle contains DB credentials | ❌ **YES** (`postgresql://neondb_owner:…`) | ✅ none | ✅ none (also no Mistral/Sentry/S3 secrets, no server SQL) |
| Migrations 0001–0003 on Postgres (PGlite) | — | — | ✅ apply cleanly; RLS behaviour verified |
| Built-handler smoke test | — | — | ✅ headers, CORS, auth-proxy origin block, API auth, 413/400 handling |
| `eslint .` | ❌ 340 errors, 15 warnings | open (batch 4) |
| `npm audit --omit=dev` | ❌ 11 vulns (8 high: `xlsx`, `zod`) | open (batch 4) |

> **Windows note:** run tests from PowerShell or a `D:\` path. Running vitest from Git Bash
> (`/d/...` → `d:/`) loads vitest twice and every suite fails with
> `Cannot read properties of undefined (reading 'config')`. That is not a code bug.

---

## 2. ⚠️ Manual actions required before any production deploy

| # | Action | Owner | Status |
|---|---|---|---|
| M1 | **Rotate the Neon database password.** The old one was shipped in the public JS bundle. | Ops | ☐ |
| M2 | **Delete `VITE_DATABASE_URL` and all `VITE_AWS_*` variables** from Vercel and local `.env`. Only server vars (`DATABASE_URL`, `AWS_*`) are needed now. | Ops | ☐ |
| M3 | Check Neon / Postgres logs for unexpected queries made while the credentials were exposed. | Ops | ☐ |
| M4 | Existing users created by the old fake signup (rows only in `auth.users`) cannot log in with a password any more. They need to use **Forgot password** or sign up again through Neon Auth. Tell affected users. | Product | ☐ |
| M5 | Manually test email/password **sign-up**, **sign-in**, **Google OAuth**, **invite acceptance** and **password reset** against the live Neon Auth project. | QA | ☐ |
| M6 | In the Neon Console, confirm the email-verification setting for Auth. If verification is on, signup now shows "verify your email, then sign in". | Ops | ☐ |
| M7 | Confirm the production domain is listed under **Neon Console → Auth → Domains**. | Ops | ☐ |
| M8 | **Run `npm run db:migrate` BEFORE deploying batches 2–3.** Migrations 0001–0003 are not applied to the live DB yet (verified: `api_keys.scopes` is missing), so `/api/v1` returns 500 until they are. Test on a Neon branch first (`docs/OPERATIONS_RUNBOOK.md` §2). | Ops | ☐ |
| M9 | Set the Vercel env vars `NEON_AUTH_BASE_URL` (now **required**; there is no hardcoded fallback), `SENTRY_DSN` (recommended), and `ALLOWED_ORIGINS` if any other domain must call the APIs. | Ops | ☐ |
| M10 | Point an uptime monitor at `GET /api/health` and alert on `level=error` log lines. | Ops | ☐ |
| M11 | Old `cs_live_…` / `demo-api-key` keys no longer work. ERP integrators must create new `cap_live_…` keys under **Settings → API Keys** (ENTERPRISE plan only). | Product | ☐ |
| M12 | Run the first restore drill (`docs/OPERATIONS_RUNBOOK.md` §3) and log it. | Ops | ☐ |

---

## 3. Batch 1 — DONE (26 Nov 2026)

| # | Issue (severity) | Fix | Files |
|---|---|---|---|
| 1 | **Owner DB connection string shipped to browsers** (critical). Anyone could run any SQL. | `sql` is lazy and server-only (it throws in the browser) and reads only `DATABASE_URL`. Storage credentials are server-only. Every browser-side SQL call was moved into server functions. | `src/lib/neon.ts`, `src/lib/storage.ts`, new `src/lib/account.server.ts`, `src/routes/{login,signup,settings,auth.callback}.tsx`, `src/components/TeamManagement.tsx`, `src/lib/store.ts` |
| 2 | **`verifyOAuthCallbackServerFn` returned any user's session token** (critical): by email, or the newest session in the last 15 minutes. | Deleted. The callback uses the first-party cookie session via `/api/auth`. | `src/lib/auth.server.ts` (removed), `src/routes/auth.callback.tsx` |
| 3 | **"Forgot password" showed the newest reset token on screen** (critical) | Token lookup and display removed. The link is only delivered by email. | `src/lib/auth-service.ts`, `src/routes/forgot-password.tsx` |
| 4 | **Fake authentication** (critical): login ignored the password; `authenticateRequest` accepted a user id or email as the token and fell back to ADMIN of `org-default-factory`. | New `session.server.ts` verifies tokens against `neon_auth.session`, with no fallback identity. Login and signup use Neon Auth `/sign-in/email` and `/sign-up/email`. API keys match by SHA-256 hash only and get DEVELOPER, not ADMIN. | new `src/lib/session.server.ts`, `src/lib/api/auth.ts`, `src/lib/neon-auth.ts`, `src/lib/auth-service.ts` |
| 5 | **No tenant ownership checks** (critical): cloud save/load trusted the client's `orgId`; signup could join an existing org by company name; `scheduleId` was not checked. | The org always comes from the verified session. Signup creates a new org with a random slug, and joining needs an invitation that matches the user's email. Optimizer checks `scheduleId` ownership. Team actions are admin-only and limited to the caller's org. Invitation tokens are longer and generated with `crypto.randomUUID`. | `src/lib/sync.server.ts`, `src/lib/api/schedules.server.ts`, `src/lib/account.server.ts`, `src/lib/neon.ts` |
| + | `neonClient.upsert` generated invalid `ON CONFLICT DO UPDATE` with no conflict target, so schedule saves failed quietly. | Upsert now requires `{ onConflict }`, and callers pass it. | `src/lib/neon-client.ts`, `src/lib/api/schedules.server.ts`, `src/api/schedules/optimize.ts` |
| + | Regression tests | No fallback identity, user id/email rejected as token, role enforcement, bad API keys, users without a workspace. | new `src/lib/__tests__/auth.test.ts` |

**New server functions** (`src/lib/account.server.ts`): `bootstrapAccountServerFn`,
`getInvitationPreviewServerFn`, `acceptInvitationServerFn`, `updateProfileServerFn`,
`listTeamServerFn`, `createInvitationServerFn`, `revokeInvitationServerFn`, `removeMemberServerFn`.
All except the invitation preview require a valid Neon Auth session token.

---

## 4. Batch 2 — DONE (26 Nov 2026)

| # | Issue | Fix | Files |
|---|---|---|---|
| 6 | `/api/auth` proxy copied any `Origin` into CORS with credentials; `/api/v1` trusted all `*.vercel.app` | Origin allow-list: same-origin plus `ALLOWED_ORIGINS`, and localhost only outside production. Cross-site auth requests from other origins get **403**. Credentials only on the auth proxy. Upstream `Access-Control-*` headers are dropped. | `src/server.ts` |
| 7 | Unauthenticated AI endpoints (Mistral cost abuse) | `requestMistralAiAnalysisServerFn` requires a session, has a 30k-char prompt cap and a per-org hourly quota (`AI_REQUESTS_PER_HOUR`, default 60), and returns generic errors. The unused `runServerAICleaning` was removed. | `src/lib/ai-service.ts`, `src/lib/dataCleaner.ts` |
| 8 | In-memory API keys (32-bit hash, dev keys accepted); one order list shared by all tenants | Keys live in `public.api_keys` as SHA-256 hashes, with scopes (`read`/`write`/`solve`), revocation and plan gating (ENTERPRISE). New keys are `cap_live_` + 192 random bits, shown once. **Settings → API Keys** UI for admins. Orders are stored per tenant in Postgres, payloads are validated with zod, and size limits apply. | `src/api/router.ts`, `src/api/v1/*`, `src/lib/api/auth.ts`, `src/lib/account.server.ts`, new `src/components/ApiKeysManager.tsx` |
| 9 | REST handlers without ownership checks; unrouted duplicate handlers; insecure invite tokens | `GET/POST /api/v1/machines` (machine group must belong to the org), `GET /api/v1/capacity` and `POST /api/v1/capacity/overrides` (profile must belong to the org). Deleted unrouted duplicates `src/api/{schedules,org,machines,capacity}`. Invites go only through `createInvitationServerFn` (admin, crypto tokens). | `src/api/v1/machines.ts`, `src/api/v1/capacity.ts` |
| 10 | No security headers; internal errors leaked; hardcoded Neon endpoints | HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP, enforced CSP (`frame-ancestors`/`object-src`/`base-uri`/`form-action`) plus a full CSP in report-only mode. Generic client errors. Endpoints come from env only (auth proxy, storage, Vite dev proxy, CI). 5 MB body cap and JSON validation on `/api/v1`. | `src/server.ts`, `src/lib/storage.ts`, `vite.config.ts`, `.github/workflows/ci.yml` |
| + | **Invitation bug introduced in batch 1:** the `auth.users` trigger auto-creates a personal org, so invited users landed in that org instead of the inviting one | After accepting an invitation, the user's unused personal org is deleted (only if they are its sole member and it has no schedules). Verified on Postgres. | `src/lib/account.server.ts` |

**Known limitation:** a user who already owns a non-empty workspace and accepts an invite to
another org still opens their first workspace. There is no org switcher yet (feature work).

## 5. Batch 3 — DONE (26 Nov 2026)

| # | Item | Result | Status |
|---|---|---|---|
| 11 | Row-level security | `migrations/0003`: RLS enabled on all 16 tenant tables, `PUBLIC` access revoked, `tenant_isolation` policies keyed on `app.org_id`, `search_path` pinned on SECURITY DEFINER functions. Verified: a non-owner role sees 0 rows without an org set and only its own org's rows with one; the owner (the app) is unaffected. **Follow-up:** run the app as a non-owner role and `SET LOCAL app.org_id` per request so RLS also covers app queries. | ✅ (follow-up open) |
| 12 | Versioned migrations | `capasolve/migrations/NNNN_*.sql` + `scripts/run-migrations.mjs` (one transaction per file, `schema_migrations` table, checksum guard, `--status`). `npm run db:migrate` runs the idempotent baseline and then pending migrations. Each file has a rollback block. Duplicate `invitations` CREATE removed. | ✅ |
| 13 | Shared rate limiting | `src/lib/rate-limit.server.ts`: Postgres fixed-window counters (`migrations/0002`) shared by all instances, falling back to in-memory if the table is missing. Used by `/api/v1` (100/min/key, `Retry-After`), AI (per org/hour) and browser error intake. | ✅ |
| 14 | Error tracking & alerting | `src/lib/monitoring.server.ts`: structured JSON error logs plus Sentry via the envelope API when `SENTRY_DSN` is set (no SDK). Wired into server functions, `/api/v1`, the auth proxy, SSR and the entry point. Browser errors are posted to the new `/api/client-errors` (same-origin, rate-limited, 16 KB cap). New `GET /api/health` for uptime checks. | ✅ (alert rules = M10) |
| 15 | Backups / restore | `docs/OPERATIONS_RUNBOOK.md`: env vars, deploy/migrate order, rollback, Neon point-in-time restore, quarterly restore drill, monitoring, incident response. | ✅ docs (drill = M12) |

## 6. Batch 4 — Quality gates

| # | Item | Status |
|---|---|---|
| 16 | Fix the 340 ESLint errors (177 `no-explicit-any`, 138 Prettier) and add `npm run lint` to CI. | ☐ |
| 17 | `npm audit`: replace `xlsx` 0.18.5 (prototype pollution, ReDoS, no npm fix) with the SheetJS CDN build or `exceljs`; upgrade `zod`. Add an audit step to CI. | ☐ |
| 18 | Tests for tenant isolation, server functions and invitations; E2E (Playwright) for login, signup and schedule save. | ☐ |
| 19 | Bundle size: lazy-load `xlsx` (866 kB) and `recharts`; split the 2,000+ line routes (`monthly`, `sandbox`, `capacity`, `status`, `dashboard`). | ☐ |
| 20 | ~~Remove CI's hardcoded Neon hostnames and `VITE_DATABASE_URL`~~ (done in batch 2); add a preview-deploy smoke test against `/api/health`. | ◐ |

## 7. Batch 5 — Documentation

**Wrong today (must fix):**
- Both READMEs tell deployers to set `VITE_DATABASE_URL` with the owner password. **This caused the leak.**
- Both READMEs claim RLS tenant isolation. There are no policies.
- README API table doesn't match the code: `/api/v1/schedules/solve` (the code has `/schedule/solve`); `/api/v1/machines` and `/api/v1/webhooks/erp` don't exist; the documented `Bearer cap_live_…` header differs from the router's `X-API-Key` with `cs_…` keys.
- READMEs reference the deleted `verifyOAuthCallbackServerFn` / `auth.server.ts`.
- README / `api-reference` page show old key formats (`cs_live_…`) and endpoints. The real set is now: `POST /api/v1/schedule/solve`, `GET|POST /api/v1/orders`, `DELETE /api/v1/orders/:id`, `GET|POST /api/v1/machines`, `GET /api/v1/capacity`, `POST /api/v1/capacity/overrides`, with header `X-API-Key: cap_live_…`.
- `capasolve/README.md` claims 100% lint pass; it has 340 errors.
- `capasolve/README.md` links use `file:///d:/...` local paths.
- There are two overlapping READMEs (root and `capasolve/`) that have already drifted. Merge them into one.

**Missing (must add):**

| # | Document | Status |
|---|---|---|
| 21 | `SECURITY.md`: threat model, auth flow, client/server trust boundary, vulnerability reporting | ☐ |
| 22 | Environment variable reference: every var marked server-only or public, required or optional | ◐ in runbook §1; READMEs still wrong |
| 23 | OpenAPI spec for `/api/v1` plus how API keys are issued and rotated | ☐ |
| 24 | Database schema reference and migration/rollback guide | ☐ |
| 25 | Deployment and operations runbook: deploy, rollback, backups, incident response, monitoring | ✅ `docs/OPERATIONS_RUNBOOK.md` |
| 26 | `CHANGELOG.md`, `CONTRIBUTING.md`, testing guide (including the Windows vitest note) | ☐ |
| 27 | Privacy / GDPR data handling: retention, deletion, sub-processors (Neon, Vercel, Mistral) | ☐ |

---

## 8. Production go-live checklist

- [ ] All manual actions M1–M7 done
- [ ] Batches 1–3 merged (critical security issues closed in code ✅; not yet committed)
- [ ] Migrations 0001–0003 applied to production (M8)
- [x] RLS enabled as defence in depth (item 11); app-role RLS is a follow-up
- [ ] CI runs typecheck + lint + tests + audit + build, all green
- [ ] Error tracking and alerting live (code ✅; `SENTRY_DSN` + alerts = M9/M10)
- [ ] Backups verified with a restore test
- [ ] Docs corrected (no `VITE_DATABASE_URL`, accurate API reference)
- [ ] Manual QA of auth, invitation, schedule save/load and optimizer flows on a preview deploy

---

## 9. Change log of this effort

| Date | Batch | Result |
|---|---|---|
| 26 Nov 2026 | Review | Rated 3/10; 7 critical and ~10 high issues found |
| 26 Nov 2026 | Batch 1 (items 1–5) | Done. tsc clean, 67/67 tests, build OK, no secrets in client bundle. Not yet committed. |
| 26 Nov 2026 | Batches 2–3 (items 6–15) | Done. tsc clean, 71/71 tests, build OK, migrations verified on Postgres (PGlite), built-handler smoke test passed. Found that the live DB needs migrations before deploy (M8). Fixed the batch-1 invitation/personal-org bug. Not yet committed. |

---

## 10. HANDOFF — end of session 26 Nov 2026 (batches 4 and 5 done, NOT committed)

**Verified at handoff:**
- `tsc` exit 0
- ESLint: 0 errors, 15 warnings (`exhaustive-deps` / `only-export-components`; limit 20)
- vitest 71/71
- `npm audit --omit=dev`: 0 vulnerabilities
- build OK, 0 deprecation warnings; bundle secret guard clean
- Playwright: 13 public specs passed before the final `inputValidator` → `validator` rename. Re-run `npm run test:e2e` to confirm after the rename.

**Batch 4 (items 16–20):**
- ✅ 16 Lint: 340 → 0 errors (Prettier, `getErrorMessage` helper, real types; no rule disables). `npm run lint` uses `--max-warnings 20`.
- ✅ 17 Audit: `zod` 4.6.7, `xlsx` 0.20.3 from the SheetJS CDN, `npm audit fix`. Legacy `neon-client.ts` and `realtime-service.ts` deleted.
- ✅ 18 Tests: Playwright (`e2e/public.spec.ts`, `e2e/authenticated.spec.ts`, `playwright.config.ts`). It found and fixed a bug: anonymous users could open protected routes directly (client redirect added in `__root.tsx`).
- ⚠️ 19 Bundle: **open.** The client is one 1.9 MB chunk; TanStack route auto-splitting is not taking effect, and `manualChunks` crashed Rollup (likely a circular import between `store.ts` and `auth-service.ts`). Next: debug the splitter → break the cycle → `*.lazy.tsx` routes → re-add vendor chunks. Estimated 1–3 hours.
- ✅ 20 CI: `ci.yml` (lint, typecheck, audit, test, build, bundle secret guard), `e2e-preview.yml` (Playwright on each Vercel deployment; secrets `E2E_EMAIL`, `E2E_PASSWORD`, `VERCEL_AUTOMATION_BYPASS_SECRET`), `.github/dependabot.yml`.

**Batch 5 (items 21–27):** ✅ Root README rewritten; `capasolve/README.md` is now the developer guide; `SECURITY.md`; `docs/openapi.yaml` (validated); `docs/DATABASE.md`; `docs/TESTING.md`; `docs/DATA_PROTECTION.md`; `CONTRIBUTING.md`; `CHANGELOG.md`. The in-app `/security` and `/api-reference` pages were corrected (they previously overclaimed RLS/JWT and showed old key formats).

**New manual actions:**
- M13: `capasolve/.env.example` probably still contains `VITE_DATABASE_URL` / `VITE_AWS_*`. Claude was blocked from reading it, so remove those lines by hand.
- M14: confirm the mailbox `security@digitalbiz.tech` exists. It is used in `SECURITY.md` and on the `/security` page.
- M15: decide whether to keep the "Incident history" section in `SECURITY.md` if the repository is public.
- M16: create a staging test account and add the GitHub secrets so the signed-in E2E specs run.

**Next session, in order:**
1. `cd capasolve && npm run test:e2e`, to confirm after the validator rename.
2. Commit everything on a branch (e.g. `security/production-hardening`) and open a PR. All batches 1–5 are uncommitted on `main`.
3. Complete manual actions M1–M16, migrations first (M8).
4. Item 19 (bundle splitting), then the path-to-9 items: app-role RLS, enforced CSP, staging, load test, penetration test, org switcher, GDPR self-service.

**Estimated rating now:** about 7.5/10 in code. It becomes about 8.5 once the manual actions are done and the code is deployed and verified.

## 11. Cleanup plan (1 Dec 2026): batches A–D

| Batch | Scope | Status |
|---|---|---|
| A | Trust and security leftovers | ✅ Done, not committed |
| B | Bundle splitting (item 19) | ◐ Done in part, not committed |
| C | AI-sounding copy and UI (`antislop-copywriting`, `antislop-ui`) | ✅ Done, not committed |
| D | Comment slop (`antislop-code`), split files over 1,800 lines | ☐ |

**Batch A results:**
- Removed the hidden "Dev Team Login" from `AppLayout.tsx`. It accepted the hardcoded passcodes `capasolve-dev` / `dev2026`, which were shipped in the public bundle. Users with a `@digitalbiz.tech` email or `?dev=true` in the URL could switch roles freely.
- The role and plan switchers now exist only in `import.meta.env.DEV` builds. Production shows the real role and plan read-only.
- Kiosk: removed the hardcoded PIN `1234`/`0000` and the on-screen "Demo PIN" hint. The supervisor now picks a 4-digit PIN when locking; it is kept only in the tab's memory.
- `AuthGuard`: removed a dead email-verification screen. It could never show, and its "Resend" button only logged the user's email. Neon Auth already blocks unverified sign-in. "No access" links now go to `/dashboard`.
- No `any` in hand-written code; the only `any`s are in generated `routeTree.gen.ts`.
- Checks: tsc ✅, lint 0 errors / 15 warnings ✅, vitest 71/71 ✅, build ✅, no secrets or dev strings in the bundle ✅, Playwright 13 passed / 2 skipped (signed-in specs need `E2E_EMAIL`) ✅.

**Batch B results:**
- The "1.9 MB single chunk" problem was already gone: TanStack route splitting works, and every page has its own chunk. `xlsx` (488 kB) and recharts (384 kB) load only on the pages that use them.
- `AppLayout` is now `React.lazy` in `__root.tsx`, so marketing visitors skip the app shell. `CommandPalette` and `OnboardingTour` load lazily inside it.
- Main entry chunk: 720 kB → 643 kB raw, **230 → 209 kB gzip**.
- Checks: tsc ✅, lint 0 errors ✅, vitest 71/71 ✅, Playwright 13 passed / 2 skipped ✅. Production handler smoke test: `/`, `/about`, `/login` and `/dashboard` return 200 with HTML. `/api/health` returns 503 locally only because there is no DB env.
- **Left for later (item 19b):** `lib/store.ts` sits in the entry chunk because the root route, `MarketingLayout`, `ThemeProvider` and `translations` use it for theme, language and user. It pulls in the scheduler, papaparse and the 23 kB demo CSV, which is parsed at load. Fix: move theme, language and session into a small `ui-store.ts`, and lazy-init the demo data. Expected entry size is about 150 kB gzip. It needs a persisted-state migration, otherwise users lose their saved theme and language once.

**Batch C results:**
- Landing page (`index.tsx`): removed the invented metrics banner ("Average OEE improvement +X%", "ROI payback < 3 months") and the ROI calculator's "projected OEE" output. Both came from made-up formulas but were shown as customer results. The calculator disclaimer now states its real assumptions instead of "average customer metrics". The hero, features and CTA were rewritten in plain words ("REVOLUTIONIZE FACTORY PLANNING" → "Scheduling for job shops"). Glow blobs, gradient text and ping/pulse effects were removed.
- About page: removed the RLS/JWT overclaim (now links to `/security`), fixed the literal `**Digital Biz Tech**` asterisks, and removed buzzwords.
- Pricing FAQ (EN and DE): the answer said users can switch roles in the sidebar, which has been false since Batch A. It now says to invite teammates with roles.
- 36 toasts lost their "!…successfully!" wording ("Successfully saved schedule to Neon Database!" → "Schedule saved.").
- Em dashes removed from on-screen prose; page titles now use "X | CapaSolve". The "—" used as an empty table cell stays.
- 9 decorative blur "glow" divs removed from marketing and auth pages. The live-status ping dots inside the app were kept.
- Checks: tsc ✅, lint 0 errors ✅, vitest 71/71 ✅, build ✅, Playwright 13 passed / 2 skipped ✅. **Not done:** a visual check in a browser.
- **Decisions for the owner:** (1) Is the "30-day free trial" real? No billing or trial limit exists in code. (2) The pricing FAQ says admins "configure billing", and there is no billing yet.

## 12. Beta readiness audit (2 Dec 2026)

| # | Gap | Evidence | Severity |
|---|---|---|---|
| B1 | Cloud save omits machines, machine groups, setup matrix and materials. These are localStorage-only, so a second device or a cleared browser reverts to seed data. | `store.ts:1343` payload | **Blocker** |
| B2 | No auto-load from the cloud on login. The user must click Load. | `loadFromCloud` callers: dashboard, settings, CommandPalette only | **Blocker** |
| B3 | Last-write-wins on one JSON blob with no version check. Two planners overwrite each other. | `sync.server.ts:14-57` | **Blocker** for teams |
| B4 | Contact form is fake (`setTimeout` + "Message sent"). Messages are dropped. | `contact.tsx:37` | **Blocker** |
| B5 | Load replaces local data with no confirmation. | `store.ts:1409` | Should-fix |
| B6 | No change-role endpoint; the only way is remove + re-invite. | `account.server.ts` | Should-fix |
| B7 | Invites send no email; the admin copies the link. | `account.server.ts:232` | OK for beta if the UI says so |
| B8 | No account/org deletion or data export (GDPR Art. 15/17). | none | Should-fix (manual process via email acceptable for a closed beta) |
| B9 | GUEST can trigger Mistral AI calls (rate-limited 60/h per org). | `ai-service.ts:58` | Should-fix (one line) |
| B10 | Order and work-order IDs from `Math.random()` with no uniqueness check. | `CreateOrderModal.tsx:28`, `CreateWorkOrderModal.tsx:60` | Should-fix |
| B11 | Notification center shows only a hardcoded "Welcome". | `store.ts:388` | Hide for beta |
| B12 | AI analysis falls back silently to a heuristic when Mistral fails or is unconfigured. | `ai-service.ts:194` | Label it |
| B13 | No billing; the "30-day free trial" is not enforced; "upgrade to Pro" messages have no upgrade path. | `billing-service.ts` unused | Owner decision |
| B14 | Multi-org users always get their oldest org (`LIMIT 1`); no switcher. | `session.server.ts:123` | OK for beta |
| B15 | Session expiry is only detected on the next server call; there is no refresh. | `neon-auth.ts:50` | OK for beta |

Verified OK: sign-up, sign-in, Google OAuth, forgot/reset/change password, profile, org bootstrap, invite accept, remove member, server-side role checks on save/optimize/invites/API keys, all `<Link>` targets exist. The plan comes from the DB (`setOrganization`), and the plan switcher is dev-only (Batch A).

## 13. Full file review and fix batches E–K (2 Dec 2026)

The full file-by-file review is in `docs/review/00-SUMMARY.md` (5 part reports). Decision: all users are on the free trial for now.

| Batch | Scope | Status |
|---|---|---|
| E | Security S1–S6 | ✅ Done, not committed |
| F | Data safety D1–D5 | ✅ Done, not committed (needs migration 0004) |
| G | Fake features F1–F6, static badges, invented numbers | ✅ Done, not committed |
| H | Free-trial and legal copy | ✅ Done, not committed (legal review still needed) |
| I | Correctness | ✅ Done, not committed |
| J | Ops, CI, tests | ☐ |
| K | Cleanup, performance, file splits | ☐ |

**Batch E results:**
- S1: the monthly print report escapes every value (`escapeHtml` in `lib/utils.ts`). It was the only raw-HTML sink in `src`.
- S2: sign-out wipes the local workspace and keeps theme and language (`resetLocalWorkspace` in `auth-service.ts`). A sign-in by a different user or org on the same browser also wipes it (`capasolve_workspace_owner`). Sign-out asks for confirmation, because unsaved local changes are lost.
- S3: every CSV export neutralises formulas (`toCsv` helper; Papa `escapeFormulae`). XLSX writes string cells, which are safe.
- S5: the solver skips steps with a non-finite, negative or over-30-day duration, and caps a solve at 250k hourly slots. CSV numbers are parsed with `toSafeNumber`. Bug fixed: the solver dropped its own `warnings` array, and only the overload warnings were returned.
- S6: the service worker was rewritten. It caches `/assets/*` only, uses network-first for pages (cached `/` only when offline), never touches `/api` or server functions, and bumps the cache to v2 so the old cache is deleted.
- S4 (token in localStorage and report-only CSP) is unchanged. S1 closed the known XSS. Enforcing CSP is still on the path-to-9 list.
- Checks: tsc ✅, lint 0 errors ✅, vitest 74/74 (new `safety.test.ts`) ✅, build ✅, bundle secret scan 0 ✅, Playwright 13 passed / 2 skipped ✅.

**Batch F results:**
- D1: cloud save now includes machines, machine groups, setup-matrix rules and materials. Theme and language are no longer saved (they are per-browser preferences). Plans saved before this change keep the browser's machines when loaded.
- D2: after sign-in (`syncUserSession`) the app loads the saved plan automatically, but only when this browser has no unsaved changes. Otherwise it shows a "newer saved plan is available" toast with a Load button. Unsaved changes are detected with a fingerprint of the plan taken at the last load or save (`cloudSyncedHash`).
- D3: optimistic version check. Load and save return a version (the `schedule_data.updated_at` value in microseconds). Save sends the version it last saw, and the `UPDATE ... WHERE` rejects a stale save atomically. On a conflict the user chooses whether to overwrite. `schedules.updated_at` is now bumped. Load and save both use the oldest schedule per org. Migration `0004_schedules_one_per_org.sql` adds the unique index. **Run it on dev, then prod, before deploying.** The REST `/orders` endpoint still writes without a version check (it uses the default `force`), but its writes bump the version, so web users get a conflict prompt instead of silently overwriting.
- D4: confirmations on orders Reset, Clear All and Delete; dashboard Simulate Progress and Reset statuses; Data Cleaning import and reset; and preset load when orders exist. Load from Cloud asks only when there are unsaved changes. Release All no longer overwrites IN_PROGRESS and COMPLETED steps, so it needs no prompt.
- D5: creating a work order with an existing ID is rejected in the modal and in the store, which used to merge it into the old order and add duplicate steps. The suggested ID is the next free `WO-` number instead of a random one.
- Also: the save payload limit went from 8 MB to 4 MB, because Vercel rejects bodies over about 4.5 MB (J item).
- Tests: new `cloud-sync.test.ts` (6 tests). Checks: tsc ✅, lint 0 errors / 15 warnings ✅, vitest 80/80 ✅, build ✅, secret scan 0 ✅. Migration 0004 not run yet.

## 14. Plan to reach 9/10 closed beta and 8/10 public free trial (3 Dec 2026)

Score now: closed beta 6/10, public trial 4/10.

### Milestone 1: closed beta 9/10 (batches G, H, I, J1 and the owner's manual steps)
| Batch | Items | Done when |
|---|---|---|
| G: nothing fake | Hide Shifts and Sandbox in prod (in progress). Contact and feedback open the email app. Add Workstation really adds. Status Import CSV loads or is removed. Remove static badges (node health, DB connected, RLS active, AI connected, kiosk SYNCED). Remove invented numbers (scrap Pareto padding, EUR 85/h, OTD 100%, "3 conflicts", status invented fields). Label heuristics honestly (Data Cleaning "AI", AI fallback). Fix kiosk PIN lock and "material in bin". Settings profile save reports failure. | Every number and status on screen comes from real data or is labelled as an estimate |
| H: trial and legal | Pricing says "free during beta" with no billing text. Badge "Beta (free)". API keys for trial users (decision). Signup Terms/Privacy checkbox. Privacy policy with GDPR Art. 13 content (controller, legal basis, retention, sub-processors, rights). Terms with trial terms. Admin "Delete workspace" and "Export my data" (backs the deletion promise). Security page role names. Docs without Stripe. "Try the demo" fixed. | Legal pages complete as drafts; the lawyer review is tracked separately |
| I: correctness | Capacity default 100 vs 200. Debounce solver input. Drawer date. Server solver uses the setup matrix. Solver no longer mutates its input. One date format. Maintenance scoped to one machine. Invite token survives email verification. No hardcoded 2026 dates. REST machines/capacity fixed or removed. Status date reset. | Tests for each fix |
| J1: minimum ops | Sentry for server functions. Env validation at startup. Node pin. Built-server smoke test in CI. Error page instead of HTML for server-fn errors. | CI green, Sentry receives a test error |
| Owner (manual) | Run migration 0004 (dev, then prod). Rotate the Neon password. Remove `VITE_*` secrets in Vercel. Confirm Neon point-in-time restore. Turn on email verification. | M1–M16 checked off |

### Milestone 2: public free trial 8/10 (adds batch L and J2)
| Batch | Items |
|---|---|
| L: public hardening | Enforce CSP (no report-only), move the token out of localStorage or shorten its life (S4). Make RLS effective: the app connects as a non-owner role. Enforce or drop the 30-day trial. Abuse limits on signup, invites and AI. Server-side limits on plan size (orders, steps). |
| J2: CI and tests | E2E on every PR with a seeded test account (no silent skips). Migration check in CI. Integration tests for sync, account and RLS on a Neon branch. Uptime monitor and alerting. Incident steps in the runbook. |
| Legal (external) | Lawyer review of privacy and terms. DPA template and sub-processor list. |
| K (partial) | Remove dead code. Virtualise long lists and the Gantt for big plans. Accessibility basics (labels, keyboard on main flows). |

Order: G → H → I → J1 → owner steps → closed beta → L → J2 → legal review → public trial. About 6 batches of code work.

**Batch G results (3 Dec 2026):**
- F4/F6: Shifts and What-If Sandbox redirect to the dashboard in production and are hidden from the nav (still available in `npm run dev`). Links to them were removed from the docs page, the status page and the help popover. The "LIVE", "VISUAL" and "AI" nav badges were removed.
- F1/F2: the contact form and the Settings feedback form open the visitor's email app (to info@digitalbiz.tech) with the message filled in, instead of showing "sent". **Owner check:** the phone number, the Dublin OH address and "Response within 12 hours" on `/contact` must be real.
- F3: Add Workstation adds the machine (`addMachine` in the store, duplicate IDs rejected).
- F5: Status "Import CSV" loads the file through the same loader as the Orders page, after a confirmation.
- Static badges removed: "Database Connected", "RLS Active / SECURE", "99.98% node health", "AI Engine Connected", kiosk "ONLINE • SYNCED".
- Invented numbers removed:
  - Analytics changeover frequency is now counted from real back-to-back material changes in the schedule, and the €85/h cost column is gone. The scrap Pareto shows only logged scrap.
  - Dashboard on-time delivery counts only orders with a due date and scheduled steps. It shows "–" when there is no data and no longer adds 5 days to the SOP. The bottleneck card no longer pads its count to 3.
  - The status page no longer invents material, quantity, priority, SOP date or times.
- Honest labels: Data Cleaning commands are labelled rule-based (no fake 1 s "thinking" delay, no "[AI …]" log prefixes). The AI fallback says "Rule-based summary (AI unavailable)" and uses real figures.
- Materials missing from inventory show as untracked (no badge) instead of "Material in bin" with an invented stock level.
- Settings profile save shows an error when the server save fails and updates the name only on success.
- Kept: the monthly delay reasons, which are derived from the real schedule (predecessor, working hours, machine occupancy).
- Checks: tsc ✅, lint 0 errors / 15 warnings (same as before) ✅, vitest 82/82 ✅, build ✅, secret scan 0 ✅, Playwright 13 passed / 2 skipped ✅.

**Batch H results (3 Dec 2026):**
- Decision applied: during the beta every workspace gets the full product. FREE limits in `plan-limits.ts` are now 2,000 orders and 100 machines per solve, with API keys and Excel export allowed. The "upgrade to Pro/Enterprise" messages were removed.
- Pricing page rewritten: "Free during the beta", no billing text, one card, three FAQs. The header badge says "Beta (free)". The "30-day trial" text was removed from the home and signup pages. "Try the demo" (which went to login) became "Read the guide" and links to `/documentation`.
- Signup requires a Terms/Privacy checkbox, for both email signup and Google.
- `/privacy` was rewritten with GDPR Art. 13 content: controller, purposes and legal bases, sub-processors with locations, transfers, retention, browser storage, rights and complaint. `/terms` was rewritten for the free beta (no charge, 30 days' notice before the beta ends, data ownership, schedules are suggestions, liability, ending use). Both carry a "being reviewed by a lawyer" notice.
- New admin self-service in **Settings → Workspace data**: export the workspace as JSON, and delete the workspace after typing its name (`exportWorkspaceServerFn` and `deleteWorkspaceServerFn` in `account.server.ts`). Deletion cascades from `organizations` and removes the object-storage backup.
- `/security`: real role names; the session is "kept in the browser", not cookies; CSP is described as report-only.
- Docs: Stripe and billing removed from `DATA_PROTECTION.md`, `OPERATIONS_RUNBOOK.md` and `DATABASE.md`. The data-subject request table points to the new self-service. `openapi.yaml` and `README.md` no longer say Enterprise-only.
- **Owner to confirm before launch:**
  - Company address and phone on `/contact`, `/privacy` and `/terms`.
  - The Neon project region; `/privacy` says United States.
  - That Sentry and Google sign-in are actually enabled.
  - The 30-day notice promise in the terms.
  - The governing law, which is left open in the terms.
  - Lawyer review of `/privacy` and `/terms`.
- Not done: server-function tests for export and delete (moved to Batch J); self-service deletion of the sign-in account (by email for now).
- Checks: tsc ✅, lint 0 errors / 15 warnings (no new) ✅, vitest 83/83 (API gate test updated: free keys work during the beta, and the gate is still tested by switching it off) ✅, build ✅, secret scan 0 ✅, Playwright 13 passed / 2 skipped ✅.

**Batch I results (3 Dec 2026):**
- Capacity page: days without an override use the global capacities (100% setter, 200% operator), the same as the solver. It used 100/100, which doubled operator load and raised false overload alarms. The capacity inputs commit only valid numbers, 0.6 s after typing stops, so the solver no longer reruns on each keystroke and an empty field is never 0%. Unchecking "holiday" restores the global values.
- Capacity drawer: changing the machine or the hour keeps the step on its own date. It used to move to the day selected in the calendar.
- Solver: it works on copies and returns `result.processes`. Writing back into the input made setup times drift on every rerun, including for manual overrides. The store now builds process dates from the slots in both `runScheduler` and `updateSlotSchedule` (`applySlotTimes`). A solver run at module load whose result was never used was removed.
- Server solve (`runOptimizeScheduleServer`) and REST `/schedule/solve` now apply setup-matrix rules (`setupMatrixRules`), documented in `openapi.yaml` and `/api-reference`.
- Dates: the cleaner and the scheduler both read numeric dates day-first and use month-first only when the second number is above 12 (`dayMonthOrder` in `dateUtils.ts`). A missing or unreadable SOP date falls back to today instead of 2026-06-01.
- Maintenance: planned maintenance is stored per machine (`machineDowntimes`: store, cloud payload, worker, server solve). The solver keeps those days free on that machine only; before, the whole plant was marked as a holiday. The machines page shows real planned maintenance per machine (with remove) instead of a hard-coded "Operational / All Lines Operational".
- Invitations: when email verification is required, signup keeps the invite, company name and full name (`savePendingSignup`). `syncUserSession` accepts the invite before bootstrap on the first sign-in from any entry point, so the invited user joins the inviting workspace instead of getting a new one.
- Hard-coded 2026 dates: the capacity, monthly, status, Gantt and analytics pages default to the plan's first scheduled day or today. The monthly year list follows the current year, and the footer year is dynamic. Shifts and Sandbox, which are hidden, still have demo dates.
- Status page: editing an order no longer jumps the view back to the first date, and "This week" means the real current week.
- **REST API (breaking, documented in CHANGELOG):**
  - `/machines` and `/capacity` read and write the saved plan through `api/v1/tenant-schedule.ts`; before, they used tables the app never reads.
  - `POST /machines` takes `{id, machineGroupId, name?}`.
  - `POST /capacity/overrides` takes `{date, setterCapacityPct?, operatorCapacityPct?, isHoliday?}`.
  - Orders, machines and capacity writes use the version check and return 409 on a conflict.
- Tests: solver does not change its input, maintenance blocks only its machine, day-first dates, REST machines and capacity. Scheduler tests read `result.processes`. Total 88.
- Not done: the multi-org "oldest org" choice (B14, OK for beta). The `machine_groups`, `machines`, `capacity_profiles` and `daily_capacity_overrides` tables are now unused (cleanup in K).
- Checks: tsc ✅, lint 0 errors / 15 warnings (no new) ✅, vitest 88/88 ✅, build ✅ (first run failed: the solver worker bundle cannot resolve the `@/` alias, so `dateUtils.ts` now imports `./types`), secret scan 0 hits in 113 static files ✅, Playwright 13 passed / 2 skipped ✅.

**Independent review of E–I (agy, Gemini 4 Hydrogen High, 3 Dec 2026):** 10 findings. 8 were confirmed and fixed, 1 was rejected and 1 noted:
1. Fixed. A sign-out in another tab could leave the old user's data with no owner marker, so the next user on that tab inherited it. The owner is now stored inside the persisted workspace (`workspaceOwner`); the old localStorage key is migrated.
2. Fixed. Two concurrent first saves raised a unique-index error (500). The insert uses `ON CONFLICT DO NOTHING` and then re-reads the row. A forced save that loses the first-insert race now overwrites.
3. Rejected. Version collisions from equal timestamps are not possible: updates to one row are serialized by the row lock, and the version has microsecond precision.
4. Noted, pre-existing and low. An unrevoked older invite can reset a member's role; multi-org users get the oldest org (B14).
5. Fixed. If the invite failed after email verification, the user got a new workspace named after the inviting company. The invited company's name is no longer used for a new workspace, and the user sees an error toast asking for a new invite.
6. Fixed. Re-solving a loaded plan made it look edited, which blocked the next auto-load. The fingerprint now ignores solver-set dates, status and machine (except manual overrides), and Save records the same fingerprint.
7. Fixed. `runOptimizeScheduleServer` with a `scheduleId` overwrote the plan without a version check and dropped fields. It no longer writes the plan; it only logs the run.
8. Fixed. A database error looked like an empty plan: REST GETs returned 200 with zero orders, and cloud load fell back to the old object-storage backup. Both now return an error.
9. Fixed. REST `DELETE /orders/{id}` matches the internal id or the order number and removes that order's steps.
10. Fixed. PRO limits were below the beta FREE limits; PRO now has at least the FREE limits. Cumulative order and machine caps on REST writes are not enforced yet (Batch L).
- Checks after the fixes: tsc ✅, lint 0 errors / 15 warnings ✅, vitest 90/90 ✅, build ✅, secret scan 0 ✅.

**Google sign-in fix (6 Dec 2026):**
- **Symptom:** `/auth/callback` failed with "Unable to verify an active user session".
- **Cause:** after Google, Neon Auth returns to the callback with a one-time `neon_auth_session_verifier`. That verifier has to be spent on `get-session`, together with the `session_challenge` cookie set at sign-in, to create the session cookie. The custom client never did this; only the official `@neon/auth` SDK does it automatically.
- **Fix:**
  - `neonAuth.completeOAuthSignIn(verifier)` calls `/api/auth/get-session?neon_auth_session_verifier=…` through the proxy, once per verifier (dev StrictMode runs effects twice).
  - The callback page spends the verifier, removes it from the URL, then syncs the session.
  - The proxy now also strips `Partitioned` from upstream cookies, along with `Domain`.
- **Status:** not yet tested end to end against Google; needs a manual sign-in test locally and on the deployed domain.
