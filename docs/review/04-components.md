# Review 04: src/components

Scope: `src/components/*.tsx`, `modals/*`, `gantt/*`, quick pass over `ui/*`. Read-only review, no source edited.
Not re-reported (already known): cloud save omits machines/setup matrix/materials, no auto-load on login, Math.random order IDs, hardcoded notification center, invites send no email, free-trial-only.
Depth note: GanttTimelineView and DataCleaningHub were read by targeted sections and greps, not line by line. No browser run was done, so the print findings come from reading CSS and markup only.

No `dangerouslySetInnerHTML` outside `ui/chart.tsx`, no `window.open`, no `document.write`. All user text (order names, materials) is rendered through React, so no XSS was found in the print views.

## Summary

| File | Lines | Worst | Verdict |
|---|---|---|---|
| AppLayout.tsx | 583 | medium | OK. "FREE plan" badge shown to trial users; dev-only switchers are gated |
| ApiKeysManager.tsx | 179 | medium | OK. Paid-plan copy ("Enterprise plan") |
| AuthGuard.tsx | 73 | low | Dead component |
| CommandPalette.tsx | 223 | low | OK |
| CookieConsent.tsx | 65 | low | OK, choice is stored but never used |
| DataCleaningHub.tsx | 1892 | high | Fake "AI" console, destructive import and reset, unvirtualized grid |
| ErrorBoundary.tsx | 106 | low | OK |
| ExportButton.tsx | 153 | high | CSV injection |
| GanttTimelineView.tsx | 1964 | medium | Works; wrong toasts for guests, pointer-only drag, heavy render |
| InfoTooltip.tsx | 50 | low | OK |
| JobTravelerSheet.tsx | 260 | medium | Print probably includes the app shell, no dialog semantics |
| MarketingLayout.tsx | 358 | low | "AI-powered" copy, pricing link |
| NotificationCenter.tsx | 108 | low | Bell button has no label |
| OnboardingTour.tsx | 247 | medium | Visible "screenshot will be displayed here" placeholder |
| QuickOverviewPopover.tsx | 446 | low | Static help content, OK |
| SetupMatrixConfig.tsx | 393 | medium | CSV export may be unescaped, negative minutes |
| SkeletonLoaders.tsx | 78 | low | Dead component |
| ThemeProvider.tsx | 38 | low | OK |
| gantt/HourView.tsx | 183 | medium | Wrong order label |
| gantt/WeekView.tsx | 320 | low | Clickable td, not keyboard reachable |
| gantt/YearView.tsx | 159 | low | Same as WeekView |
| modals/CreateOrderModal.tsx | 301 | low | Dead component |
| modals/CreateStepModal.tsx | 194 | medium | Duplicate step IDs allowed, hardcoded default machine |
| modals/CreateWorkOrderModal.tsx | 517 | medium | Existing order silently overwritten |
| modals/ExampleDatasetsModal.tsx | 187 | medium | Replaces data without confirm |
| modals/HoldReasonModal.tsx | 192 | low | OK |
| modals/LogScrapModal.tsx | 222 | low | max not enforced |
| modals/LogWorkDoneModal.tsx | 195 | low | Dead component |
| modals/MaterialInventoryModal.tsx | 207 | medium | Duplicate SKU, no validation |
| ui/* (47 files) | n/a | low | Upstream shadcn, no real modifications found |

Counts: blocker 0, high 3 (ExportButton CSV injection; DataCleaningHub fake AI; DataCleaningHub destructive import), medium 15, low about 20.

## Dead components (verified by grep, no importers)

- `AuthGuard.tsx`: not imported anywhere. Client-side role check only.
- `SkeletonLoaders.tsx`: not imported.
- `modals/CreateOrderModal.tsx`: not imported (superseded by CreateWorkOrderModal).
- `modals/LogWorkDoneModal.tsx`: not imported.

## Per file

### AppLayout.tsx
Purpose: app shell, sidebar, header, user menu, sign out.
- medium, :496: shows "{plan} plan" (for example "FREE plan") to every user. All users are on a free trial, so this reads as a paid tier. Show "Trial" or hide it.
- low, :89, :161: "AI" badge on the What-If nav item and "AI Data Cleaning Hub" title (see DataCleaningHub, it is not AI).
- low, :129-139: sets non-standard CSS `zoom` on `document.body`; may skew drag and drop coordinates in some browsers.
- low, :337, :503, :470: icon-only buttons (mobile menu close, avatar menu) have no `aria-label`.
- OK: dev-only role and plan switchers are behind `import.meta.env.DEV`. Sign out clears user, org and role.

### ApiKeysManager.tsx
Purpose: admin creates and revokes REST API keys through server functions.
- medium, :101: "REST API access is available on the Enterprise plan." Paid-plan copy for a trial-only product.
- low, :60: `window.confirm` for revoke; inconsistent with dialogs elsewhere.
- OK: key shown once with copy button, rendered only for ADMIN (server must still enforce, not checked here).

### AuthGuard.tsx
Dead. Client-side role check only. Delete it or use it.

### CommandPalette.tsx
Purpose: Ctrl+K navigation and actions.
- low, :87-109: theme actions toast "Theme set to Light mode" etc. Noise.
- OK: role denial toasts are UX only; real enforcement must be server side.

### CookieConsent.tsx
- low: stores accepted or declined in localStorage but nothing reads it, so "Accept All" and "Essential Only" do the same thing. The choice is cosmetic.

### DataCleaningHub.tsx
Purpose: CSV upload, delimiter and column detection, validation, cleaning, import into the scheduler, analytics charts.
- high, :359-423 and :1392-1560: the "AI Co-pilot", "AI Reasoning Console" and "[AI CONSULT] Interpreting instruction prompt" are keyword heuristics. `runCustomPromptCleaning` (`lib/dataCleaner.ts:762`) checks `prompt.includes("assign")` style strings, and `runCustomInstructions` adds a fake 1 second `setTimeout` with a "thinking" spinner. A prompt that matches no keyword does nothing but still toasts "Instructions applied." Relabel as rules, remove the delay, report "no rule matched".
- high, :437-486: Import to scheduler overwrites `machines` and `machineGroups` in the store with one `mapped-group-1` built from the CSV resource column. Configured groups, names and capacities are dropped with no confirm.
- medium, :497-520: "Reset workspace" replaces machines with a hardcoded 4-machine demo set and reloads the seed CSV with no confirmation.
- medium, :210 and :1648: no file size or row cap on upload. The whole grid is rendered unvirtualized and each row runs `JSON.stringify(row) !== JSON.stringify(rawRows[idx])` on every render. A 20k-row CSV will freeze the tab.
- medium, :1650: "modified" highlight compares `rawRows[idx]` to `cleanedRows[idx]`; any cleaning step that removes or reorders rows shifts the highlight.
- low, :355: toast "Standard auto-cleaning completed! Resolved N formatting issues." Exclamation toast.
- low, :1416: label "AI Smart Heuristic Suggestions".
- low: around 14 narrating comments in the file (`// 1. Extract unique resource values...`).
- OK: role check before commit, Papa.parse for parsing, nothing rendered as HTML.

### ErrorBoundary.tsx
- low, :68-75: shows `error.name: message` and 300 chars of component stack to the end user. Show only in dev.
- OK: reports to logger, offers reload and dashboard.

### ExportButton.tsx
Purpose: Excel, CSV and print of the schedule.
- high, :48: `Papa.unparse(exportRows)` without `escapeFormulae: true`. `Process Text`, `Material` and `Order ID` come from imported CSVs. A cell such as `=HYPERLINK("http://evil","x")` is exported verbatim and Excel evaluates it when opened. Fix: `Papa.unparse(rows, { escapeFormulae: true })`.
- medium, :120-122: Print / Save PDF is bare `window.print()` of the whole page. No `@media print` rule exists in `src/` and AppLayout has no `print:hidden`, so the PDF likely contains the sidebar and header.
- low, :97-98: XLSX path uses `json_to_sheet`, which writes strings as text cells, so no formula risk is expected there (not verified by opening a file).
- low: date columns export "N/A" text when unscheduled.

### GanttTimelineView.tsx
Purpose: main Gantt with drag and drop rescheduling, filters, pins, process detail sheet, warnings.
- medium, :303-310 and :347-352: the `checkDev` wrapper returns undefined for GUEST after showing "Access Denied", but the caller still shows `toast.success` ("Server Optimization Complete in N ms", and the "rescheduled" toast). A guest sees a denial and then a success message.
- medium, :303-310: toast always says "Server Optimization Complete", but `store.runScheduler` silently falls back to the client solver when the server call fails (`store.ts` about :1130). Label is wrong in that case.
- medium, :1056-1066: blocks are `draggable` for every role (denied only on drop) and drag and drop is the only way to move a slot. No keyboard or touch path.
- medium, :930-1030, :972, :1251: each machine row renders `days x WORKING_HOURS_PER_DAY` droppable cells and runs `processes.filter(...)` per machine on every render, while drag hover updates state. With 30 days, 12 hours and 20 machines that is about 7k cells re-rendered per hover. No memoization or virtualization.
- medium, :1139-1153, :1892: toast "Pinned/saved current schedule!" but the pin is local state until a manual cloud save (and cloud save is partial). Looks saved, is not.
- low: about 30 inline `language === "de" ? ... : ...` ternaries instead of the translation table; exclamation toasts ("Pin aufgehoben!", "Reset to automatic scheduling!").
- low, :359: `p.status === "SCHEDULED" ? "PLANNED" : "PLANNED"` has identical branches.
- low: 1964 lines in one component.

### InfoTooltip.tsx
OK. Used in sandbox only.

### JobTravelerSheet.tsx
Purpose: printable shop-floor traveler.
- medium, :18, :43: prints via `window.print()` on top of the normal app. No print stylesheet hides the app shell, so the sheet likely prints after the sidebar and header (not verified in a browser).
- low, :43: overlay is a `fixed inset-0` div with no `role="dialog"`, no focus trap, no Escape to close.
- OK: all order and step fields are rendered as React text, no HTML injection.

### MarketingLayout.tsx
- low, :205: footer fallback copy "AI-powered constraint-based ... platform." The solver is not AI.
- low, :62-70: nav link to "Pricing" while everyone is on a free trial (check the pricing route in the routes review).
- low, :27: comment "Sticky Premium Glassmorphic Header" is slop.

### NotificationCenter.tsx
- low, :34: bell trigger is a bare `<button>` with no `aria-label`; unread count is not announced.
- Hardcoded content is already known.

### OnboardingTour.tsx
- medium, :183-192: every step shows a dashed box that says "Preview screenshot will be displayed here". Shipped placeholder.
- low, :86, :99: "Welcome to CapaSolve SaaS!" and "AI automatically cleans and maps your columns" (it is rules, not AI).
- low, :32-37: auto-opens 800 ms after load when `tourCompleted` is false; the flag lives in persisted local state, so it reopens after a storage clear.

### QuickOverviewPopover.tsx
Static help guide data and links. OK. Some filler wording ("executive production meetings").

### SetupMatrixConfig.tsx
- medium, :86-96: export uses `exportSetupMatrixRulesCSV()` from lib. If it joins strings without escaping (not checked in this pass), material patterns starting with `=`, `+`, `-` or `@` are exported raw. Check in the lib review.
- medium, :288: `setMins(parseInt(v) || 0)` allows negative values in the add form; the import path clamps at 0, the form does not. A negative changeover would shorten the schedule.
- low, :138: invalid minutes on import silently become 15, no warning.
- low, :74: toast "added to scheduler engine" although the rule is local until cloud save (setup matrix is not in cloud save, known).

### SkeletonLoaders.tsx
Dead.

### ThemeProvider.tsx
OK. Mounted in both AppLayout and MarketingLayout, harmless.

### gantt/HourView.tsx
- medium, :43: `s.processId.split("-")[1]` is used as the order code, but process ids are `${orderId}-${step}` (`csvParser.ts:188`) or `proc-${ts}-${orderId}-${step}` (`store.ts:767`). For order `300103` it shows the step (`10`); for `proc-` ids it shows the timestamp. Wrong label in the minute view.

### gantt/WeekView.tsx
- low, :270: `<td onClick>` drill-down is not focusable or keyboard operable.

### gantt/YearView.tsx
- low, :117: same clickable `<td>` pattern; month detail is only in a `title` tooltip.

### modals/CreateOrderModal.tsx
Dead. Still ships the Math.random ID (known) and `Number(e.target.value)` with no min.

### modals/CreateStepModal.tsx
- medium, :30-55: the step ID is not checked against existing steps of the selected order, so duplicate step IDs can be added.
- medium, :5: default machine is hardcoded `"603010"` when the store has no machines.
- low: closes silently, no confirmation.

### modals/CreateWorkOrderModal.tsx
- medium, :171 and `store.ts:802-820`: if the Work Order ID already exists, `addWorkOrderWithRouting` mutates the existing order (quantity, material, priority) in place and appends steps. No duplicate warning. Scenario: user types an existing ID and silently changes a live order.
- low, :143-170: no check that the customer due date is after the SOP start date.
- OK: unique step IDs, qty clamp, at least one step.

### modals/ExampleDatasetsModal.tsx
- medium, :95-103: loading a preset replaces current orders and processes immediately, with no "this replaces your data" confirm.
- low, :100: toast "Loaded '...' successfully! Schedule optimized." Exclamation toast.
- low, :2: header comment contains an em dash.

### modals/HoldReasonModal.tsx
OK. low: heading "Shop Floor Telemetry" overstates a reason picker.

### modals/LogScrapModal.tsx
- low, :129-131: `max={totalOrderQty}` is only an HTML attribute; the onChange clamp enforces only min 1, so 5000 scrap on a 100 piece batch is accepted.

### modals/LogWorkDoneModal.tsx
Dead. If revived: completed and scrap quantities are not capped against order qty, and `orderQty` defaults to 100 when the prop is omitted.

### modals/MaterialInventoryModal.tsx
- medium, :74-92: the same SKU can be added repeatedly; available qty and lead days accept negatives. Inventory is local-only (known), so the "Added raw material component" toast overstates durability.

### ui/*
Quick pass over 47 files: none import the store, neon or fetch. Only `chart.tsx:73` uses `dangerouslySetInnerHTML`, the stock shadcn CSS variable injection from developer-supplied chart config (not user data). No real modifications found.
