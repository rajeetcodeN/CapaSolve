# Review 01: src/lib, server entry, src/api, migrations

Scope: `src/lib/**` (no `__tests__`), `src/server.ts`, `src/router.tsx`, `src/start.ts`, `src/api/**`, `migrations/*.sql`, `scripts/run-migrations.mjs`. Read-only review, no source edited. Date of review: 2026-12-02.

Known items not repeated (confirmed still true): store cloud save omits machines/setup matrix/materials (`store.ts:1325-1347`), no auto-load on login, last-write-wins blob save, no role-change endpoint, Math.random ids (`store.ts:906`), Guest can call AI (`ai-service.ts:58`, `requireOrgContext(token)` with all roles).

Severity key: blocker (do not ship), high, medium, low. No blockers found. Dead-code claims were checked by grep over `src/` and `scripts/`.

## Summary table

| File | Lines | B | H | M | L | Verdict |
|---|---|---|---|---|---|---|
| src/lib/session.server.ts | 177 | 0 | 0 | 2 | 2 | OK, fix identity mapping |
| src/lib/account.server.ts | 376 | 0 | 0 | 3 | 4 | Needs fixes |
| src/lib/neon.ts | 309 | 0 | 0 | 2 | 4 | Needs fixes |
| src/lib/api/auth.ts | 139 | 0 | 0 | 0 | 4 | OK |
| src/lib/api/schedules.server.ts | 153 | 0 | 2 | 3 | 2 | Fix before ship |
| src/lib/api/example.functions.ts | 21 | 0 | 0 | 0 | 1 | Delete |
| src/lib/config.server.ts | 17 | 0 | 0 | 0 | 1 | Delete with its only caller |
| src/lib/sync.server.ts | 85 | 0 | 0 | 3 | 2 | Needs fixes |
| src/lib/db-service.ts | 300 | 0 | 0 | 2 | 3 | Mostly dead, prune |
| src/lib/rate-limit.server.ts | 72 | 0 | 0 | 1 | 2 | OK with caveats |
| src/lib/monitoring.server.ts | 80 | 0 | 0 | 2 | 1 | Needs fixes |
| src/lib/storage.ts | 87 | 0 | 0 | 0 | 3 | OK |
| src/lib/plan-limits.ts | 68 | 0 | 1 | 0 | 1 | Enforcement missing |
| src/lib/billing-service.ts | 108 | 0 | 0 | 2 | 1 | Dead, remove or finish |
| src/lib/webhook-dispatcher.ts | 122 | 0 | 0 | 2 | 2 | Dead, unsafe if wired |
| src/lib/neon-auth.ts | 192 | 0 | 1 | 0 | 2 | Fix token storage |
| src/lib/auth-service.ts | 159 | 0 | 0 | 1 | 2 | OK |
| src/lib/auth-guard.ts | 48 | 0 | 0 | 0 | 2 | OK |
| src/lib/permissions.ts | 93 | 0 | 0 | 2 | 3 | Needs fixes |
| src/lib/ai-service.ts | 349 | 0 | 1 | 3 | 2 | Fix before ship |
| src/lib/error-tracking.ts | 208 | 0 | 0 | 1 | 3 | OK |
| src/lib/error-capture.ts | 27 | 0 | 0 | 1 | 0 | Likely dead on Node |
| src/lib/error-page.ts | 30 | 0 | 0 | 0 | 0 | OK |
| src/lib/utils.ts | 19 | 0 | 0 | 0 | 0 | OK |
| src/lib/scheduler.ts | 1378 | 0 | 1 | 4 | 3 | Fix before ship |
| src/lib/solver.worker.ts | 65 | 0 | 0 | 0 | 2 | OK |
| src/lib/store.ts | 1517 | 0 | 2 | 4 | 3 | Fix before ship |
| src/lib/csvParser.ts | 210 | 0 | 1 | 2 | 1 | Fix |
| src/lib/dataCleaner.ts | 902 | 0 | 0 | 4 | 2 | Needs fixes |
| src/lib/dateUtils.ts | 115 | 0 | 0 | 1 | 2 | Minor |
| src/lib/executionStats.ts | 55 | 0 | 0 | 0 | 1 | OK |
| src/lib/translations.ts | 282 | 0 | 0 | 1 | 1 | German missing |
| src/lib/default-csv.ts, seedData.ts, sampleCsvDatasets.ts, types.ts | 176/73/434/288 | 0 | 0 | 0 | 3 | Data files |
| src/server.ts | 384 | 0 | 0 | 3 | 5 | Needs fixes |
| src/router.tsx | 16 | 0 | 0 | 0 | 0 | OK |
| src/start.ts | 26 | 0 | 0 | 1 | 1 | Needs fix |
| src/api/router.ts | 181 | 0 | 0 | 1 | 3 | OK with fix |
| src/api/v1/capacity.ts | 82 | 0 | 1 | 0 | 1 | Disconnected from app data |
| src/api/v1/machines.ts | 71 | 0 | 1 | 0 | 0 | POST unusable |
| src/api/v1/orders.ts | 130 | 0 | 0 | 3 | 1 | Needs fixes |
| src/api/v1/schedule.ts | 99 | 0 | 0 | 2 | 1 | Same as server fn |
| migrations/0001-0003 | 12/14/122 | 0 | 0 | 2 | 2 | OK |
| scripts/run-migrations.mjs | 107 | 0 | 0 | 0 | 3 | OK |

Totals: 0 blocker, 11 high (counting cross-file items once in the file where they live), see the per-file sections for medium and low.

Note on the High column above: store.ts lists 2 (tenant data survives logout, plan limits bypassed). schedules.server.ts lists 2 (solver DoS, setup matrix ignored). The remaining highs are plan-limits.ts, neon-auth.ts, ai-service.ts, scheduler.ts, csvParser.ts, capacity.ts, machines.ts.

---

## src/lib/session.server.ts
Purpose: verifies the Neon Auth session token against `neon_auth.session` and resolves org + role (`requireOrgContext`).

- medium, security, L62-L69 and L82-L84: identity is mapped from `neon_auth.user` to `auth.users` by email only, and `emailVerified` is never selected or checked. If Neon Auth allows sign-up without verification, anyone can register an address before its owner and be treated as that person (accept invitations addressed to it, `account.server.ts:336`). Select `u."emailVerified"` and reject unverified users, or confirm Neon Auth enforces verification and document it.
- medium, correctness, L123-L131: `findMembership` returns only the oldest membership (`ORDER BY created_at ASC LIMIT 1`). A user in two orgs (accepts an invite while their auto-created personal org has schedules) can never reach the second org. There is no org switcher.
- low, perf, L62-L84 plus L124: three round trips per authenticated call (session, auth.users, membership). Merge into one query.
- low, quality, L11 and `auth-service.ts:9`, `permissions.ts:3`: the role union is declared three times (`UserRole`, `UserRole`, `Role`). Import one.
- Tests: `auth.test.ts` covers the happy path. No test for expired session or the unsigned-cookie variant at L60.

## src/lib/account.server.ts
Purpose: server functions for account bootstrap, invitations, team, profile and API keys.

- medium, correctness, L255-L278: the "create organization with `companyName`" branch is effectively dead. The baseline trigger `handle_new_user_signup` (`scripts/migrate-neon.mjs:331-367`) already creates an org named `"<name> Factory"` when `auth.users` is inserted (`ensureAppUser`, `session.server.ts:104`). So the company name typed at signup is ignored and the org is named after the user. Fix: pass `org_name` in `raw_user_meta_data` or rename the org here after bootstrap.
- medium, correctness, L342-L361 with `session.server.ts:123`: after accepting an invitation, the personal org is deleted only if it has no schedules. If it has any, the user keeps two memberships and `findMembership` keeps returning the older personal org, so the invite appears to do nothing. The multi-step flow (accept, then delete) is also not transactional. Fix: switch active org explicitly or always move the user.
- medium, security/design, L200 and L409-L428: `roleSchema` lets an ADMIN invite `DEVELOPER`. The client treats DEVELOPER as a hidden superuser (`permissions.ts:19-32`: dev tools, bypass plan limits, manage team). Server code treats DEVELOPER as less than ADMIN (`requireOrgContext(..., ["ADMIN"])` at L419, L434, L446, L470) so UI and server disagree. Restrict invitable roles to ADMIN and GUEST, or make DEVELOPER an internal-only role.
- low, ops, L421-L424, L451-L454, L526-L528, L546-L548: `.catch(() => {})` on audit writes hides failures with no log. Log via `reportServerError`.
- low, correctness, L446-L450: an ADMIN can remove the last other ADMIN and two admins can remove each other, leaving an org with no ADMIN. Guard on remaining admin count.
- low, correctness, L409-L428: no check for an existing pending invitation or existing member for the same email, and no email is sent. The raw token is returned to the UI for manual sharing. Invitation preview (L309) is unauthenticated with no rate limit and reveals invitee email and org name to anyone holding the token (acceptable given token entropy, but undocumented).
- low, tests: no direct tests for any function in this file (invite accept, remove member, API key create/revoke).

## src/lib/neon.ts
Purpose: lazy server-only Neon SQL client plus `neonDb` repository helpers.

- medium, correctness, L131-L143 and L156-L164: `saveSchedule` does select-then-insert with no unique constraint on `schedules(org_id)` (baseline has only an index, `migrate-neon.mjs:323`). Two concurrent first saves (UI plus ERP push via `api/v1/orders`) create two schedules. Then `saveSchedule` updates an arbitrary one (`LIMIT 1`, no order) while `loadSchedule` orders by `s.updated_at`, which `saveSchedule` never updates. Data written appears lost. Fix: unique index on `org_id` plus `INSERT ... ON CONFLICT`, and bump `schedules.updated_at`.
- medium, correctness, L274-L285: `acceptInvitation` is not atomic and the `ON CONFLICT DO UPDATE SET role` silently changes the role of an existing member (an existing ADMIN accepting a GUEST invite is downgraded). Use a transaction and do not overwrite an existing role.
- low, dead code: `getOrganization` (L87), `getUserOrganization` (L97, also has no `ORDER BY`), and the `ScheduleRow`, `OrganizationRow`, `OrganizationMemberRow` types have no importers.
- low, production, L190-L193 and L205-L208: member and invitation list errors are swallowed and returned as `[]`. A DB outage shows an empty team. L181 invents a fake email `member@plant.com`.
- low, quality, L216-L217: invite token built from two UUIDs (about 244 random bits) is fine but `crypto.randomUUID` twice is a roundabout way to get random bytes. No change needed.
- low, security, L297: `removeMember` matches `id = memberId OR user_id = memberId`. Both are scoped by `org_id`, so safe, but ambiguous. Pick one id kind.
- Tests: none for `neonDb`.

## src/lib/api/auth.ts
Purpose: API key hashing, generation and validation; combined key-or-session `authenticateRequest`.

- low, dead code, L90-L139: `authenticateRequest` has no importer in `src/` (only `auth.test.ts`). The REST router uses `authenticateApiKey` directly, so the tests exercise unused code and the "API keys act as DEVELOPER" logic is never reached. Remove or wire in.
- low, production, L73: `last_used_at` update is fire-and-forget. On Vercel the function may freeze after the response and drop it. Use `waitUntil` or accept it.
- low, quality, L113: key context gets the literal `userId: "system-api-key"`. Any caller that casts it to uuid (`schedules.server.ts:253` does `${userId}::uuid`) would fail if this path were ever wired in.
- low, security, L45-L79: keys never expire (no `expires_at`) and there is no per-key IP allow-list. Acceptable for now; note for Enterprise readiness.
- Good: SHA-256 of a 192-bit random key, revoked and plan checks, scopes enforced in router.

## src/lib/api/schedules.server.ts
Purpose: `runOptimizeScheduleServer` (server-side solve and optional persist) and `fetchSchedulesServer`.

- high, correctness, L200-L213: the server solver is called without `setupMatrixRules` (13th parameter of `generateSchedule`), while the client passes `get().setupMatrixRules` (`store.ts:1139,1170`). Input schema L161-L182 has no `rules` field. For every org within plan limits the server result is used (`store.ts:1115`) and the setup matrix is silently ignored, so schedules differ from the local solver. The REST solve (`api/v1/schedule.ts:536`) has the same omission.
- high, security/availability, L200-L213 with `scheduler.ts:494`: the input is only checked for one string key per element (L150-L158) and `processes` are passthrough objects. A single authenticated request with `processTimeMin`/`sumV2` of `1e12` (or `Infinity` from a CSV, client side) makes `while (remainingMin > 0)` push about 1e10 slots. There is no wall-clock or slot cap (`solverTimeoutMs` in `plan-limits.ts` is never used). One FREE-plan user can pin or OOM a shared serverless instance. Fix: zod-validate numeric fields (finite, bounded), cap total slots, add a time budget in the loops.
- medium, correctness, L228-L246: the persist path replaces the whole schedule blob with a narrow payload (drops `language`, `groupSerialization` and any other stored keys) and stores unvalidated client JSON with no size cap (the 8 MB cap exists only in `sync.server.ts`). `store.ts` never passes `scheduleId`, so this branch is unused by the app and only a trap.
- medium, security, L184-L275: no rate limit on a CPU-heavy function (AI has one, this does not). Add `checkRateLimit` per org.
- medium, perf, `store.ts:1100-1125`: the browser POSTs up to 10 000 orders and 50 000 processes (megabytes) to the server just to run the same solver it also has locally. The server call adds latency and cost for no benefit, and fails over to the local solver anyway.
- low, dead code: `fetchSchedulesServer` (L277) has no importer.
- low, ops, L268-L274: solver exceptions are reported via `toClientError`, fine, but `unauthorized` flag is returned to the client and unused there.
- Tests: none.

## src/lib/api/example.functions.ts
Purpose: template `getGreeting` server function.
- low, dead code: no importer. Delete, along with its comment block (L6-L11 is scaffolding narration).

## src/lib/config.server.ts
Purpose: reads Neon env vars into an object.
- low, dead code and secret hygiene: its only caller is `example.functions.ts`. It returns `databaseUrl` in a plain object; if anyone later returns the whole config from a server function the DB URL leaks. Delete.

## src/lib/sync.server.ts
Purpose: `saveStateToCloud` / `loadStateFromCloud` for the org's single schedule blob.

- medium, correctness, L596 vs Vercel limits: `stateJson` allows 8 MB but Vercel serverless request bodies are limited (about 4.5 MB). Saves above that fail with a platform 413 that the code cannot turn into a friendly error. `server.ts:14` `MAX_API_BODY_BYTES` of 5 MB has the same gap.
- medium, security, L603-L615: the saved blob is only checked as parseable JSON. Content is later loaded straight into the store (`store.ts:1411-1425`) without validation. A malformed or hostile blob (written by any ADMIN/DEVELOPER, or via `api/v1/orders` passthrough) can crash every user of the org on load. Validate with zod on save and load.
- medium, correctness, L617-L622: the S3 backup is written even if the DB save later fails (L624), and load prefers DB then falls back to S3 (L648). A stale or newer backup can resurrect data after a DB failure. Order the writes: DB first, backup only on success.
- low, perf, L645: load does `JSON.stringify(dbRes.data)` on already-parsed jsonb then the client parses again. Return the object.
- low, ops, L621: `console.warn` for S3 failure should use `reportServerError`.
- Tests: none.

## src/lib/db-service.ts
Purpose: data-access helpers around `neonDb`; mostly legacy Supabase-era wrappers.

- medium, dead code, L82-L300: only `syncScheduleToNeonDB` and `fetchScheduleFromNeonDB` are imported. `fetchMachinesFromNeonDB`, `saveMachineToNeonDB`, `fetchCapacityFromNeonDB`, `saveDailyOverrideToNeonDB`, `logAuditActionToNeonDB`, `logExecutionToNeonDB`, the three stubs and all 12 `...SupabaseDB` aliases have no importers. About 200 of 300 lines are dead.
- medium, correctness, L269-L287: `syncSetupMatrixToNeonDB` returns `{success: true}`, `loadSetupMatrixFromNeonDB` returns `[]`, `saveProcessExecutionLogToNeonDB` returns `{success: true}`. Fake success stubs that do nothing. Delete rather than report success.
- low, correctness, L228-L231 and L251-L254: `neonAuth.getSession()` returns `null` on the server (`neon-auth.ts:92`), so the audit/execution user id would always be null, and the id would be the Neon Auth id rather than the `auth.users` id the FK expects. Moot while dead.
- low, correctness, L47-L49: config defaults (`allowProcessOverlap ?? true`) differ from `NeonScheduleData`/`optimizeInputSchema` defaults (`false`, `schedules.server.ts:168`). Pick one.
- low, quality, L23 and L289-L300: "Backwards-compatible aliases" for a Supabase backend that no longer exists.
- Tests: none for this file.

## src/lib/rate-limit.server.ts
Purpose: DB-backed fixed-window rate limiter with in-memory fallback.

- medium, security, L488-L490: when the DB call fails the limiter falls back to a per-instance memory map, which effectively fails open across instances (each cold instance starts at zero). Acceptable for availability but means the AI quota and API quota are not guaranteed during a DB blip. Document.
- low, perf, L473-L478: one extra DB write per request on top of the auth queries. A fixed window also allows 2x bursts at window edges.
- low, ops, L484: cleanup is unawaited and random; fine, but a migration-side retention job is cleaner.
- Tests: indirectly through `apiRouter.test.ts` only (mock).

## src/lib/monitoring.server.ts
Purpose: structured stderr error logging and Sentry envelope POST.

- medium, privacy, `server.ts:260-264`: browser reports include `referer`. The signup URL contains `?invite=inv_...` (`neon.ts:228`), so invitation tokens (and any other query data) land in server logs and Sentry. Strip the query string before reporting.
- medium, production, L575 and L555-L562: the Sentry fetch is not awaited and has no timeout. On Vercel the runtime can freeze after the response and drop the event. Use `waitUntil` (or await with a short timeout).
- low, privacy, L565-L574 and L546-L547: full error objects and arbitrary `ctx` are logged and sent. Neon driver errors can include query fragments. Scrub.
- Tests: none.

## src/lib/storage.ts
Purpose: S3-compatible client and helpers.

- low, dead code: `s3Client` export, `listAssets`, `deleteAsset` have no importers.
- low, production, L319-L330: client is created at import time and no request timeout or retry config is set. A hung S3 call blocks every save (`sync.server.ts:619` awaits it).
- low, quality, L310: `typeof window` guard on a server-only module is noise.
- Good: object keys are built from `ctx.orgId`, not client input.

## src/lib/plan-limits.ts
Purpose: plan tiers and `validateOptimizationPayload`.

- high, security/product, whole file: only `maxOrders`, `maxMachines` and `allowApiKeyAccess` are enforced. `maxHorizonDays`, `solverTimeoutMs`, `allowCustomShifts` and `allowExportExcel` are read nowhere (grep). Even the enforced limits are bypassed: `store.ts:1115-1121` ignores the server's `success: false` and falls back to the unlimited local solver, and `store.ts:465` lets the user set `plan` in client state. Today everyone is on a free trial so there is no revenue impact, but the limits are advisory only. Enforce on the server where data is persisted (`saveStateToCloud` does not check limits at all).
- low, correctness, L447-L450: message says "active machines" but counts all machines passed.
- Tests: none for the limits.

## src/lib/billing-service.ts
Purpose: Stripe checkout stub and tier entitlement table.

- medium, dead code: nothing imports this file. Its tiers (`STARTER`/`PRO`/`ENTERPRISE`, 10/50/500 machines, 149/499/1299) contradict `plan-limits.ts` (`FREE`/`PRO`/`ENTERPRISE`, 4/20/500) and the DB `plan` CHECK (`FREE|PRO|ENTERPRISE`).
- medium, security, L69-L87: `createCheckoutSession` sends `orgId` from the client to a `/api/v1/billing/checkout` route that does not exist, and the simulated URL `?billing_status=success&tier=...&orgId=...` looks like a client-trusted upgrade flow. Nothing reads it today (grep `billing_status` finds only this file). Delete or build properly with server-side session and webhook.
- low, quality, L52-L53: comment says "sandbox / beta mode" for a path that fakes success.

## src/lib/webhook-dispatcher.ts
Purpose: outbound HMAC-signed webhooks with an in-memory endpoint list.

- medium, dead code: no importer outside `webhook.test.ts`. The registry (L584) is a module-level array, so on serverless it would be empty or per-instance. The feature is not real.
- medium, security, L666: `fetch(ep.url)` with no URL validation (SSRF to internal addresses and metadata endpoints), no timeout, no redirect control. Must be fixed before wiring to user-supplied URLs.
- low, security, L616: `verifyWebhookSignature` compares with `===` (not constant time) and includes no timestamp, so replay is possible.
- low, quality, header banner comment (L1-L4) is decoration.

## src/lib/neon-auth.ts
Purpose: browser client for the `/api/auth` proxy, caches the session.

- high, security, L43-L67 and L188-L192: the raw Better Auth session token is stored in `localStorage` (`capasolve_neon_session`) and sent as a bearer in the body of every server function. The httpOnly cookie protection is nullified: any XSS (the full CSP is only report-only with `'unsafe-inline'`, `server.ts:43-47`) reads the token and takes over the account, including `ADMIN` API key creation. Prefer reading the cookie server-side in server functions (same-origin proxy already sets a first-party cookie) so the token never reaches JS.
- low, correctness, L94-L97: cached session is trusted until `expires_at` with no revalidation. After sign-out in another browser the UI shows signed-in until a server call returns 401.
- low, quality, L111-L112: `token` and `access_token` both set to the same value.

## src/lib/auth-service.ts
Purpose: syncs the verified server account into the store; password reset helpers; OAuth start.

- medium, security, `signOutUser` L348-L351 (plus `AppLayout.tsx:557-562`): clears user, org and role only. Orders, processes, materials and machines stay in `localStorage` (see store.ts). See that file.
- low, correctness, L254-L260: `storage` event handler calls `bootstrapAccountServerFn` (a write path that can create orgs) on every session cache change in other tabs.
- low, UX/security, L316-L346: invite token is put in the OAuth callback URL query; it will appear in referers (see monitoring finding).

## src/lib/auth-guard.ts
Purpose: client route guard helper.
- low, correctness, L4-L6: on the server it returns `authenticated: true`, and L24-L27 treat any persisted store user as authenticated even with an expired session. UI only; server enforces. Fine but misleading name for a "guard".
- low, dead code: `checkAuthSession` and `PUBLIC_ROUTES` have no importers outside the file (grep). Verify route guards use something else.

## src/lib/permissions.ts
Purpose: role to capability map and `usePermissions` hook.

- medium, security (UI), L76: `s.role || "ADMIN"` fails open to ADMIN, and the store default role is `"DEVELOPER"` (`store.ts:440`) and is persisted. Before bootstrap finishes, or if it fails offline, the UI shows dev tools and admin actions. Server still enforces, but default to GUEST.
- medium, correctness, L29-L33: `canBypassPlanLimits` is never read anywhere (grep), and `canChangeBilling`, `canAccessDevTools` have no server counterpart.
- low, dead code: `isDevRole`, `isAdminOrDev`, `checkUserPermission`, `RolePermissions` unused outside the file.
- low, quality: pyramid banner comments (L19, L33, L47) are narration.
- low, duplication: role type again (see session.server.ts).

## src/lib/ai-service.ts
Purpose: Mistral proxy server function plus local heuristic fallback analyzer.

- high, correctness/trust, L193-L349: when the server call fails or Mistral is not configured (`L77`), the app shows a heuristic result labelled "AI Analysis" (`aiModel: "AI Engine"`). It contains fabricated facts: `"Machine Group 603011 is experiencing peak load during Shift 1."` (L206, a value from the sample CSV), `"Group M1"` (L225), invented scores (`utilizationScore` clamped to 65-96, `otdScore` floor 70). A real customer sees made-up bottlenecks presented as analysis. Mark as non-AI "Basic estimate" and remove hardcoded sample ids.
- medium, security/cost, L53-L99: the server accepts an arbitrary `promptText` up to 30 000 chars and forwards it as the user message. Any org member (including Guest, known) gets a general-purpose LLM proxy up to 60 requests/hour/org. Build the prompt on the server from validated numbers, and set `max_tokens`.
- medium, correctness, L110-L113: model JSON is `JSON.parse`d and returned unvalidated, then spread into `AIAnalysisResult` (L183). Missing `recommendations` or a wrong `actionType` crashes or triggers unknown UI actions. Validate with zod.
- medium, correctness, L131-L136: `lateOrdersCount` checks only the first process of each order (`processes.find`) and is O(orders x processes) (up to 10k x 50k).
- medium, perf, L82: no fetch timeout on the Mistral call.
- low, injection, L138-L149: scenario strings (`machineName`, `branchName`) are interpolated into the prompt unescaped (prompt injection of the user's own session only; low).
- low, quality, L1-L5 and L50 narrating header comments and "Smart AI Analysis Engine" naming.
- Tests: none.

## src/lib/error-tracking.ts
Purpose: browser logger with breadcrumbs and beacon to `/api/client-errors`.

- medium, privacy, L392-L397 and L529-L535: `unhandledrejection` sends `reason` and breadcrumbs (arbitrary `data`) to the server and then to Sentry. `JSON.stringify(Error)` yields `{}`, so reasons are lost, while objects with user data are sent. Allow-list fields.
- low, dead code: `sentryDsn` (L382) is never used; `VITE_SENTRY_DSN` in client env is pointless.
- low, production: `info()` always logs and records breadcrumbs in production; `version: "0.1-beta"` hardcoded (L534).
- low, ops: browser errors above 30/min/IP are dropped (`server.ts:244`), so one error loop silences real reports.

## src/lib/error-capture.ts
Purpose: records the last uncaught error so `server.ts` can recover a stack.
- medium, correctness, L568-L573: `globalThis.addEventListener` does not exist on the Node runtime (it is a worker/browser API). On Vercel Node the listeners never register, `consumeLastCapturedError` always returns `undefined`, and the h3 recovery path at `server.ts:284` always reports the generic "h3 swallowed SSR error" string. Verify on the deployed runtime and use `process.on('uncaughtException'/'unhandledRejection')` if Node.

## src/lib/error-page.ts, src/lib/utils.ts
No findings.

## src/lib/scheduler.ts
Purpose: finite-capacity APS solver and what-if simulation.

- high, correctness, L487 and L494 with `L156` family: the solver mutates its input objects (`proc.setupTimeMin = effectiveSetupMin`, `proc.totalTimeMin`). The store passes manual-override processes by reference (`store.ts:1085`: `if (p.isManual) return p`). On every re-run the already-reduced setup becomes the new `rawSetup`, so setup time for manual processes drifts down each run and the original is lost. Clone processes at the start of `generateSchedule`.
- medium, correctness, L80-L166 and `formatDate` L168-L171: unparseable or empty SOP dates silently become `2026-06-01` (hard-coded, and in the past as of today) with no warning, so bad rows are scheduled in the past. Emit a warning and skip.
- medium, correctness, L112-L113 vs `dataCleaner.ts:289-296`: slash dates are parsed as DD/MM here but the cleaner treats `01/06/2026` as MM/DD. The same string gives two dates depending on whether it went through the cleaner.
- medium, correctness, L665-L671: the 1000-iteration safety break keeps the last `tempStart` and schedules anyway, which can double-book a machine with no warning (the comment claims it avoids overlap).
- medium, correctness, runtime-dependent: dates use local-time getters and `new Date()` (L296), so results differ between server (UTC) and browser (local, DST) for the same input. Server-solved and client-solved schedules can disagree around DST changes.
- low, correctness, L395-L418: the setup-matrix clustering comparator is not transitive (72-hour window), so sort order is engine-dependent.
- low, quality, L1-L19 banner header and long narrating JSDoc; 1378-line single module with a 12-parameter positional signature (`generateSchedule`). Pass an options object.
- low, tests: no test for huge-duration inputs, DST, bad dates, or input mutation.

## src/lib/solver.worker.ts
Purpose: web worker wrapper for `generateSchedule`.
- low, dead code, L20 and L28-L31: `language` input unused; `PROGRESS` messages are posted but `runSolverInWorker` ignores them.
- low: no input validation or timeout inside the worker (timeout is outside, in `store.ts:64`).

## src/lib/store.ts
Purpose: Zustand store (orders, solver, MES state, cloud sync, SaaS state).

- high, security/privacy, L357-L360 and L1515, `AppLayout.tsx:557-562`: the persisted store (key `mfg-scheduler-v13-store`, no `partialize`) holds all orders, processes, machines, materials and the user object in `localStorage`. Sign-out clears only user, org and role. On a shared browser user B (another org) sees user A's data and can press Save, which writes A's data into B's org (`saveToCloud`, L1318). Fix: reset data to defaults on sign-out and on org change, and persist only UI preferences.
- high, security/product, L1115-L1121 and L465: plan limits can be bypassed: if the server returns `success: false` (limit exceeded) the code ignores it and runs the unlimited local solver, and `setPlan` lets the client change `plan` freely. See plan-limits.ts.
- medium, correctness, L440 and L443-L447: default `role: "DEVELOPER"` and a fake team member `dev@factory.com` are persisted state, shown until bootstrap overwrites them.
- medium, perf, L115-L131: `parseCSVData` and a full `generateSchedule` run at module import, on every server cold start and on every page load. Lazy-initialise.
- medium, production, L1515: no `version`/`migrate` on `persist`; a large state (10k orders plus slots) can exceed the localStorage quota, and a failed `setItem` is not handled.
- medium, correctness, L1411-L1425: cloud load does not validate the blob (see sync.server.ts), and sets only a subset of fields, leaving machines, rules and materials local.
- low, dead code: `runSolverInWorker` is used only inside this file (fine), `getCsvSeed` (L98) server function has no importer and just returns a constant; `NotificationItem`, `ActivityItem` exports unused.
- low, quality: `-----` banner header (L1-L11), "Single source of truth" and numbered narrating comments.
- low, tests: `store.test.ts` exists; nothing covers logout reset or cloud load validation.

## src/lib/csvParser.ts
Purpose: CSV text to orders and processes.

- high, availability, L143-L146: `parseFloat` accepts `"Infinity"` and `"1e308"`. A CSV with such a process or setup time reaches the solver loop (`scheduler.ts:494`) and freezes the tab or exhausts memory (client side) with no limit. Clamp and reject non-finite or absurd values and report row errors.
- medium, correctness, L168-L169 and L181: each (order, step) becomes its own `Order` (`ord-<code>_<step>`) with exactly one process, so the same production order's steps are not linked as one routing. If the solver relies on `orderEndTimes` by order id for precedence (scheduler.ts `orderEndTimes`), steps of the same order code are not constrained to each other. Verify with a multi-step order.
- medium, correctness, L88 and L142-L146: negative or zero quantities and base quantity are accepted (`baseQty` negative gives negative `sumV2`); invalid numbers silently become 0 with no row-level error report.
- low, quality, L56: `String(obj.data || obj.default || obj.text || JSON.stringify(csvInput))` guesses input shapes.

## src/lib/dataCleaner.ts
Purpose: column detection, validation, cleaning, and rule-based "AI" suggestions.

- medium, correctness, L688-L690: the "typo fix" replaces every `-O` or `-o` in a material code with `.0` (`100-OLD` becomes `100.0LD`). It is applied as a suggested fix on any code containing those characters.
- medium, correctness, L830-L840: "double quantity for order X" uses `includes`, so order `1` matches `10001`, `1023811` and doubles quantities for all of them.
- medium, correctness, L255-L300: slash dates are read as MM/DD when day <= 12, dashes as DD-MM; scheduler disagrees (see scheduler.ts). The `else` branch at L294-L297 is identical to the `if` branch (dead condition).
- medium, product honesty: `generateAISuggestions` and `runCustomPromptCleaning` are keyword/regex rules but labelled "AI", `[AI HEAL]` in log lines (L795, L813, L842). Users will assume an LLM. Rename or mark as rule-based.
- low, perf: `Object.keys(row)` and `toLowerCase` repeated per row (L778-L784).
- low, tests: `dataCleaner.test.ts` exists; no test for the over-matching cases above.

## src/lib/dateUtils.ts
Purpose: date formatting and week helpers.
- medium, correctness, L348-L379: `getWorkingHoursBetween` counts every calendar day as a working day (ignores weekends and holidays) and assumes 06-20h, while the solver skips non-working days. Reports using it overstate capacity.
- low: `getLocalizedMonthName` is not localized and falls back to `"June"` (L312).
- low: two week-number helpers (`getISOWeekNumber`, `getWeekNumber`) with different semantics; check both are needed.

## src/lib/executionStats.ts
- low, correctness, L249-L251: `queued` counts `status === "UNSCHEDULED"` regardless of `executionStatus`, so a process can be counted in both `queued` and `released`/`hold`. Totals may exceed `total`.

## src/lib/translations.ts
Purpose: English UI strings and `useTranslations`.
- medium, correctness, L268-L281 and L1: only `en` exists (217 keys); `useTranslations` hardcodes `language = "en"`, `setLanguage` is a no-op, and `store.language` (`"en" | "de"`) is persisted and sent to the cloud but changes nothing. Several components check `language === "de"` (`AppLayout.tsx:563`) so German strings are inconsistent. Either ship German or remove the toggle.
- low: imports `useAppStore` (L1) unused, creating a needless dependency on the store.

## src/lib/default-csv.ts, seedData.ts, sampleCsvDatasets.ts, types.ts
- low, data: default CSV SOP dates (June to October 2026) are all in the past as of today, so the default demo is mostly late/overdue. Use relative dates.
- low, dead code: `ExpectedColumnSpec`, `ProcessKind` unused exports. Check `EXPECTED_COLUMNS_SPEC` usage.
- low, quality: `types.ts:237` comment duplicates constant names.

## src/server.ts
Purpose: request entry: security headers, CORS, Neon Auth proxy, health, client errors, `/api/v1` dispatch.

- medium, security, L40-L56: enforced CSP only contains `frame-ancestors`, `object-src`, `base-uri`, `form-action`. The real policy is report-only, has no `report-to`/`report-uri` (nobody sees violations), and allows `'unsafe-inline'` scripts. Combined with the localStorage bearer token this leaves XSS impact unmitigated.
- medium, security, L309-L311 and server functions generally: no rate limiting on `/api/auth/*` (sign-in, sign-up, password reset, only upstream protection) or on any `createServerFn` endpoint (bootstrap, invite preview, invite create, API key create).
- medium, privacy, L263: logs the `Referer` of client errors, which includes invite tokens (see monitoring.server.ts).
- low, security, L146-L212: auth proxy has no upstream timeout and reads the whole request body (`arrayBuffer`, L174) with no size cap. Pass `AbortSignal.timeout` and check `content-length`.
- low, security, L132-L144: header deny-list does not drop `x-vercel-forwarded-for`, `x-vercel-ip-*`, `forwarded`; they are forwarded upstream.
- low, security, L232-L238: `clientIp` falls back to the first `X-Forwarded-For` value, which is client-controlled when `x-real-ip` is absent. Spoofed keys bypass the per-IP limit and grow `rate_limits`.
- low, correctness, L325-L343: body limit checks `text.length` (characters) after reading the entire body; a chunked request without `content-length` is fully buffered first.
- low, quality, banner comments `// ----` (L28, L77, L128, L214, L268, L293).
- Tests: none for the entry (headers, CORS, proxy cookie rewrite).

## src/router.tsx
No findings. One `QueryClient` per `getRouter()` call is correct for SSR.

## src/start.ts
Purpose: request middleware (error page and CSRF).
- medium, correctness, L5-L19: for any thrown non-`statusCode` error the middleware returns an HTML error page, including for server-function calls where the client expects a serialized response, which surfaces as an opaque parse error. It also uses `console.error` rather than `reportServerError`, so these failures never reach Sentry.
- low, tests: CSRF filter on `serverFn` only has no test.

## src/api/router.ts
Purpose: `/api/v1` router with API key auth, rate limit, scope check.
- medium, security, L136-L148: authentication runs before rate limiting, so invalid keys are not throttled; each attempt costs one DB query and is not keyed by IP. Add an IP-keyed pre-auth limit.
- low, quality, L31-L43: `RATE_LIMIT_PER_MINUTE`, `formatApiError`, `ApiRequestOptions` exports used only here and tests.
- low, API: unknown route returns 404 before auth (leaks route table) and wrong method returns 404 instead of 405.
- low, docs: confirm `docs/openapi.yaml` and `src/routes/api-reference.tsx` list `/api/v1/schedule/solve` and `/api/v1/schedules/solve` aliases (L67).
- Good: scope check, per-key limit headers, generic 500.

## src/api/v1/capacity.ts
- high, correctness, L187-L205 and L217-L262: the UI never writes `capacity_profiles` or `daily_capacity_overrides` (the app stores capacities inside the schedule JSON blob; `saveDailyOverrideToNeonDB` is dead code). The REST capacity endpoints read and write tables the product does not use, so ERP changes never affect the schedule, and the API reports capacity that differs from what the user sees.
- low, correctness: `GET` returns only the first profile (`LIMIT 1`) while `POST` accepts any profile id of the org.

## src/api/v1/machines.ts
- high, correctness, L318-L322 and L306-L316: `POST /machines` requires an existing `machineGroupId` but there is no endpoint to create a group, and no app code creates `machine_groups` (the save helper is dead). For every org the group lookup returns 404, so the endpoint cannot succeed. As with capacity, machines in these tables are separate from the machines in the UI.

## src/api/v1/orders.ts
Purpose: ERP order read/upsert/delete against the schedule blob.
- medium, correctness, L405-L429 and `db-service.ts:35`: read-modify-write of the whole schedule blob with no version check, racing with UI saves and other API calls (lost updates both ways). Any ERP push is overwritten by the next UI cloud save of stale local state.
- medium, security/availability, L347-L355: `passthrough()` order and process objects are stored unvalidated (numeric fields can be `1e12`, see solver DoS) and no plan `maxOrders` or blob size check is applied to POST, so an Enterprise key can grow the blob unbounded.
- medium, correctness: stored shapes are never checked against `Order`/`OrderProcess`, so a missing `orderId`, `sopStartDate` or `machineId` is accepted and crashes the UI or solver for everyone in the org.
- low, API: `GET /orders` has no pagination, returns the entire org list.

## src/api/v1/schedule.ts
- medium, correctness, L536-L549: omits setup matrix rules (see schedules.server.ts), and defaults differ (`allowProcessOverlap ?? true` here vs `false` in the server function).
- medium, availability, L471-L472: no finiteness or range checks on process fields (see solver DoS), no time budget, runs synchronously in the request.
- low, dead code, L499-L508: `validateSolveRequest` and `SolveApiRequest` have no importers.

## migrations/0001_api_keys_scopes_revocation.sql
- low: fine. Rollback block present. `ADD COLUMN ... NOT NULL DEFAULT` is safe on current Postgres.

## migrations/0002_rate_limits.sql
- low: the `window_start` index duplicates the left-prefix need only for cleanup; fine. Table has no retention job besides the random 1% delete.

## migrations/0003_rls_tenant_isolation.sql
Purpose: enable RLS with `app.org_id` policies as defence in depth.
- medium, security (honest but limited): the app connects as owner, owners bypass RLS, and no `FORCE ROW LEVEL SECURITY` is set, so the policies protect nothing for the application. The planned `SET LOCAL app.org_id` per request is not possible with the Neon HTTP driver (each statement is its own transaction), so the follow-up needs the WebSocket pool and a non-owner role. Track as a real work item, not a done control.
- medium, correctness: `profiles` policy (L95-L99) and `organizations` have no `WITH CHECK` on `profiles`; `invitations` is isolated by `org_id` so the unauthenticated invite preview/accept lookups by token would break if the app ever runs as non-owner.
- low: `REVOKE ALL FROM PUBLIC` on tables is a no-op for owner access; fine.
- low, baseline (frozen, noted only): `handle_new_user_signup` swallows all exceptions (`EXCEPTION WHEN OTHERS THEN RETURN NEW`), so a failed provisioning leaves a user with no org silently; `sync_neon_auth_user_to_auth_users` rewrites `auth.users.id` on email match, which can break FKs or re-point identity.

## scripts/run-migrations.mjs
Purpose: versioned migration runner with checksums.
- low: no advisory lock, so two concurrent runs (CI plus manual) race on the same version; the loser fails on the PK, acceptable but noisy.
- low: no refusal when the connection string looks like production; relies on the human rule in CLAUDE.md. Print the host and require `--yes` for hosts not containing a dev marker.
- low: header comment (L5) says the baseline runs inside this script, but `package.json:19` runs `migrate-neon.mjs` first; the script itself does not. Fix the comment.
- Good: per-migration transaction, checksum drift detection, status mode.

---

## Cross-cutting highs (for quick triage)
1. Logout does not clear tenant data (store persist), so cross-org contamination on shared browsers (`store.ts:1515`, `AppLayout.tsx:557`).
2. Session bearer token in localStorage with report-only CSP (`neon-auth.ts:60`, `server.ts:43`).
3. Solver accepts unbounded durations, no time or slot budget (`scheduler.ts:494`, `schedules.server.ts:200`, `api/v1/schedule.ts:536`, `csvParser.ts:143`).
4. Server and REST solver ignore setup matrix rules (`schedules.server.ts:200`, `api/v1/schedule.ts:536`).
5. Plan limits not enforced (`plan-limits.ts`, `store.ts:1115`).
6. Solver mutates inputs, drifting manual setup times (`scheduler.ts:487`).
7. Fake "AI" analysis with hardcoded sample data (`ai-service.ts:206`).
8. REST machines/capacity endpoints are disconnected from app data and POST machines cannot succeed (`api/v1/machines.ts`, `api/v1/capacity.ts`).

## Dead code list (verified by grep)
`lib/billing-service.ts` (whole), `lib/webhook-dispatcher.ts` (only tests), `lib/api/example.functions.ts`, `lib/config.server.ts`, `lib/api/auth.ts:authenticateRequest`, `lib/api/schedules.server.ts:fetchSchedulesServer`, `lib/db-service.ts` (all except the two schedule functions), `lib/neon.ts:getOrganization,getUserOrganization`, `lib/storage.ts:listAssets,deleteAsset,s3Client`, `lib/auth-guard.ts:checkAuthSession`, `lib/permissions.ts:isDevRole,isAdminOrDev,checkUserPermission`, `lib/store.ts:getCsvSeed`, `api/v1/schedule.ts:validateSolveRequest`.

## Missing tests (highest value first)
`account.server.ts` invitation accept and remove member; `sync.server.ts` save/load including oversize and invalid JSON; `schedules.server.ts` plan limit and org ownership of `scheduleId`; solver with huge/non-finite durations and bad dates; store logout reset; `server.ts` headers, CORS and proxy cookie rewrite; `ai-service.ts` validation of model output.
