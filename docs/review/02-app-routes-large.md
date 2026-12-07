# Review 02: large app routes

Scope: `capasolve/src/routes/` capacity.tsx, monthly.tsx, sandbox.tsx, status.tsx, dashboard.tsx (10,917 lines). Read-only review, no source edited. Line numbers are from the working tree on 2026-12-02.

Not re-reported (already known): cloud save omits machines/setup matrix/materials, no auto-load, last-write-wins, fake contact form, no billing, `Math.random` order IDs, hardcoded notification center.

## Summary

| File | Lines | Blocker | High | Med | Low | Verdict |
|---|---|---|---|---|---|---|
| capacity.tsx | 2336 | 0 | 4 | 9 | 6 | Works for small demo data. Wrong default capacity, solver run per keystroke, and a drawer that moves steps to the wrong day. Split needed. |
| monthly.tsx | 2323 | 1 | 4 | 9 | 6 | Stored XSS in the report export, O(n^2) delay analysis, synthetic "planned" baseline presented as the SOP plan. |
| sandbox.tsx | 2311 | 3 | 4 | 6 | 5 | Not shippable as is. Baseline KPIs, AI confidence and "scenarios evaluated" are invented. Commit and Promote are mostly no-ops that say they succeeded. |
| status.tsx | 2118 | 0 | 6 | 8 | 6 | CSV import is fake, "This week" and "Now" are hardcoded to July 2026, invented dates and priorities shown as data, no pagination. |
| dashboard.tsx | 1829 | 0 | 4 | 6 | 5 | Fabricated OTD due dates and a hardcoded "3 conflicts", static "AI Engine Connected" badge, demo/destructive bulk buttons in production UI. |
| Total | 10917 | 4 | 22 | 38 | 28 | |

---

## 1. capacity.tsx

Purpose: day-level capacity planner (mini calendar, daily capacity override, hourly day Gantt with drag and drop, pivot, SOP list, load chart, step drawer).

### High

- **H1 `capacity.tsx:272-273` (feeds 303-304, 478-479, 556).** `dayCap` falls back to 100/100, but the store defaults are `globalSetterCapacity: 100` and `globalOperatorCapacity: 200` (`store.ts:488-489`), and monthly.tsx uses the globals. Scenario: user opens a day with no override. Operator available minutes are computed from 100%, so operator utilisation shows double the real value, the limit line sits at 100 instead of 200, and the red pulsing "overload" state appears on healthy days. Fix: read `globalOperatorCapacity` and `globalSetterCapacity` like monthly.tsx does.
- **H2 `capacity.tsx:858-861, 893-896` with `store.ts:500-520`.** Every keystroke in the capacity inputs calls `setDailyCapacity`, which runs the full solver synchronously (`get().runScheduler()`). Typing 150 is three solves; with 1000 orders the page freezes. Clearing the field gives `parseInt || 0`, so a mid-edit empty box sets capacity to 0% and re-solves the whole plan with no capacity. Fix: local draft state, commit on blur or Enter, debounce the solve.
- **H3 `capacity.tsx:2240-2245, 2291-2296`.** In the drawer, changing machine or start hour calls `updateSlotSchedule(..., selectedDateStr, ...)`. `selectedDateStr` is the calendar day, not the step's own date. Scenario: step starts on the 3rd, user is browsing the 10th, changes the machine in the drawer, the step jumps to the 10th. Use the step's own start date.
- **H4 `capacity.tsx:1199-1393` (1203-1215, 1287, 1306-1311).** Day Gantt does `machines.map` then `processes.filter` per machine (O(M x P) with two `new Date` per process), then `orders.find` and two `slots.some` scans per block. Every `dragover` cell change (`setDragOverCell`, 1261) re-renders all of it. With 1000 orders (about 5000 steps, 50k+ slots) dragging stutters badly. Fix: precompute maps by machine, order and process, memoise the day rows, and move drag-over highlight out of the parent state.

### Medium

- `capacity.tsx:173-175`: initial date and month hardcoded to June 2026. Today is December 2026 and datasets may sit elsewhere. monthly.tsx has the same (see there). Default to the data month or today.
- `capacity.tsx:125-163, 2039-2116`: role gate wraps only some actions (`checkDev`). `store.updateStepExecutionStatus` (start, hold, done, log units) is not gated here. The gate is client-side only; real enforcement must be server-side.
- `capacity.tsx:265, 820-828, 1009, 1033, 1060, 1087`: success toasts fire after a `checkDev` wrapped call even when it was denied. Viewer toggles Holiday: "Access Denied" then "Day marked as Holiday!". Same for drop handler. Return a boolean from the wrapper and toast only on success.
- `capacity.tsx:2045-2078` plus `store.ts:900`: double toast on every status change (store toasts "Updated step status to X", route toasts again).
- `capacity.tsx:2267-2277`: clearing the date input passes `""` to `updateSlotSchedule`, producing an Invalid Date process.
- `capacity.tsx:2290`: start hour input clamps to 6 on every keystroke (`parseInt || 6`), so typing "12" is impossible (1 becomes 6).
- `capacity.tsx:793, 1142, 1406, 1605, 1756`: `new Date("YYYY-MM-DD")` is parsed as UTC, so in US time zones the header date shows the previous day. Parse as local.
- `capacity.tsx:1464-1470, 1495-1499, 1571`: pivot lists only machines that belong to a known group, but the Grand Total sums all machines, so rows do not add up to the total when a machine has no group. The "Auftrag" cell does `processId.split("-")[1]` per machine per render (O(M x S)) and shows only the first slot.
- `capacity.tsx:1924`: `orderQty` falls back to `baseQty * 100 || 100`, an invented target shown in the drawer progress.
- `capacity.tsx:1116-1123`: warnings panel says "in selected range" but lists all global warnings, and the panel is off by default.
- Accessibility: `capacity.tsx:743` calendar day buttons have no aria-label or aria-pressed; `701, 707, 1940` icon-only buttons without labels; `1328-1340` draggable div with `onClick`, no role, tabIndex or keyboard path (drag only, no keyboard alternative to reschedule); drawer `1929` has no `role="dialog"`, Escape, focus trap or backdrop.
- i18n: language toggle is half applied. `567` "Uhr" in the English tooltip, `1405` English title with `de-DE` date, `1445` "Auftrag", `1533` "Ergebnis", SOP panel and drawer English only. Violates the `language` switch used elsewhere in the same file.

### Low

- Fake-save feel: `2328` "Save & Close" saves nothing (edits are already live). Rename "Close".
- Dead code: `loadDefaultCSV`, `plan`, `runScheduler` (wrapped at 135 but never used), `SHIFT_2_END`, icons `Plus Users ArrowLeft ArrowRight Factory Pin`, `Link`, `machineGroups` in the deps at 314, `Settings` import. Import statement in the middle of the file (`48`).
- `552`: `CustomTooltip` defined inside the component, so recharts remounts it on every render.
- Hardcoded `14 * 60` (303-304) and shift labels "06:00-13:00" (1168-1174) while `WORKING_HOURS_PER_DAY`/`SHIFT_*` constants exist.
- Copy: exclamation toasts (820-828, 1034, 1061, 1088), "Composed Chart" panel label (662, library jargon), hardcoded hex colours (1362, 1374).
- Slop comments: numbered banners `612, 689, 1115, 1134, 1399, 1745, 1917` ("1. Streamlined Header", "4. Day-Scoped Gantt Chart Panel"), "Fixed Sticky Footer - Never Chopped" (2306), "just like Gantt view" (1917).

### Split plan

| Component | Lines |
|---|---|
| `capacity/constants.ts` (types, `HOUR_WIDTH`, colour helpers) | 25-47, 103, 190-221 |
| `useCapacityDay()` hook (dayCap, actuals, hourly chart data, pivot matrix) | 269-314, 416-550 |
| `CapacityTooltip` | 552-608 |
| `CapacityHeader` (panel toggles) | 612-687 |
| `DatePickerCard` | 692-781 |
| `DayCapacityCard` | 784-919 |
| `DayUtilizationCard` (incl. optimisation mode) | 922-1112 |
| `WarningsPanel` | 1116-1132 |
| `DayGanttPanel` (+ `GanttRow`, `ProcessBlock`) | 1135-1397 |
| `DayPivotTable` | 1400-1596 |
| `SopOrdersPanel` | 1599-1743 |
| `HourlyLoadChart` | 1746-1915 |
| `ProcessDrawer` | 1918-2333 |

---

## 2. monthly.tsx

Purpose: monthly calendar of utilisation, optimisation strategy toggles, SOP-plan vs optimised comparison table, day capacity editor, CSV and print-report export.

### Blocker

- **B1 `monthly.tsx:298-510` (esp. 487-495, 374, 410-445).** The print report is built as a template string and written with `reportWindow.document.write`, with `c.orderId`, `c.processId`, `c.material`, `c.originalMachineId`, `c.scheduledMachineId`, `c.delayReason` and `c.status` interpolated unescaped. `window.open("", "_blank")` inherits the app origin. Scenario: an imported CSV (or another org member, via cloud save) has material `<img src=x onerror=...>`; whoever clicks "Export PDF" runs that script in the authenticated app origin and can read the session token and localStorage. Escape every interpolated value (or build DOM nodes with `textContent`), and prefer a Blob URL or a hidden iframe with a strict CSP.

### High

- **H1 `monthly.tsx:614-816` (721-722, 753-764, 767).** `comparisons` is O(P^2) for every DELAYED step: `processes.filter` and `processes.find` over all processes, plus `orders.find`. With 5000 steps and a mostly delayed plan this is tens of millions of operations, and it recomputes on any `language`, `dailyCapacities` or `processes` change. Precompute per-order lists and a per-machine interval index.
- **H2 `monthly.tsx:2007-2143`.** The comparison table renders every row (`filteredComparisons.map`), no pagination or virtualisation. 1000 orders is thousands of rows with 10 cells, a Select, and Pin buttons each. `calendarDays` (`819-918`) adds 31 x (slots scan + 3 comparisons scans) per recompute.
- **H3 `monthly.tsx:625-672, 2024-2035, 1288-1304, 921-937, 787-793`.** "Planned SOP" start (the baseline for ON_TIME/DELAYED/PUSHED_FORWARD) is a synthetic sequential projection from the SOP date that ignores machine capacity, holidays and weekends, yet is labelled "Soll-Start (Planned SOP)" and "Scheduled exactly on SOP release". The five-step "delay reason" is a guess cascade ending in a generic "Resource capacity or setup pool bottleneck" fallback, displayed as fact (also in the CSV and report). Label as "Sequential baseline (estimate)" or compute the real baseline from a non-optimised solver run.
- **H4 `monthly.tsx:1018-1043, 1066-1073, 1116-1123, 1210-1217`.** "Enable All" calls four store setters in a row and each runs the full solver (`setOptimizationMode` solves again); each checkbox is two solves. Also forces optimisation mode to `"full"` whenever any toggle is on, overwriting a chosen `"workstation"` mode. Batch into one store action.

### Medium

- `monthly.tsx:121-122, 149-150, 104-119`: year and month state is hardcoded to June 2026 while `initialDate` (auto-detected from data) is computed but only used by the "Active Data Month" button. Page opens on a likely empty month.
- No role gating at all: `setDailyCapacity`, pin/unpin and strategy toggles are open to every role (capacity.tsx gates some of these).
- `monthly.tsx:152-161, 224-232`: export range mixes UTC (`new Date("YYYY-MM-DD")`) and local (`setHours(23,59,59)`), so in time zones behind UTC the end date is a day early and the last day is dropped.
- `monthly.tsx:172-207`: CSV export quotes only material, text and reason; order, step and machine ids are unquoted (a comma breaks columns) and there is no formula-injection guard (`=`, `+`, `@`, `-`). Use Papa.unparse as status.tsx does.
- `monthly.tsx:246-247, 872-873, 440`: `14 * 60` hardcoded; report prints `Cap: ${(setterCap/100).toFixed(0)}S | ...W`, so 100% reads "1S" and 250% reads "3W" (rounded).
- `monthly.tsx:503-507`: the report auto-calls `window.print()` after 500 ms and also has a Print button.
- `monthly.tsx:1543-1554, 1573-1607`: day cells are `div onClick`; the holiday and capacity buttons are `opacity-0 group-hover`, invisible to keyboard and touch (no focus-within), with `title` only and no aria-label. A day that has jobs opens the details dialog, so the only route to edit its capacity is the hidden icon.
- `monthly.tsx:1487`: year select is hardcoded 2024-2030; data outside that range renders a blank select.
- `monthly.tsx:900, 855-860`: "Jobs" count uses `dayProcs.length` (steps that start that day) but falls back to slot-based count and utilisation uses slots, so multi-day steps are counted inconsistently.
- `monthly.tsx:544-545` vs `capacity.tsx:817-818`: un-marking a holiday restores global capacity here but 100/100 there.
- i18n gaps: status strings `1093-1238`, toasts `1454, 1655-1660`, whole day-details dialog `1733-1838`, table header `1984` (identical in both languages), report (`HOLIDAY`, `No Processes`, `Proc`, `Util`).

### Low

- Copy: exclamation toasts (218, 534, 2114, 2129); "Live ... instantly / in Echtzeit" (1005-1011) for a synchronous solver; `animate-pulse` on the Zap icon (1002); "Export PDF" is a print dialog (1404); DE text `1282` "Früher als geplant (SOP) beendet" but the metric is start time.
- Dead: `CheckCircle2`, `Info` imports; `initialDate` effectively unused as state; try/catch at 108-115 and 632-636 swallowing errors.
- Slop comments: "1. Group processes by orderId", "2. Pre-calculate", numbered 1-5 delay-reason steps (720-785), "1. Streamlined Header", "1.5. Live Strategy Control Center", "2. Stat Widgets", "3. Grid", "4. Comparison Table List".
- 2323 lines in one component with eight Dialog/Card blocks.

### Split plan

| Component | Lines |
|---|---|
| `lib/monthlyExport.ts` (CSV + report, escaped) | 152-512 |
| `useScheduleComparisons()` | 607-816 |
| `useMonthCalendar()` | 819-937 |
| `StrategyPanel` | 997-1244 |
| `RollupStatCards` | 1247-1324 |
| `ExportPlanDialog` | 1327-1408 |
| `MonthCalendar` (+ `DayCell`) | 1411-1722 |
| `DayOperationsDialog` | 1725-1842 |
| `ComparisonTable` (paginated) | 1845-2159 |
| `EditDayCapacityDialog` | 2162-2320 |

---

## 3. sandbox.tsx

Purpose: what-if scenario simulator (group delay, breakdown, resource shortage, shift change, rush order) with branch list, impact comparison, AI analysis and "commit to master".

### Blocker

- **B1 `sandbox.tsx:96-116, 1410, 1427, 1495-1625, 1633`.** The "live baseline" is partly invented: `utilizationPct = clamp(72..98, round(80 + slots.length / 40))` (or 84 with no slots), `otdPct = 96` constant, makespan falls back to 14 days. The comment says "No static dummy data". These are compared in the diff matrix against real `simulateScenario` outputs, so every variance and the "Meets high-reliability SLA" or "Delay risk" verdicts are meaningless. Static labels "Target 85%" and "Optimal" (1410, 1427) never change. Compute the baseline with the same solver metrics or show "n/a".
- **B2 `sandbox.tsx:1783-1797`.** "Confidence Score 94.2%", "Scenarios Evaluated 12,408" and the fallback "84% Util / 96% OTD" are hardcoded under a "Predictive Engine" heading. Fabricated metrics in a decision tool. Remove.
- **B3 `sandbox.tsx:458-462, 464-499, 2250-2308`.** "Promote to Master" only sets `activeBranchId` and calls `runScheduler()` on unchanged state, then toasts "Promoted ... Dispatch sequence updated". "Commit" dialog says it will "overwrite the active factory master plan ... All machine queues ... update immediately", but only `rush_order` (sets one order Urgent) and `resource_unavailable` do anything. For group delay, breakdown and shift change nothing changes, yet the toast says "successfully committed". For `resource_unavailable` it permanently multiplies the global capacity (50% shortage committed twice gives 25%) with no undo, no role check, and a hidden floor of 10. Either implement real commit or remove these buttons.

### High

- **H1 `sandbox.tsx:1814-2128` (1907-1923, 2022-2040, 2100-2120), `ai-service.ts`.** "AI Recommendations" are static template buttons keyed only on the selected type. The LLM's `recommendations` array is fetched but never rendered (no use of `aiResult.recommendations`). "Enable Operator Self-Setup" simulates `resource_unavailable` with 0% reduction, a no-op identical to the baseline; "Rebalance Group Load (Reduce to 8h)" just re-simulates a shorter delay. They look like tested countermeasures but test nothing.
- **H2 `sandbox.tsx:343, 413, 232-263`.** Every simulation and every preset auto-fires an LLM request (`requestMistralAiAnalysisServerFn`) with no debounce and no in-flight guard besides a disabled button; clicking two presets quickly runs parallel calls and the last response wins with the wrong context name. Cost and rate-limit exposure per click. Make the AI call explicit.
- **H3 `sandbox.tsx:303, 374`.** `simulateScenario` runs on the main thread inside the click handler; the "Executing solver..." toast never paints before it blocks. With 1000 orders this freezes the tab. Use a worker or defer with `setTimeout`/`requestIdleCallback`.
- **H4 `sandbox.tsx:1880, 1949-1951`.** "Test AI Divert" falls back to demo id `"605002"` when the group has no alternates; the divert re-routes all steps to a machine that does not exist in the tenant. Also reroutes COMPLETED steps (296-300). Disable the button when no valid target.

### Medium

- `sandbox.tsx:144-152, 1071, 1103, 1131, 1158, 1185`: demo defaults (`"M1"`, `"605001"`, `"603011"`, `"1019015"`, start date `"2026-06-01"`) used for presets and form state. Presets always simulate from June 2026 regardless of the loaded data, and the button label (1114 `603011`) differs from the id actually used (`605001`).
- `sandbox.tsx:137, 265-269`: branches live in `useState` only; lost on navigation or refresh. State the limit or persist.
- No empty state when `orders.length === 0`: form and presets still run and produce a 14-day baseline.
- `sandbox.tsx:1633-1634`: baseline copy "All dispatch slots are optimal" is unconditional; branch copy always says "while maintaining X% OTD".
- Three toasts per simulation (info "Executing solver", success "Scenario solved.", warning/success "Scenario simulated!"), and "Scenario solved." is shown after an AI analysis, not a solve.
- Copy-pasted UI: five tab buttons (542-734) and five preset buttons (1063-1202) differ only by config; accessibility: tab buttons lack `role="tab"`/`aria-selected`.

### Low

- AI-slop copy: title `AI "What-If" Scenario Sandbox` (512), "AI Divert Engine" (285), "AI Countermeasure: ..." names, "Test AI Divert", "Run AI Scenario Solver" (1227), "Analyzing AI Constraints...", "Predictive Engine" (1781), exclamation toasts (268, 339, 425-428, 461, 497). The solver is deterministic; only the analysis text is LLM.
- Slop comments: `=====` banners (503-505, 530-532, 1244-1250), "CARD 2/4/5" labels (1252, 1813, 2128), "STREAMLINED TOP HEADER".
- Dead imports: `BarChart2, Clock3, ChevronDown, ChevronUp, ChevronRight, Check, Plus, Popover*, CalendarPicker, format`.
- `createdAt: toLocaleTimeString` (320, 394) stored as display string.
- 2311 lines in one component.

### Split plan

| Component | Lines |
|---|---|
| `useScenarioSandbox()` (state, simulate, divert, commit) | 96-499 |
| `ScenarioTypeTabs` (config driven) | 535-736 |
| `ScenarioForm` (one block per type) | 739-1040 |
| `QuickPresets` (config driven) | 1043-1204 |
| `ImpactCanvas` (KPI tiles, overview, shifted, bottlenecks tabs) | 1253-~1720 |
| `AiAnalysisPanel` | ~1725-1811 |
| `CountermeasurePanel` | 1814-2128 |
| `BranchManager` | 2131-2245 |
| `CommitDialog` | 2250-2308 |

---

## 4. status.tsx

Purpose: production schedule: Gantt (via `GanttTimelineView`), month calendar, dispatch list, add work order, log progress, CSV import/export.

### High

- **H1 `status.tsx:658-674`.** "Import CSV" parses the file with Papa and toasts "Imported N rows." The parsed data is discarded; nothing is imported.
- **H2 `status.tsx:510-512, 427, 445`.** "This week" jumps to a fixed `new Date(2026, 6, 27)`. The "Now" column marker is `i === 2` in week mode and `d === 29` in month mode, not the real current day. Use `new Date()` and `isToday` (which is already computed).
- **H3 `status.tsx:1480-1484, 1879-1883`.** Unscheduled operations show an invented window "27 Jul 08:00 / 27 Jul 18:00" in the Planned column.
- **H4 `status.tsx:255-257, 221, 238-245, 1566, 638`.** Fallback data shown as real: material `"MAT-STANDARD-SKU"`, "Due" `"2026-07-27"`, qty `baseQty * 100 || 500`, and a priority derived from qty (>=800 High, <=400 Low) rendered like an entered priority. The "Due" column and CSV "Due Date" actually print `sopStartDate` (the start, not a due date).
- **H5 `status.tsx:123-143`.** `defaultHorizonDate` is recomputed (new `Date`) whenever `orders` changes, and the effect resets `currentDate`. Scenario: user navigates to next week, changes one order's priority, view jumps back to the earliest SOP date. Compute the initial value once; do not reset on data change.
- **H6 perf (`status.tsx:216`, `515-548`, `1478`, `1764`, `1877`).** `orders.find` per process (O(P x O)); month calendar filters all processes 31 times with two `formatDateStr` each; the list and Gantt-mode table render all filtered rows with no pagination (the dashboard paginates 8/page); the calendar view renders every operation card per day (`max-h-[100px]` only clips). Gantt mode also renders the heavy `GanttTimelineView` plus a full table. 5000 steps means a very large DOM.

### Medium

- `status.tsx:176-186, 299-307, 562`: demo machine subtitles keyed to demo ids (603012 "CNC 5-Axis Milling", L02 "Filling Line") appear in tenant data; with no data the swimlanes/filter show food-factory lines `L01-L05`, and "Add work order" defaults to `"L01"` which may not exist.
- `status.tsx:1337-1342, 365`: card "Total Orders" is the number of operations (`processes.length`).
- `status.tsx:369, 732, 1377`: "Behind Sched." counts only a manually set `DELAYED` status; nothing computes it. The KPI is always 0 unless someone sets it.
- `status.tsx:1618-1641`: status dropdown "Mark as Done" does not set `completedQty`, so the row shows Done with 0% and "Units Done" does not move; "Released" does not reset qty.
- `status.tsx:324-326, 370-375, 1229-1265`: Queued pill count (`PLANNED` or `UNSCHEDULED`) differs from what the Queued filter returns (requires `completionPct === 0`), and Queued and Released overlap.
- `status.tsx:551-582, 594-613`: no duplicate order id check, `Number()` accepts negatives, no SOP date validation; add order and log progress are not role gated while upload is on the dashboard.
- `status.tsx:1677-1682`: "Manufacturing Orders / Operations" is two static spans styled as a toggle.
- Accessibility: icon-only buttons without labels (`1154-1178`, `1320`, `1687-1705`, `1648`), segmented controls without `aria-pressed`, calendar cards `div onClick` (1766), dropdown triggers that wrap only a badge.
- i18n: `useTranslations` imported but the whole page is English, weekday names fixed to en-US (401, 423, 441).
- Meta description `85-96` says "MRPeasy-style" (competitor name in page metadata); comments mention "MRPeasy", "reference image 2", "matching screenshot".

### Low

- `status.tsx:219`: `proc.status === "SCHEDULED" ? "PLANNED" : "PLANNED"` (same branch).
- Dead: `machineGroups`, `loadDefaultCSV`, `Card*`, `Activity, Grid, ListFilter, Maximize2, ZoomIn, ZoomOut, RefreshCw, SlidersHorizontal, ShieldCheck, FileSpreadsheet`; `import` after `Route` (99).
- Copy: "real-time machine execution", "Real-time routing flow" (771, 1423) with no live sync; `"MANUFACTURING PASS"` default text (571); "pcs" hardcoded (1788).
- Slop comments: `=====` banners (759, 1025, 1109, 1331, 1399, 1668, 1804, 2013) with "(IMAGE 1 & 2)", "Matching Screenshot".
- Two ~250 line tables are copy-pasted (1416-1665 vs 1807-2010).
- Scrap is written onto the step without a scrap log entry or reason (`updateStepExecutionStatus` 608), unlike the dashboard `logScrap` path.

### Split plan

| Component | Lines |
|---|---|
| `useEnrichedProcesses()` (maps, stats, filters) | 175-391 |
| `useTimeline()` (days, label, nav) | 393-512 |
| `AddWorkOrderDialog` | 829-1009, 150-161, 551-582 |
| `ViewSwitcher` + `FilterStrip` | 1028-1329 |
| `KpiCards` | 1334-1397 |
| `WorkOrderTable` (one component, `variant` prop) | 1416-1665, 1807-2010 |
| `ProductionCalendar` | 1671-1802, 515-548 |
| `LogProgressDialog` | 2016-2115, 585-613 |
| remove fake import or build real one | 654-674 |

---

## 5. dashboard.tsx

Purpose: landing page: empty-state upload and sample datasets, KPI cards, executive OTD and bottleneck cards, shop floor dispatch queue with start/hold/scrap/done, cloud sync card.

### High

- **H1 `dashboard.tsx:874`.** "AI Engine Connected" badge with a pulsing dot is static markup, not tied to any connection or health check. It is also an AI claim for features that are mostly rule-based (see Medium on the cleaning wizard).
- **H2 `dashboard.tsx:1083-1106` with `store.ts:950-1028`.** Production UI exposes "Simulate Progress" (overwrites real execution status: marks the first two operations completed and fakes progress on others), "Release All" (resets every scheduled step to PLANNED, including steps that were IN_PROGRESS or COMPLETED, and sets all others to QUEUED), and an icon-only reset that wipes `completedQty`, `scrapQty` and notes. No confirmation, no role gate, no undo. Remove the simulator from production builds and add confirm and role checks.
- **H3 `dashboard.tsx:200-239` (210-212, 221-227).** Projected OTD: orders with no scheduled step count as on-time (a freshly imported dataset shows 100% "On Schedule" before the scheduler runs), and the due date is invented as SOP start + 5 days when no `customerDueDate`. The card is titled "Factory Velocity & Projected OTD" although no velocity is shown. Show "not scheduled" and require a real due date, or label the assumption.
- **H4 `dashboard.tsx:293`.** `delayedOrdersCount: Math.max(delayedCount, maxUtilPct > 100 ? 3 : 0)`: when a machine is over 100%, the card says "3 scheduling conflicts or overtime risks" regardless of reality. Also `256` divides by dates that have slots only x 14 x 60, ignoring holidays and per-day capacity, and `1033-1039` shows "Capacity Balanced / All lines operating within safe capacity limits (Peak 0%)" when there is no schedule yet (`243-250` returns no machine but the badge still says balanced).

### Medium

- `dashboard.tsx:137-169, 207-208`: O(P x O) `orders.find` per process and two `processes.filter` per order, rerun on every status click.
- `dashboard.tsx:141, 1385`: `orderQty || 100` fallback invents a target quantity for progress and material readiness.
- `dashboard.tsx:556-565, 851-860`: GUEST banner says "Use the role switcher in the header", but the switcher is dev-only (`AppLayout.tsx:281` `import.meta.env.DEV`); the instruction is dead in production. Role gating covers upload, run, cloud and clear, but not start, hold, done, scrap, release all, reset all (307-360, 1083-1101).
- AI label on rule-based code: "AI Data Cleaning Wizard" (525), "AI Co-pilot", `[AI HEAL]` logs come from keyword rules in `dataCleaner.ts:678-887`, "Our smart CSV parser automatically recognizes ..." (666). Misleading and relevant to EU AI Act transparency copy.
- `dashboard.tsx:376-406`: upload reads the whole file on the main thread with no size or row limit before handing to the cleaning hub.
- `dashboard.tsx:807, 587`: sample dataset cards and the dropzone are `div`/`Card onClick` with no keyboard access; icon-only buttons rely on `title` (1529-1620).
- `dashboard.tsx:1734-1737`: Cloud Sync copy says it will "synchronize ... manual overrides, and planner settings", names the vendor (Neon), and overpromises given the known partial save.

### Low

- Dead code: `handleReset` (468-485) never used; unused `Info`, `FileSpreadsheet`, `loadFromCSVText`, `plan`.
- Copy: "instantly load 30 rows" but the click opens the wizard (799); exclamation toast "uploaded successfully!" (395-397); "Executive Operational Intelligence Bar" comment and "Factory Velocity" buzz; `ShieldAlert` icon on the "Scheduled processes" card.
- Slop comments: "Matching Screenshot Exactly" (1122), "Executive Operational Intelligence Bar", "Card 1: / Card 2:" labels (656, 739, 945, 990).
- Six copy-pasted status filter buttons (1126-1257): drive from a config array.
- Unverified: `execStats` (from `calculateExecutionStats`) and the local `effectiveStatus` used to filter rows may disagree; check that pill counts equal filtered rows.

### Split plan

| Component | Lines |
|---|---|
| `lib/dashboardMetrics.ts` (OTD, bottleneck) | 199-295 |
| `useDispatchQueue()` (enrich, filter, paginate) | 133-204, 297-304 |
| `useCsvUpload()` + permission helpers | 376-436, 438-517 |
| `EmptyDashboard` (dropzone, schema card, samples) | 552-838 |
| `DashboardHeader` + `StatRow` | 862-940, 1804-1829 |
| `ExecutiveCards` | 943-1043 |
| `DispatchQueue` (toolbar, `StatusFilterBar`, `DispatchTable`, `Pagination`) | 1046-1683 |
| `QuickLinkCards` / `CloudSyncCard` | 1685-1761 |

---

## Cross-cutting notes

- Same hardcoded June/July 2026 defaults appear in capacity (173), monthly (121, 149), sandbox (152, 1071+), status (133, 257, 511, 1480), and `parseSOPDate` falls back to `2026-06-01` for an empty date (`scheduler.ts:85`). Centralise a single "data horizon" helper.
- Fake or demo values presented as data: sandbox baseline KPIs, AI confidence, `12,408`; status import, "now" markers, fallback windows; dashboard OTD due date and `3` conflicts. These should be removed or visibly labelled as estimates before launch.
- Heavy derived data is recomputed per route with O(P x O) `find` calls (status, dashboard, monthly, capacity). A shared selector with `Map` lookups in the store would remove most of it.
- Client-only role gating is inconsistent across the five files; actual authorisation must be enforced server-side.
