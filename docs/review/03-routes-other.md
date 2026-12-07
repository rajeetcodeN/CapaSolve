# Review 03: other routes (src/routes)

Scope: pivot, orders, analytics, settings, kiosk, machines, documentation, index, signup, pricing, gantt, shifts, __root, login, contact, reset-password, api-reference, auth.callback, forgot-password, about, security, terms, privacy, support. Read-only review. Paths are relative to `capasolve/src/routes/`. Line numbers are from the current working tree.

Not re-reported (already known): store cloud save omits machines/setup matrix/materials, no auto-load on login, last-write-wins, contact form fake, no billing (everyone on free trial), no role-change endpoint, no GDPR delete/export.

Note on the trial: `lib/plan-limits.ts` gives the FREE plan 50 orders, 4 machines, no Excel export, no custom shifts, no API keys. No server code enforces a 30-day trial end (grep for trial/expires finds only the session expiry). Copy that says "30-day trial", "Save 20%", "upgrade", "Growth Pro" or "Enterprise plan" therefore describes a model that does not exist yet.

## Summary

| File | Lines | Blocker | High | Med | Low | Verdict |
|---|---|---|---|---|---|---|
| machines.tsx | 612 | 1 | 1 | 3 | 1 | Fake "add workstation" and global maintenance bug. Fix before launch. |
| shifts.tsx | 311 | 1 | 0 | 2 | 1 | Whole page is local state with seeded fake data. Hide or wire up. |
| settings.tsx | 724 | 0 | 3 | 3 | 1 | Fake feedback send and invented health numbers. |
| kiosk.tsx | 682 | 0 | 3 | 3 | 2 | "Synced" and "lock" are not real. |
| analytics.tsx | 921 | 0 | 2 | 3 | 1 | Several charts show invented numbers as real. |
| orders.tsx | 1125 | 0 | 1 | 3 | 1 | No confirm on destructive actions, false "Stock Ready". |
| pivot.tsx | 1494 | 0 | 0 | 3 | 2 | Works, but hard-coded 14 h day. |
| gantt.tsx | 320 | 0 | 0 | 2 | 1 | Andon auto-resolve can overwrite manual edits. |
| pricing.tsx | 338 | 0 | 3 | 3 | 2 | Billing copy and dead plan code. Rewrite for free trial. |
| api-reference.tsx | 183 | 0 | 1 | 1 | 0 | "Enterprise plan" gate contradicts free trial. |
| documentation.tsx | 482 | 0 | 1 | 3 | 1 | Some feature claims unverified, "AI" claims. |
| index.tsx | 419 | 0 | 1 | 4 | 2 | "Try the demo" leads to login, fake mockup stats. |
| signup.tsx | 386 | 0 | 2 | 3 | 1 | No terms consent, invite lost on email verification. |
| login.tsx | 226 | 0 | 0 | 2 | 2 | Clean. No open redirect. |
| forgot-password.tsx | 148 | 0 | 0 | 1 | 1 | Fine. |
| reset-password.tsx | 190 | 0 | 0 | 3 | 1 | Token in URL, form shown without token. |
| auth.callback.tsx | 179 | 0 | 0 | 3 | 1 | Wrong layout, invite failure silent. |
| __root.tsx | 246 | 0 | 0 | 4 | 1 | SEO and lang gaps. |
| contact.tsx | 215 | 0 | 0 | 2 | 0 | Fake form already known. Extra claims only. |
| security.tsx | 117 | 0 | 2 | 2 | 0 | Role names wrong, compliance claims unverifiable. |
| terms.tsx | 92 | 0 | 2 | 2 | 0 | Beta text, GDPR promise with no mechanism. |
| privacy.tsx | 80 | 0 | 2 | 2 | 1 | Too thin for GDPR. Literal `**` shown. |
| about.tsx | 142 | 0 | 0 | 1 | 1 | Mostly honest. |
| support.tsx | 67 | 0 | 0 | 2 | 0 | No SLA claims. Thin. |
| **Total** | | **2** | **24** | **60** | **24** | |

Cross-cutting items:
- Roles in the app are ADMIN, DEVELOPER, GUEST (`lib/permissions.ts:3`). Pricing and index use these. Security uses Admin, Planner, Operator. Fix security.
- Role checks on orders, settings and kiosk are client-side only (`role` from the Zustand store). They stop honest users, not a determined one. Server calls must enforce roles (assumed done in `*.server.ts`, not in scope).
- No `sitemap.xml` exists although `public/robots.txt:30` points to `https://capasolve.com/sitemap.xml`. Domain is unverified.
- Em dashes: only gantt.tsx (1) and settings.tsx (1), both in code comments. German copy is mostly translated; English-only pages ignore the language toggle (index, about, security, terms, privacy, support, documentation, api-reference, pricing table).

---

## machines.tsx (612 lines)

Purpose: list workstations and groups, plan maintenance, breakdown re-route.

- BLOCKER, 231-238: "Add Workstation" form only shows a success toast ("Added workstation X"), closes and clears. Nothing is written to the store. The user believes a machine exists. Scenario: add machine 603013, toast says added, table unchanged, orders cannot use it.
- HIGH, 176-186 and 188: "Plan Maintenance" for one machine calls `setDailyCapacity(date, {setter:0, process:0, isHoliday:true})`. That blocks the whole plant for those days, not the selected machine. Toast says "downtime days for <machine>". Scenario: plan 2 days on one lathe, every machine stops scheduling those days. The note field `maintNote` (97, 490) is never stored.
- MED, 95-96: default maintenance dates 2026-06-10 to 06-12 are in the past (today is 2026-12-02), so the default is a no-op.
- MED, 182 and 184: `toISOString()` on a local Date shifts the day in UTC+ time zones (Germany): a local-midnight start becomes the previous day. Wrong days get blocked.
- MED, 348 and 417: "All Lines Operational" and per-row "Operational" are hard-coded. Breakdown (re-route) never changes machine status, and re-route moves operations without marking the machine down, so the solver can send work back to it on the next run.
- MED, 122-146: re-route only changes `machineId` on steps. The broken machine stays usable. Toast promises "re-solved" but gives no result summary.
- LOW, 58: title "Workstation & Machine Management | CapaSolve SaaS" differs in style from other titles.
- Dead/slop: `Machine Maintenance Status` card; comment "// 1. Streamlined Header" appears in many files and adds nothing. No aria-labels on icon-only buttons.

## shifts.tsx (311 lines)

Purpose: shift rosters and maintenance blocks.

- BLOCKER, 375-400, 425-426, 434-454: the entire page is local `useState`. Shift profiles are fixed constants, maintenance blocks are never sent to the store or server, and the seeded blocks (402-417, machines 603011/605001 in Aug 2026) are fake data shown as real, in the past. No other file imports this state. Copy at 520 says "Solver automatically re-routes jobs around maintenance windows": false. Success toast at 448 ("Scheduled maintenance block") reads as saved. Reload loses everything. Fix: remove the route and nav entry, or wire it to the store and solver.
- MED, 419-421: no `head()`, so the page inherits the root title and description (duplicate meta).
- MED, 429: default machine "603011" and date "2026-08-20" are hard-coded sample values.
- LOW: `ShiftProfile` and `MaintenanceBlock` exported from a route file but unused elsewhere (dead).
- This page also conflicts with `plan-limits` (`allowCustomShifts:false` on FREE): copy never mentions it.

## settings.tsx (724 lines)

Purpose: profile, team, API keys, cloud sync, JSON backup, setup matrix, about, feedback.

- HIGH, 189-197: "Send Feedback" shows "Your feedback has been sent to Digital Biz Tech" and clears the box. Nothing is sent. Fake. Wire to a server fn or use a mailto.
- HIGH, 353, 650-653, 671-674: static "Database Connected", "Row-Level Security (RLS) Active / SECURE" and "System Node Health 99.98%". None is measured. The uptime number is an invented claim. Remove or back with `/api/health`.
- HIGH, 160-183: profile save updates the local user first, then the server call. A failure is only `console.warn`ed and the user still gets "profile updated successfully". Local-only change that looks saved.
- MED, 220 and 462-585: the setup matrix UI is rendered twice (`<SetupMatrixConfig />` and an inline copy). Pick one. (Setup matrix not being in cloud save is already known.)
- MED, 150, 260: fallbacks "Factory Operator" and "user@factory.com" display fake identity data.
- MED, 359-364, 375-380, 101-104: role gate is client-side only (see cross-cutting).
- LOW, 412: label "Ops". 
- Role label 276 "Administrator (Full Plant Access)" is fine. No plan or billing copy found here.
- Meta: title and description fine.

## kiosk.tsx (682 lines)

Purpose: touch screen for operators to start, hold, log scrap and complete steps.

- HIGH, 231: badge "ONLINE • SYNCED" is static. `updateStepExecutionStatus` (store.ts:876) changes local persisted (localStorage) state on that tablet only. A second tablet or the planner never sees it, and reload on another device loses it. Operators think the floor is synced. Remove the badge or sync via a server fn.
- HIGH, 186-199, 246, 214-217: the PIN "lock" only disables the machine dropdown. Start, Pause, Complete, scrap and the "Exit Kiosk" link stay usable while "locked". PIN lives in tab memory and resets on reload. It does nothing.
- HIGH, 362-363: shows "Material Stock In Bin" for any SKU not in the inventory list, because `checkMaterialReadiness` returns READY for unknown SKUs (store.ts:594-601). False assurance to operators.
- MED, 350 and 387: fallbacks "100-024-830.01-00" and "2026-08-01" show fake part and due date. The field is labelled "Target Due Date" but shows `sopStartDate` (start date).
- MED, 77-83 and 51: shift names and hours (06-13, 13-20, "Off-Shift Maintenance") are hard-coded, not read from capacity settings.
- MED, no role check: a GUEST (view only) can start and complete jobs.
- LOW, 175: `x === "IN_PROGRESS" ? "IN_PROGRESS" : "IN_PROGRESS"` is dead logic. `handleComplete` (165) sets completed qty to order qty, hiding the real count.
- LOW: no `aria-label` on large icon buttons. Kiosk is auth-gated (not public), fine.
- Meta: title and description fine ("Touch-optimized Shop Floor Operator Workstation Kiosk" is buzzy).

## analytics.tsx (921 lines)

Purpose: OEE, capacity trends, changeover waste, scrap pareto.

- HIGH, 372: scrap Pareto invents data. When a category has 0 scrap, `pieces` becomes 4 (setup), 3 (dimension) or 1 (others). Chart and "Defect Pieces" show scrap that never happened. The card header "Total Scrap" (861) uses the real number, so they disagree.
- HIGH, 322-324, 797-798: changeover waste "frequency" is invented (`max(1, min(matchCount,8) or 2)`) and cost uses a fixed "EUR 85/hr standard shop rate" (the landing page uses USD 50/hr). Presented as a measured leaderboard.
- MED, 138 and 105-106: "OEE" per machine is just allocated minutes over days x 14 h (a utilisation number), labelled OEE. The 14 h day (6 to 20) ignores the configured shifts. Also 840 min in 215-216.
- MED, 98-100: with no slots it uses fixed dates 2026-06-01 to 06-05 and shows charts for them.
- MED, 253-256, 265, 276-278: availability is clamped to min 10, units default to 1000 if no orders, performance is `completed/(units*0.45)` clamped to 20-98, baseline P and Q default to 100%. Header says "True Industrial OEE" (236) and bands "World Class Tier" at 85 (461-470). Misleading.
- MED, 397-407: "Simulate Floor Progress" button changes execution status of the first 5 real steps to completed or in-progress (store.ts:962+) with no confirm or demo-data label, and no role check. In a real tenant this corrupts live status.
- LOW: copy like "Industrial OEE Performance Scorecard" and "Shop Floor Factory OEE" is padded. Meta description generic.

## orders.tsx (1125 lines)

Purpose: order and step tables, CSV import, priorities, job traveler.

- HIGH, 374 and 358: "Clear All" runs immediately with no confirm; "Reset" reloads factory seed data and overwrites current orders with no confirm. One mis-click wipes the plan. Delete order (940) has no confirm or undo either.
- MED, 821, 362-363: "Stock Ready" badge is shown for every order whose SKU is not in inventory (store.ts:594-601 returns READY with `available = requiredQty * 2`). Also substring matching (589-591) with an empty SKU matches the first inventory item. Materials are not cloud-saved (known), so after reload most orders show READY.
- MED, 322-326 and others: role checks only client side. Failed import shows generic message; the row-level parse error is only `console.error`.
- MED, 735-743: "SAP COOIS sample data" / "Load SAP Demo Data" button label mixes brand terms; clicking it loads the factory seed into a tenant that may hold real data (no confirm).
- LOW, 416: copy says "from CSV and ERP sources"; there is no ERP import in the UI (REST API only, and gated to Enterprise).
- LOW: `&times;` text button for delete has `title` but no `aria-label`.
- Meta: fine, a bit short.

## pivot.tsx (1494 lines)

Purpose: three pivot grids (start time, daily load, raw SOP load) with filters.

- MED, 200-205, 222, 236, 262: daily utilisation is divided by a hard-coded 840 minutes (14 h). Ignores real shift setup, so percentages are wrong if the plant runs 8 h or 24 h.
- MED, 79-83: effect auto-runs `runScheduler()` when processes exist but slots are empty. If the solver yields no slots (e.g. all steps unschedulable) the effect does not loop (deps are lengths) but the page stays on the "generate a schedule" message with no reason shown.
- MED, 44-56: date and time formatting use local time, and 129-135 keys cells by `scheduledStart`; two steps on the same machine with the same start overwrite each other in the matrix.
- LOW, 22-35: no export or print of the grid. Description meta is generic ("Manufacturing scheduling load pivot grid.").
- LOW: unused `runScheduler` destructure (60) and `Settings2`/`Clock` icons likely unused (dead imports, not verified by lint).

## gantt.tsx (320 lines)

Purpose: Gantt page with Andon (wall display) mode.

- MED, 65-71: in Andon mode a 60 s timer calls `store.runScheduler()` automatically. This re-solves the whole plan and can undo manual drag edits on the Gantt. Not documented on screen.
- MED, 50-89: the effect depends on `store` (whole Zustand state object from `useAppStore()` without a selector), so it tears down and recreates the interval on every store change. During active solves the countdown can reset repeatedly.
- LOW, 146-148, 211-213: "Live Broadcast" and "Live Horizon" labels imply real-time data; the data is local state.
- Meta present. One em dash in a comment (line 303).

## pricing.tsx (338 lines)

Purpose: plans page. Needs rewrite for "everyone is on a free trial".

- HIGH, 43-47, 96-97, 31, 46-47: "Simple, Tailored Pricing", "Flexible subscription plans", "Monthly Billing", "Annual Billing (Save 20%)". `billingInterval` state (31) is never used in the UI. There is no billing. Remove.
- HIGH, 53-57, 85-90, 137-141: "Growth Pro" copy and FAQ about "switch plans, configure billing", "paid seats", "How is the Growth Pro plan priced?" (a2 says contact for quote). The Growth Pro card is not rendered (only Free and Enterprise cards at 168-235), so this is dead copy, but the FAQ (a1, a2) is visible and talks about paid seats and plans.
- HIGH, 48-52, 99-102, 195-196, 251-253: "Free Trial ... for 30 days". No server enforcement of 30 days exists. Either enforce it or reword ("free during early access").
- MED, 229-233, 332-335: "Enterprise / Contact Sales" and the "Request a quote" banner link to `/signup`, not to `/contact`. Visitors who want a quote are sent to create an account.
- MED, 239-283: comparison table says Free has "Neon cloud sync: No" and "API integrations: No". Cloud save works for FREE tenants in the app (plan-limits allow it). The table does not show real limits (50 orders, 4 machines, no Excel export) and shows "Developer seats 1 Dev" and "Basic limits" and "1 Constraint" (72, 262) which cannot be verified. "Dedicated deployment ... Yes (SLA active)" (278) and "24/7 Priority support" (77) are unverifiable promises.
- MED, 324: "more than 50 machines" threshold has no relation to plan limits (FREE 4, PRO 20, ENTERPRISE 500).
- LOW, 63, 114: "Most Popular" string unused.
- LOW, 19-23: title "Pricing Tiers", description "Select a plan tailored to your factory..." implies purchasable plans. Also text object mixes hard-coded English table (not translated).
- AI slop: "Simple, Tailored Pricing", "designed to scale", "tailored to your scale".

## api-reference.tsx (183 lines)

Purpose: REST API docs.

- HIGH, 81-82 (source lines 563-564): "Available on the Enterprise plan." Under a free-trial-for-everyone model, no user can use the API (`allowApiKeyAccess:false` on FREE, even PRO). Either enable API keys for the trial or state "not available during the trial". Settings has an ApiKeysManager that will then error with "API access is available on the Enterprise plan" (account.server.ts:338).
- MED, 158 (source 640): "Order and machine counts are limited by your plan" refers to plans that are not visible anywhere.
- Checked: rate limit 100 per minute matches security.tsx; endpoint list matches `docs/openapi.yaml` rule (not diffed in this pass). Example uses `YOUR-DOMAIN` placeholder, fine. Meta fine. Page is public and also in `isMarketing` list.

## documentation.tsx (482 lines)

Purpose: product docs.

- HIGH, 357-403 (section 5 and 397-400): "AI What-If ... isolated What-If branches ... never modified unless an Admin explicitly clicks 'Promote to Live Plan'." The button text "Promote to Live Plan" does not exist anywhere in `src` (grep finds only this line). Safety guarantee is false as written. Verify the sandbox before keeping it.
- MED, 42, 362, 29: "AI" and "digital twin" (294) labels. The solver is described as "deterministic" (229). Marketing and docs both use "AI" loosely; the sandbox may call an LLM (ai-service.ts), but docs do not say what data leaves the tenant.
- MED, 347-348: "Operators click 'Log Progress'... recalculates downstream start dates immediately." Kiosk uses "+N" and "COMPLETE" buttons, not "Log Progress"; no recalc seen in kiosk code.
- MED, 425, 432: targets "Utilization >= 85%" and "OTD >= 95%" stated as product targets; the app has no setting for them.
- LOW, 57: "v0.1 Beta" badge, matches terms "Beta". Typo "discreet manufacturing operation" for "discrete" (line 100). Meta description "Comprehensive engineering documentation" is slop.
- Accessibility: Quick-jump anchors fine. No skip link.

## index.tsx (419 lines)

Purpose: landing page.

- HIGH, 137 and 390 (source 383, 636): "Try the demo" links to `/dashboard`. `/dashboard` is not public, so a visitor is bounced to `/login`. Misleading CTA. Either build a demo or rename.
- MED, 28 (source 274): meta description "maximize OEE with AI-powered constraint scheduling". Docs call the solver deterministic; "AI-powered" is not accurate for the solver and "maximize OEE" is a result claim.
- MED, 230-232 (source 476-478): mockup status bar "Optimal Capacity Load Balanced" and "OEE Target: 88.4%" are static decoration. Mockup shows "603012", German "Rüst" labels. Acceptable as illustration but should say "illustrative".
- MED, 145 (source 391) "No credit card" and 149 "30-day free trial": 30 days is not enforced (see top).
- MED, 61-62, 76-77 (source 307-346): `copy = {en: ...}` only. `language` only changes the ROI currency symbol, so German users see an English landing page with a euro sign. Currency swap changes the symbol without conversion.
- LOW, 57-58: ROI calculator is a made-up formula (2.2 h per machine, 1.8 h per operator, USD 50). It carries an honest disclaimer. Keep the disclaimer, remove "Estimated yearly savings" wording if possible.
- LOW, 41-48 (source 287-295): `href.includes("features")` scroll trigger is loose.
- Meta: title unique; description differs from root (good).

## signup.tsx (386 lines)

Purpose: email and Google sign up, invitation flow.

- HIGH: there is no checkbox or link to Terms and Privacy anywhere in the form (grep: no `/terms` or `/privacy`). No consent evidence for a SaaS offered in the EU.
- HIGH, 112-121: when Neon Auth requires email verification (no session), the code toasts "verify your email" and navigates to `/login`. The invitation token is dropped. After verifying and signing in, `syncUserSession(true)` (login.tsx:58) has no company or invite, so the invited user gets a fresh organisation instead of joining the inviting one. (Google path keeps the token in the callback URL, auth.callback.tsx:54.)
- MED, 49, 304-307: "Estimated Machines" is collected but never used or sent. Local-only field.
- MED, 94 and 256-264: no minimum password length or rules on sign up (reset-password requires 6 and the server may differ). Inconsistent.
- MED, 154: toast "Your 30-day trial for X is active" (see trial note). Line 189 "Get 30 days of free scheduling trial".
- MED, 128-130: if accepting the invite fails, the user still continues into `syncUserSession` and may get a new org created silently.
- LOW, 278: placeholder "e.g. Tesla Giga Berlin" uses a real company name. Remove.
- Meta: title "Start Free Trial | CapaSolve" fine. Label asterisks and `select` has a label; ok.
- No open redirect: no `redirect` param is read. Invite token read from query (query is not logged by the app, but ends up in browser history and Referer; acceptable for one-time tokens if they are single use).

## login.tsx (226 lines)

Purpose: email password and Google sign in.

- MED, 47: error shown is the Neon Auth message, or "Authentication failed. Invalid email or password." Good, but if the message is "User not found" vs "Invalid password" it would enable account enumeration. Check the proxy returns one message.
- MED, 38-41 and root 113-117: logged-in users are redirected twice (root `beforeLoad` and component effect). Harmless. No `redirect` param support: after the session expires the user always lands on `/dashboard`, not where they were. No open redirect risk since there is no param.
- LOW, 130-133 vs 157: label "Social Sign-In Mockups" (comment line 150ish) says mockups but Google button is real (dead comment).
- LOW, 46, 52 and similar: English toasts not translated when language is de. Show/hide password button (143-150) lacks `aria-label`.
- Meta: description "Access your CapaSolve SaaS manufacturing dashboard" is dull but fine.
- Token handling: password not stored; session via cookie through `/api/auth` proxy. No token in URL.

## forgot-password.tsx (148 lines)

- MED, 42-50, 87: the success view prints the email back and says it was sent for any address. Good if the API always returns OK for unknown emails (no enumeration). Needs confirming that `/api/auth/request-password-reset` returns the same response for unknown users. The success text "instructions to ${email}" is fine.
- LOW, 46-47: exclamation marks ("Password reset link sent!", "Recovery Email Sent!"). English-only error fallbacks.
- `redirectTo` (auth-service.ts:76-77) built from `window.location.origin`; the auth server must whitelist it (trusted origins), otherwise an attacker page cannot get a link for another origin. Not verified here.

## reset-password.tsx (190 lines)

- MED, 14-16 and 30-34: reset token is read from `?token=` in the URL and sent in the POST body. A token in the URL ends up in browser history and logs. The `email` search param (16) is declared but never used. Remove it.
- MED, 105-120 and 121+: when no token is present, a warning is shown but the full form is still rendered and submittable. Submit then fails with a server error. Disable the form when `!token`.
- MED, 51 and signup: min 6 characters is weak; no check against common passwords; differs from sign up (none).
- LOW, 72-73: "Password updated successfully!" with exclamation; user is not signed in afterwards (fine).
- Meta: title "Set New Password"; page is in robots Disallow (good).

## auth.callback.tsx (179 lines)

- MED, root `__root.tsx:208-223`: `/auth/callback` is not in the `isMarketing` list, so the callback renders inside the lazy `AppLayout` shell (sidebar, header) before the user is authenticated. Add it to a bare layout.
- MED, 56-62: invitation accept failure is only `console.warn`; the user continues into the app and gets a new workspace without being told the invite failed.
- MED, 42-44: provider error text (`error_description` from the URL) is shown as text. It is escaped by React, so no XSS, but arbitrary attacker-supplied text can be displayed in a trusted looking page (content spoofing). Show a fixed message.
- LOW, 99-111: all text English-only; "Signed In Successfully!" exclamation; error line says "Google account" even for other failures. `noindex` not set (robots does not disallow `/auth/callback`).
- Redirect: always goes to `/dashboard`; no param, no open redirect.

## __root.tsx (246 lines)

- MED, 119-139: `og:image` is the relative `/digitalbiz_Logo.jpg` (must be absolute for scrapers), it is the company logo not a product image, and there is no `og:url`, no canonical link and no `twitter:title/description`. Root title and description are used by every page that lacks its own (shifts, dashboard etc.).
- MED, 126-127 and 133-134: description "Full-stack Finite Capacity Scheduling, ERP Data Cleaning & Shop Floor Execution MES platform." is buzzword stuffing and over-claims "MES" and "ERP". Differs from index description.
- MED, 164: `<html lang="en">` is fixed although the UI can switch to German.
- MED, 86-117 and 183-192: the guard is duplicated (`beforeLoad` and an effect) and has no return-to target. SSR renders the protected page markup before the client check (flash of app shell for logged-out users).
- MED, 208-223: `isMarketing` duplicates `PUBLIC_ROUTES` (`lib/auth-guard.ts:28`) and is out of sync (`/auth/callback`).
- LOW, 129: `author` "CapaSolve Team". `console.error(error)` in ErrorComponent (51) prints raw errors in prod (monitoring is separate). Error page text is plain and ok.

## contact.tsx (215 lines)

Fake submit is already known. Additional:
- MED, 83 (source 748): "Response within 12 hours" and 103 (source 768): "Mon - Fri, 9am - 5pm EST" are unverifiable promises, and given the form discards messages the response promise is false. EST label is wrong in summer (EDT).
- MED, 62 (source 727): "questions about ... enterprise pricing": the en subtitle and de subtitle differ in meaning.
- Meta fine. Labels exist. Messages in toast use exclamation.

## security.tsx (117 lines)

- HIGH, 73-74: "Roles (Admin, Planner, Operator)". Real roles are Admin, Developer, Guest. Fix.
- HIGH, 8 and 44: title "Security and Compliance" with no actual compliance content (no SOC 2, ISO 27001, GDPR statements). That is honest in body, but the title and heading promise compliance. Rename to "Security". Do not add compliance claims you cannot evidence.
- MED, 63-66, 86-88: RLS "enabled on all tenant tables", "Neon object storage" and "point-in-time restore" are stated as facts. Migration 0003 exists but the claim of "all tables" needs a check per table; PITR depends on the Neon plan and retention window (state the window or drop the line). Object storage use is only seen in `lib/storage.ts`.
- MED, 94-99: "dependencies are audited ... on every change" is true for CI (`npm audit --omit=dev --audit-level=high`, ci.yml:42) but only blocks on high. Say "high severity".
- Good: 192-bit key, SHA-256 hash, 100/min match code and api-reference. Vulnerability contact `security@digitalbiz.tech` is listed; confirm the mailbox exists. No `security.txt`.

## terms.tsx (92 lines)

- HIGH, 28-29 and 8: "Effective Date: March 2026", "Beta Agreement", and section 1 says users agree "to test" the solver. For paying or trial users this is not a real service agreement: no governing law, no contact entity, no acceptable use, no termination, no warranty disclaimer, no trial terms. Needs real legal text.
- HIGH, 82-84: "You may request complete deletion ... in compliance with GDPR." There is no deletion mechanism (known), and no contact to send the request to. A promise the product cannot keep.
- MED, 56-58: "do not ... use your proprietary production schedules to train public models" and "strictly isolated ... via Row-Level Security" are unverifiable promises. The AI features (ai-service.ts) send data to an LLM provider; terms and privacy do not name it.
- MED, 71-72: "not liable for operational downtime" is a blanket exclusion that may be unenforceable in the EU.
- Meta fine. No link back to privacy.

## privacy.tsx (80 lines)

- HIGH, entire page: lacks what GDPR Art. 13 needs: controller identity and contact, legal basis, retention, recipients and sub-processors (Neon, Vercel, Google sign-in, the AI provider), international transfers, user rights, how to complain, cookie details. The site offers German UI, so EU users are expected.
- HIGH, 47-49: lists "passwords" as data collected; say they are handled by Neon Auth and stored hashed.
- MED, 34-35: literal `**Digital Biz Tech**` is rendered with the asterisks (Markdown inside JSX).
- MED, 68-72: "stored securely ... strictly isolated" is a repeat of the RLS claim with no evidence. Mentions "S3-compatible cloud storage buckets" while the app uses Neon storage.
- LOW, 23: "Last Updated: July 23, 2026" is a fixed date that may not match real edits. Meta description is generic.

## about.tsx (142 lines)

- MED, 115-118: "each company only reads and writes its own rows" is a fair claim and links to security. Keep consistent with security fixes.
- LOW, 11, 45-47: company address, phone and email are presented as facts. Confirm they are current. Logo alt text is fine. No customer or certification claims (good). Copy is plain, no slop.

## support.tsx (67 lines)

- MED, 22-25 and 41: "Support Portal" is just a mailto to `info@digitalbiz.tech` plus a link to the (fake) contact form. No portal, no status page, no response time. Rename "Support".
- MED, 9-10: description "Get help from the CapaSolve support team." generic; no docs links or FAQ.
- Fine otherwise; no false SLA claims.

---

## Top actions (blocker and high)

1. machines.tsx:231 fake add. 2. shifts.tsx whole page fake. 3. machines.tsx:183 maintenance blocks the whole plant. 4. settings.tsx:189 fake feedback; settings.tsx:671 invented 99.98% health. 5. kiosk.tsx:231 fake "SYNCED", 186 fake lock, 362 false stock claim. 6. analytics.tsx:372 and 322 invented numbers. 7. orders.tsx:374 no confirm on Clear All. 8. pricing.tsx billing, Growth Pro, 30-day copy. 9. api-reference.tsx:81 Enterprise-only. 10. signup.tsx consent and lost invitation. 11. security.tsx:73 wrong roles; terms and privacy legal gaps. 12. documentation.tsx:397 "Promote to Live Plan" does not exist; index "Try the demo" goes to login.
