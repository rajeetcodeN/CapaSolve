# Review 05: config, CI, tests, docs (2 Dec 2026)

Scope: capasolve/package.json, vite/ts/eslint/playwright config, public/*, .github, e2e, unit tests, all docs. No .env files read. Read-only review.

## Summary

| # | Sev | Finding | Location |
|---|---|---|---|
| 1 | high | Service worker answers every GET cache-first, falls back to cached "/" for failed API calls, cache never versioned | public/sw.js:24-36, src/routes/__root.tsx:198 |
| 2 | high | Nitro pinned to a beta build as the production server runtime | package.json:99 |
| 3 | high | No Node version pin (no engines, no .nvmrc, no vercel.json) | package.json |
| 4 | high | No env validation at startup; config silently defaults to empty strings | src/lib/config.server.ts:4-8 |
| 5 | high | CI: no e2e on PRs, no migration check, signed-in e2e skipped without secrets | ci.yml, e2e-preview.yml |
| 6 | high | Core flows untested: sync.server, account.server (invites, API keys), migrations/RLS | src/lib/__tests__ |
| 7 | high | Pricing copy says admins "switch plans" and "configure billing"; free trial and annual billing do not exist | src/routes/pricing.tsx:46-52, :86 |
| 8 | high | Privacy and ops docs describe Stripe, billing, `subscriptions` as live processing | DATA_PROTECTION.md:9,23,36; OPERATIONS_RUNBOOK.md:21; DATABASE.md:47 |
| 9 | high | Contact form drops messages and no real support or incident contact is documented (B4) | contact.tsx:37, docs/ |
| 10 | medium | Missing prod docs: SLA/support policy, retention schedule, public sub-processor list, status page, incident owners | docs/ |
| 11 | medium | `xlsx` installed from a CDN tarball | package.json:79 |
| 12 | medium | Unused deps | package.json:24-26 |
| 13 | medium | robots.txt points to a missing sitemap; manifest icons wrong | public/ |
| 14 | medium | CI hygiene: no concurrency/timeouts, e2e runs against production deployments with test creds, no CodeQL | .github |
| 15 | low | tsconfig/eslint leniency | tsconfig.json, eslint.config.js |

## package.json
- **high** line 99: `nitro` is `3.0.260429-beta`, exact pin, in devDependencies although it builds the production server. The pin is right; the beta status is the risk. Add a built-handler smoke test to CI (CLAUDE.md describes the manual one) and record the decision to stay on beta in the runbook.
- **high**: no `engines`, no `.nvmrc`, no `vercel.json`. CI uses Node 22 but the Vercel project setting decides production. Add `"engines": {"node": "22.x"}` and set Vercel to 22.
- **medium** 24-26: `@hookform/resolvers`, `@neon/config`, `@neon/env` have zero references in `src/`. Remove.
- **medium** 79: `xlsx` from the `cdn.sheetjs.com` tarball. It is the patched source, but a CDN outage breaks `npm ci` on CI and Vercel, and Dependabot cannot track it. Vendor the tgz or watch SheetJS releases manually.
- **low**: build-time packages (`@tanstack/router-plugin`, `tailwindcss`, `@tailwindcss/vite`, `vite-tsconfig-paths`, `tw-animate-css`) sit in dependencies. Harmless on Vercel. `overrides` for `@tanstack/start-server-core` hides a version skew with `@tanstack/react-start` 1.168.61; revisit at the next update. `version` is `0.1.0-beta`; tag a release.

## vite.config.ts, tsconfig.json, eslint.config.js, playwright.config.ts
- vite.config.ts: `loadEnv` is used only for the dev proxy target; nothing secret is bundled. OK. The nitro plugin runs only on build, so `npm run dev` does not exercise the production runtime.
- **low** tsconfig.json:2: `include` covers `src`, `vite.config.ts`, `eslint.config.js` only. `e2e/`, `playwright.config.ts`, `vitest.config.ts`, `scripts/` are not typechecked. `noUnusedLocals/Parameters` are off.
- **low** eslint.config.js: `@typescript-eslint/no-unused-vars` is `off`, so dead code accumulates. Ignore list lacks `playwright-report` and `test-results`. `--max-warnings 20` with 15 warnings leaves little headroom.
- playwright.config.ts: fine. Report path matches the upload step.

## public/
- **high** sw.js:24-36 and `__root.tsx:198`: registered unconditionally in production. It never calls `cache.put`, so only `/`, `/manifest.json` and the logo are cached at install. Even so: (a) the cached `/` is served forever (cache name `capasolve-v1` is never bumped), so after a deploy users get stale HTML that references deleted hashed chunks; (b) the offline fallback returns the cached `/` HTML for any failed request, including `/api/*` and server-function calls, so an API failure looks like a 200 HTML response and masks auth errors; (c) anyone adding a `cache.put` later would cache authenticated responses with no guard. Fix: skip `/api/` and non-navigation requests, use network-first for navigations, version the cache per build. Or remove the worker; nothing in the app works offline.
- **medium** robots.txt:33 points to `https://capasolve.com/sitemap.xml`; no sitemap exists. `/login`, `/signup`, `/auth/*` are not disallowed (low). Robots is not access control.
- **low** manifest.json: the same JPG is declared as 192 and 512 icons; PWA install wants real PNG sizes. The name contains an em dash.

## .github
- **high** CI: e2e runs only on `deployment_status` after Vercel deploys, so a PR can merge before any e2e result. Signed-in specs skip silently without secrets, so a green run can mean 13 anonymous tests only. Add a PR job that runs Playwright against a local build, and fail instead of skip when the secrets are expected.
- **high** No migration check: nothing applies `migrations/*.sql` to a scratch Postgres or checks that each file has a `-- Rollback:` block. Add a job with a Postgres service container that runs all migrations on an empty database.
- **medium** ci.yml: no `concurrency` group, no `timeout-minutes`, no built-handler smoke test. The bundle guard is a plain grep and would miss encoded secrets (acceptable baseline).
- **medium** e2e-preview.yml:7-14: runs on production deployments too, using the test account credentials against production. Restrict to the Preview environment or a dedicated staging account (M16).
- **low** dependabot.yml: fine (weekly, grouped). No `ignore` for the pinned nitro; the xlsx tarball is untracked. No CodeQL or secret-scanning workflow; actions are pinned by tag, not SHA.

## Tests
Unit: 71 tests in 7 files, DB fully mocked (`vi.mock("../neon")`), so no SQL runs. E2E: 13 anonymous plus 2 signed-in (skipped without secrets).

Gaps by importance:
1. **high** `sync.server.ts` (cloud save/load, tenant scoping, roles): no test. It is the core data path and has known issues B1-B3.
2. **high** `account.server.ts`: invitation accept (email binding), remove member, API-key create/revoke, org bootstrap. The Nov bug fixes here have no regression tests.
3. **high** Migrations and RLS: never executed in CI. Mocked SQL cannot catch invalid SQL (an invalid `ON CONFLICT` already shipped).
4. **medium** `server.ts` (CORS allow-list, headers, auth-proxy origin check, `/api/client-errors`) is only covered by anonymous e2e on a deployment.
5. **medium** `ai-service.ts` role check (B9) and quota; `rate-limit.server.ts`.
6. **medium** MES/kiosk flows; random order IDs (B10).
7. **low** e2e does not cover signup, forgot/reset password, invite accept, Google OAuth, schedule save/load, optimizer run.
- `scripts/deep-functional-tests.mjs` (live DB, manual) and `deep-functional.test.ts` (mocked) have near-identical names. Rename the script to make the danger obvious.

## Docs: wrong or stale
- **high** src/routes/pricing.tsx:86 (and DE copy): "Admins can ... switch plans, and configure billing." Neither exists. Lines 46-52 ("Free Trial", "Start Free Trial", "Save 20%" annual) promise a trial and annual billing that are not enforced (B13). Reword to "free during beta" or build it.
- **high** DATA_PROTECTION.md:9 calls the company controller of "billing data"; :23 lists Stripe ids with tax-law retention; :36 lists Stripe as a sub-processor. OPERATIONS_RUNBOOK.md:21 allows `VITE_STRIPE_PUBLISHABLE_KEY`. DATABASE.md:47 documents `subscriptions`. With no billing, mark these "not live yet" so the privacy notice matches reality.
- **medium** SECURITY.md:33-36,64 and CHANGELOG.md:18: the RLS statement is honest (owner role bypasses RLS). Keep it. Make sure README and `/security` never say tenants are isolated by RLS.
- **medium** SECURITY.md:68-73 "Incident history" names the VITE_DATABASE_URL exposure (M15) and says rotation is required (M1). Confirm rotation is done before publishing the repo.
- **medium** README.md:42: REST API listed as "Enterprise plan"; say which plan the free trial includes.
- **medium** CHANGELOG.md: "Unreleased" has no date and omits Batches A-C (removal of the hardcoded Dev Team passcodes and kiosk PINs, dev-only role/plan switchers, copy changes). The backdoor removal deserves a Security entry.
- **medium** OPERATIONS_RUNBOOK.md:3 last updated 26 Nov; restore-drill log (§6) is empty, so backups are unverified.
- **medium** docs/openapi.yaml matches the README table. `/api/health` is not in the spec (low); document the 429 body and rate-limit headers.
- **low** docs/code_architecture.md (613 lines): `file:///d:/...` absolute links and stale line numbers (for example `store.ts:174`). Convert to relative links.
- Not found anywhere (good): "Dev Team login" and sidebar role switcher claims in the docs reviewed. The only remnant is pricing.tsx:86 above.

## Docs: missing for production
- **medium** Support and SLA policy: none. State "best effort during beta" with hours and severity levels.
- **medium** Incident contacts: runbook §5 has steps but no owner, phone, escalation or customer-comms template. Only `security@digitalbiz.tech` (M14, unconfirmed).
- **medium** Data retention schedule: DATA_PROTECTION.md:58 lists retention jobs as open; no stated period for audit logs, schedule data or deleted accounts.
- **medium** Public sub-processor list and DPA template: internal only (DATA_PROTECTION.md:60). Neon region unconfirmed (line 61). Mistral AI receives schedule content; disclose it in `/privacy`.
- **medium** Status page: the `/status` route is the shop-floor screen, not a service status page. The runbook names an external uptime monitor without provider or URL.
- **medium** No staging or release process doc (preview vs production env vars, who approves migrations).
- **low** `.env.example` may still hold `VITE_DATABASE_URL` / `VITE_AWS_*` (M13). Not read here by rule; check by hand.
- **low** `/terms` and `/privacy` routes exist; confirm they match the product (trial, no billing, GDPR requests by email only, B8).

## Counts
blocker 0, high 9, medium 12, low 7.
