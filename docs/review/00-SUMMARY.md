# CapaSolve: file-by-file production review (2 Dec 2026)

Every source file (160 files, about 48k lines), plus config, CI and docs, was reviewed in 5 parts. Detailed per-file findings:

| Part | Report | Blocker | High | Medium | Low |
|---|---|---|---|---|---|
| Server and data code (`src/lib`, API, migrations) | [01-lib-server.md](01-lib-server.md) | 0 | 11 | ~45 | ~30 |
| Large app pages (capacity, monthly, sandbox, status, dashboard) | [02-app-routes-large.md](02-app-routes-large.md) | 4 | 22 | 38 | 28 |
| Other pages (marketing, auth, settings, legal, kiosk...) | [03-routes-other.md](03-routes-other.md) | 2 | 24 | 60 | 24 |
| Components (Gantt, modals, import/export) | [04-components.md](04-components.md) | 0 | 3 | 15 | ~20 |
| Config, CI, service worker, tests, docs | [05-config-ci-docs.md](05-config-ci-docs.md) | 0 | 9 | 12 | 7 |
| Beta audit (tracker section 12) | `../PRODUCTION_READINESS_NOV_2026.md` | 4 | — | — | — |

Decision: **all users are on the free trial for now** (no billing). Paid-plan copy is treated as wrong.

Each blocker and high finding listed below was checked against the code by the main session, except items marked (reviewer).

---

## 1. Blockers (must fix before any real user)

### Security
| # | Finding | Where |
|---|---|---|
| S1 | **Stored XSS** in the monthly print report: order id, material and delay reason from CSV are `document.write`-n unescaped into a same-origin window. A shared schedule spreads it to the whole org. | `routes/monthly.tsx:281-495` |
| S2 | **Logout leaves all data in the browser.** Orders, machines and materials stay in localStorage. The next user on the same PC sees them, and Save writes them into their org. | `lib/auth-service.ts:7-11`, `store.ts:1515` |
| S3 | **CSV/Excel formula injection** in exports (`=HYPERLINK(...)` runs in Excel). | `components/ExportButton.tsx:48`, setup-matrix export |
| S4 | The session token lives in localStorage and CSP is report-only with `unsafe-inline`, so any XSS = account takeover. Fixing S1 is the urgent part; enforcing CSP is the follow-up. | `lib/neon-auth.ts:60`, `server.ts:43` |
| S5 | Solver has no limits: `Infinity` or huge durations from CSV/API hang the tab or exhaust server memory. | `lib/scheduler.ts:494`, `csvParser.ts:143` |
| S6 | The service worker serves a cached `/` forever (never updated) and returns that HTML when any API GET fails. | `public/sw.js:24-36` |

### Data loss
| # | Finding | Where |
|---|---|---|
| D1 | Cloud save omits machines, groups, setup matrix and materials. | `store.ts:1343` |
| D2 | No auto-load after login. | `loadFromCloud` callers |
| D3 | Last-write-wins, no version check; no unique `schedules(org_id)`; `updated_at` never bumped. | `sync.server.ts`, `neon.ts:131` |
| D4 | Destructive actions without confirmation: Clear All, Reset, Load, Delete order, Simulate Progress, Release All (resets done steps), Reset workspace, preset load, DataCleaning import (overwrites machines). | `orders.tsx:358,374,940`, `dashboard.tsx:1083-1106`, `DataCleaningHub.tsx:437,497`, `ExampleDatasetsModal.tsx:95` |
| D5 | Creating a work order with an existing ID silently overwrites that order. | `CreateWorkOrderModal.tsx:171` |

### Fake features (say "done" but do nothing)
| # | Finding | Where |
|---|---|---|
| F1 | Contact form drops messages. | `contact.tsx:37` |
| F2 | Settings "feedback sent" drops messages. | `settings.tsx:189` |
| F3 | "Add Workstation" adds nothing. | `machines.tsx:231` |
| F4 | Shifts and Maintenance page is local mock data; the solver never sees it. | `shifts.tsx` |
| F5 | Status "Import CSV" parses and throws the data away. | `status.tsx:658` |
| F6 | Sandbox: fabricated baseline KPIs, "Confidence 94.2%", "12,408 scenarios", Commit/Promote mostly no-ops. | `sandbox.tsx:96-116,458-499,1783` |

---

## 2. High: false information shown to users
- Static status badges: "99.98% node health", "Database Connected", "RLS Active" (`settings.tsx:353,650,671`), "AI Engine Connected" (`dashboard.tsx:874`), kiosk "ONLINE • SYNCED" (`kiosk.tsx:231`).
- Invented numbers: analytics scrap Pareto adds 4/3/1 pieces (`analytics.tsx:372`); changeover frequency and EUR 85/h (`:322`); OTD invents due dates and shows 100% before any schedule exists (`dashboard.tsx:200-239`); hardcoded "3 conflicts" (`:293`); monthly "Planned SOP" and delay reasons are guesses (`monthly.tsx:625`); status invents material, due date and time windows (`status.tsx:238-257,1480`).
- "AI" that is not AI: Data Cleaning "AI Co-pilot" is keyword matching plus a fake 1 s delay (`DataCleaningHub.tsx:403`). The AI analysis fallback shows sample-CSV "facts" (`ai-service.ts:206`). Sandbox "AI Recommendations" are static (`sandbox.tsx:1814`).
- Kiosk: the PIN lock only disables the machine dropdown (`kiosk.tsx:186`); "Material in bin" for unknown SKUs (`:362`).
- Settings profile save shows success even when it fails (`settings.tsx:160-183`).
- Hardcoded 2026-06/07 dates in all big pages; bad SOP dates fall back to 2026-06-01 (`scheduler.ts:80`).

## 3. High: free-trial and legal copy
- Pricing: "Save 20%" annual billing, paid seats, "switch plans / configure billing", Growth Pro (`pricing.tsx:31-90`). "FREE plan" badge for everyone (`AppLayout.tsx:496`).
- API keys "Enterprise plan only", so no trial user can use the API (`api-reference.tsx:81`, `ApiKeysManager.tsx:101`, `account.server.ts:335`). **Decision needed.**
- The 30-day trial is promised but not enforced (`index.tsx`, `signup.tsx:154,189`, `pricing.tsx:48`).
- Signup has no Terms/Privacy consent (`signup.tsx`).
- Privacy policy lacks GDPR Art. 13 content (controller, legal basis, retention, sub-processors, rights) and wrongly says "passwords" are collected (`privacy.tsx:47`). Literal `**` (`:35`).
- Terms: no governing law, entity or trial terms; promises deletion with no mechanism (`terms.tsx`).
- Security page lists roles "Admin, Planner, Operator" (real: Admin, Developer, Guest) (`security.tsx:73`).
- Docs describe Stripe and subscriptions as live (`DATA_PROTECTION.md`, `OPERATIONS_RUNBOOK.md:21`, `DATABASE.md:47`).
- "Try the demo" sends visitors to login (`index.tsx`).

## 4. High: correctness
- Capacity defaults 100 vs store 200: operator utilization doubled, false overload alarms (`capacity.tsx:272`).
- The full solver runs on every keystroke in capacity inputs; an empty field means 0 (`capacity.tsx:858`).
- The drawer moves a step to the selected calendar day instead of its own date (`capacity.tsx:2243,2294`).
- The server solver ignores setup-matrix rules (`schedules.server.ts:200`, `api/v1/schedule.ts:536`).
- The solver mutates its input, so manual-override setup time drifts on every run (`scheduler.ts:487`).
- Date formats disagree: the cleaner reads MM/DD, the scheduler reads DD/MM (`dataCleaner.ts:255`).
- Planning maintenance on one machine blocks the whole plant (`machines.tsx:183`).
- An invite token is lost when email verification is on, so the invited user gets a new org (`signup.tsx:112`). Multi-org users get the oldest org (`session.server.ts:123`).
- REST `/machines` and `/capacity` use tables the UI never reads; POST `/machines` always 404s for a new org (`api/v1/machines.ts:306`, `capacity.ts:187`).
- The status page resets the date on any order edit (`status.tsx:123`); "This week" is fixed to 27 Jul 2026 (`:510`).
- Sandbox: an LLM call on every simulation, no debounce (`sandbox.tsx:343`); a committed shortage permanently shrinks capacity.
- Plan limits are mostly unenforced, and the client falls back to an unlimited local solver (`store.ts:1115`).

## 5. High: ops, CI and tests
- `nitro` is a beta build in production, and CI has no built-server smoke test (`package.json:99`).
- No Node version pin (`engines`/`.nvmrc`), and no env validation at startup.
- No E2E on pull requests; signed-in specs skip silently; no migration check in CI.
- No tests for `sync.server.ts`, `account.server.ts` or RLS; the DB is fully mocked.
- The 8 MB save limit exceeds Vercel's ~4.5 MB request body limit (`sync.server.ts`).
- Server-fn errors return an HTML page and skip Sentry (`start.ts:5`); invite tokens are logged via Referer.
- RLS migration 0003 has no effect while the app connects as the table owner (known, path-to-9 item).

## 6. Medium/low (see part reports)
Performance (O(n²) loops, no virtualization, heavy Gantt drag), accessibility (drag-only Gantt, unlabeled buttons), dead code (billing-service, webhook-dispatcher, example.functions, config.server, ~200 lines of db-service stubs, AuthGuard, SkeletonLoaders, CreateOrderModal, LogWorkDoneModal), AI-style comments, huge files, robots.txt sitemap, manifest icons, unused deps.

---

## 7. Fix plan (batches of about 5, verified after each)

| Batch | Scope | Items |
|---|---|---|
| **E: security** | S1 XSS, S2 logout wipe, S3 CSV injection, S5 solver caps, S6 service worker | 5 |
| **F: data safety** | D1 full save, D2 auto-load, D3 version check + unique index migration, D4 confirmations, D5 duplicate IDs | 5 |
| **G: no fake features** | F1-F6: make real or hide/label "Coming soon"; remove static badges and invented numbers; label heuristics honestly | ~10 |
| **H: free trial + legal** | pricing/billing copy, API key access for trial (decision), signup consent, privacy and terms drafts (need legal review), security roles, docs | ~8 |
| **I: correctness** | capacity default, debounce, drawer date, server setup matrix, solver mutation, date format, maintenance scope, invite token, hardcoded dates | ~9 |
| **J: ops** | Node pin, env validation, payload limit, CI E2E on PR + smoke test, tests for sync/account, Sentry for server fns | ~6 |
| **K: cleanup** | dead code, performance, file splits, comment slop (old Batch D) | large |

Manual actions M1-M16 (tracker section 2) are still open, including rotating the DB password and running migrations.
