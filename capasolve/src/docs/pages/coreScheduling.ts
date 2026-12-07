import type { DocPage } from "../types";

export const coreSchedulingPages: DocPage[] = [
  {
    slug: "system-architecture",
    title: "System Architecture & Data Flow",
    groupId: "core-scheduling",
    groupTitle: "Core Scheduling Engine",
    summary:
      "How CapaSolve splits work between the React/Zustand client, background Web Worker, TanStack Start server functions, Nitro REST gateway, and Neon Cloud infrastructure.",
    readTimeMin: 6,
    updatedAt: "Dec 2026",
    keywords: [
      "architecture",
      "tanstack start",
      "nitro",
      "zustand",
      "web worker",
      "neon",
      "s3",
      "mistral",
    ],
    sections: [
      {
        id: "in-30-seconds",
        title: "In 30 seconds",
        blocks: [
          {
            type: "callout",
            variant: "summary",
            title: "In 30 seconds",
            items: [
              'CapaSolve is a **TanStack Start + React 19** full-stack application compiled to **Nitro** serverless functions (`preset: "vercel"`).',
              "The browser never connects directly to PostgreSQL (`neon.ts` throws if called in a browser). Every database read/write goes through verified `createServerFn` handlers or the `/api/v1/*` REST router.",
              "Schedule solving runs in three tiers: authenticated server execution (`runOptimizeScheduleServer`), off-thread browser `Worker` (`solver.worker.ts`) when `orders.length > 40`, or synchronous client execution.",
            ],
          },
        ],
      },
      {
        id: "runtime-tiers",
        title: "Four runtime layers",
        blocks: [
          {
            type: "flow",
            title: "End-to-End Request & Solver Pipeline",
            steps: [
              {
                label: "Layer 1: Client UI & Zustand Store (`src/lib/store.ts`)",
                detail:
                  "Holds `orders`, `processes`, `machines`, `machineGroups`, `slots`, `setupMatrixRules`, `materialsInventory`, `machineDowntimes`, and solver flags. Persists locally under key `mfg-scheduler-v13-store`, tagged with `workspaceOwner` (`userId:orgId`) to prevent cross-account data leaks.",
              },
              {
                label: "Layer 2: Non-Blocking Solver Execution",
                detail:
                  "Calling `runScheduler()` first attempts `runOptimizeScheduleServer` if a Neon Auth session token is active. If server solving is unavailable or skipped, it dispatches to `solver.worker.ts` (30s timeout, for >40 orders) or runs `generateSchedule()` synchronously.",
              },
              {
                label: "Layer 3: Nitro Server Entry (`src/server.ts`) & Server Functions",
                detail:
                  "Enforces security headers, CORS origin allow-listing, `/api/auth/*` same-origin cookie proxying, `/api/health`, `/api/client-errors`, and `/api/v1/*` API-key endpoints.",
              },
              {
                label: "Layer 4: Neon Cloud Data & Storage",
                detail:
                  "Neon Serverless Postgres 16 stores multi-tenant schedules (`public.schedule_data` JSONB + optimistic `updated_at` versioning), `neon_auth` identities, and `public.rate_limits`. Neon S3-compatible storage holds redundant JSON plan snapshots at `{orgId}/scheduler-state.json`.",
              },
            ],
          },
        ],
      },
      {
        id: "solver-execution-fallback",
        title: "How solver routing decides where to run",
        blocks: [
          {
            type: "paragraph",
            text: "Every time you import a CSV, change a priority, add a SMED rule, or adjust capacity, `useAppStore.getState().runScheduler()` runs through a deterministic fallback chain:",
          },
          {
            type: "table",
            headers: ["Priority", "Execution Target", "Condition", "Timeout / Bound"],
            rows: [
              [
                "1 (Primary)",
                "Server Function `runOptimizeScheduleServer`",
                "Active `neonAuth` session token present; user role is `ADMIN` or `DEVELOPER`",
                "Validated by `validateOptimizationPayload()` against `PLAN_TIERS`",
              ],
              [
                "2 (Off-thread)",
                "Web Worker (`src/lib/solver.worker.ts`)",
                "Browser supports `window.Worker` and `orders.length > 40` and server returned no slots",
                "30,000 ms hard worker timeout",
              ],
              [
                "3 (Fallback)",
                "Main-thread `generateSchedule()`",
                "Small workspaces (`<= 40` orders), SSR/test environments, or worker failure",
                "`MAX_STEP_MINUTES` (43,200) and `MAX_TOTAL_SLOTS` (250,000)",
              ],
            ],
          },
          {
            type: "fold",
            summary: "Why server-side solving does not overwrite your saved cloud plan",
            blocks: [
              {
                type: "paragraph",
                text: "`runOptimizeScheduleServer` deliberately computes slots and warnings **without** writing to `public.schedule_data`. Persisting changes only happens when you explicitly call `saveToCloud()` (which checks `expectedVersion`), ensuring experimental edits never silently overwrite a colleague's saved plan. If a `scheduleId` is passed, only an execution audit row is written to `public.schedule_execution_logs`.",
              },
            ],
          },
        ],
      },
      {
        id: "security-boundaries",
        title: "Security & isolation boundaries",
        blocks: [
          {
            type: "list",
            items: [
              '**Browser-to-DB Isolation**: `src/lib/neon.ts` explicitly checks `typeof window !== "undefined"` and throws if invoked client-side. Server credentials (`DATABASE_URL`, S3 storage secret keys, and Mistral AI keys) are read exclusively on the server and never use the `VITE_` prefix.',
              "**Session Re-verification**: Every `createServerFn` calls `verifySessionToken()` against `neon_auth.session` in Postgres, checking `expiresAt > now()`—browser-supplied user IDs or organization IDs are never trusted.",
              "**Same-Origin Auth Proxy**: `src/server.ts` proxies `/api/auth/*` to `NEON_AUTH_BASE_URL`, stripping forwarding headers and rewriting `Set-Cookie` domains so session cookies remain strictly first-party.",
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "order-lifecycle",
    title: "Work Order & Operation Lifecycle",
    groupId: "core-scheduling",
    groupTitle: "Core Scheduling Engine",
    summary:
      "Follow a work order from raw ERP row through batch aggregation, two-state scheduling, hourly slot allocation, and shop-floor MES execution.",
    readTimeMin: 5,
    updatedAt: "Dec 2026",
    keywords: [
      "lifecycle",
      "order",
      "orderprocess",
      "unscheduled",
      "scheduled",
      "executionStatus",
      "isManual",
      "batch aggregation",
    ],
    sections: [
      {
        id: "in-30-seconds",
        title: "In 30 seconds",
        blocks: [
          {
            type: "callout",
            variant: "summary",
            title: "In 30 seconds",
            items: [
              "A manufacturing job consists of one parent **`Order`** (order ID, material SKU, target quantity, SOP start date) and one or more sequential **`OrderProcess`** steps (`10`, `20`, `30`).",
              "Every `OrderProcess` tracks **two independent lifecycles**: Planning status (`UNSCHEDULED` -> `SCHEDULED`) and Shop-Floor Execution status (`QUEUED` -> `PLANNED` -> `IN_PROGRESS` -> `PAUSED`/`DELAYED` -> `COMPLETED`).",
              "Dragging an operation on `/gantt` sets `isManual: true`, locking its slot window during future Pass 1 solver runs until you click **Reset to Auto**.",
            ],
          },
        ],
      },
      {
        id: "two-state-model",
        title: "Planning state vs. Shop-floor execution state",
        blocks: [
          {
            type: "table",
            headers: ["Field", "Allowed Values", "Who changes it", "Meaning"],
            rows: [
              [
                "`status`",
                "`UNSCHEDULED`, `SCHEDULED`",
                "APS Solver (`applySlotTimes`)",
                "Whether the solver successfully placed `R`/`M` slots on the timeline and computed `scheduledStart`/`scheduledEnd`.",
              ],
              [
                "`isManual`",
                "`true` | `false` / `undefined`",
                "Planner (Gantt drag-drop or Pin)",
                "Pinned operations are placed first in Pass 1 and never moved by automatic re-optimization.",
              ],
              [
                "`executionStatus`",
                "`QUEUED`, `PLANNED`, `IN_PROGRESS`, `PAUSED`, `DELAYED`, `COMPLETED`",
                "Supervisors & Kiosk Operators",
                "Live shop-floor MES state tracked on `/status` and `/kiosk`.",
              ],
            ],
          },
        ],
      },
      {
        id: "state-transitions",
        title: "End-to-end record journey",
        blocks: [
          {
            type: "flow",
            title: "From ERP Row to Completed Traveler",
            steps: [
              {
                label: "1. Ingestion & Batch Aggregation (`parseCSVData`)",
                detail:
                  "Rows sharing the same `${orderCode}_${step}` key are merged: quantities (`Order QTY`) are summed, the highest urgency priority wins (`Urgent` > `High`), and the earliest SOP start date is kept.",
              },
              {
                label: "2. Duration Calculation",
                detail:
                  "System computes `sumV2 = (orderQty / baseQty) * processTimeMin`, `manpowerPct = manpowerUtilizationMin / processTimeMin`, and `totalTimeMin = setupTimeMin + sumV2`.",
              },
              {
                label: "3. Solver Allocation (`SCHEDULED`)",
                detail:
                  "`generateSchedule()` assigns 1-hour `ScheduleSlot` blocks (`R` for setup, then `M` for machining) and populates `scheduledStart` and `scheduledEnd` ISO timestamps.",
              },
              {
                label: "4. Release to Floor (`PLANNED`)",
                detail:
                  "Planners click **Release All Scheduled** (in `store.ts`, `releaseAllScheduled()`), moving untouched `SCHEDULED` steps from `QUEUED` to `PLANNED` without disturbing jobs already `IN_PROGRESS` or `COMPLETED`.",
              },
              {
                label: "5. Operator Execution (`IN_PROGRESS` / `PAUSED` / `COMPLETED`)",
                detail:
                  "Operators on `/kiosk` or `/status` start the step, optionally pause with a `HoldReason`, log scrap via `ScrapEntry[]`, and mark `COMPLETED` once parts finish inspection.",
              },
            ],
          },
          {
            type: "fold",
            summary: "How `resetProcessToAuto` restores an operation after manual pinning",
            blocks: [
              {
                type: "paragraph",
                text: "During CSV import or work order creation, CapaSolve saves the original ERP resource assignment in `originalMachineId`. When you drag a step to a different machine on the Gantt chart, `machineId` updates and `isManual` becomes `true`. Calling `resetProcessToAuto(processId)` restores `machineId = originalMachineId || machineId`, sets `isManual = false`, clears `scheduledStart`/`scheduledEnd`, and triggers `runScheduler()`.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "finite-capacity-solver",
    title: "Finite-Capacity APS Solver",
    groupId: "core-scheduling",
    groupTitle: "Core Scheduling Engine",
    summary:
      "Inside `generateSchedule()`: two-pass placement, priority & material clustering sort order, the 5-layer constraint check stack, and all three optimization modes.",
    readTimeMin: 7,
    updatedAt: "Dec 2026",
    keywords: [
      "generateSchedule",
      "solver",
      "optimizationMode",
      "full",
      "workstation",
      "pre",
      "groupSerialization",
      "allowProcessOverlap",
      "allowSopOverride",
      "maxUtilizeResources",
      "maxPreponeWeeks",
    ],
    sections: [
      {
        id: "in-30-seconds",
        title: "In 30 seconds",
        blocks: [
          {
            type: "callout",
            variant: "summary",
            title: "In 30 seconds",
            items: [
              "`generateSchedule()` in `src/lib/scheduler.ts` is a **pure, deterministic two-pass heuristic scheduler** that never mutates caller inputs.",
              '**Pass 1** locks manually pinned operations (`status === "SCHEDULED" && scheduledStart`); **Pass 2** places all remaining operations sequentially around those locked hours.',
              "Three optimization modes (`full`, `workstation`, `pre`) and five boolean/numeric flags let planners trade off between strict labor/group constraints and fast infinite-capacity previews.",
            ],
          },
        ],
      },
      {
        id: "sort-priority-order",
        title: "1. How operations are ordered before placement",
        blocks: [
          {
            type: "paragraph",
            text: "Before scanning for open machine hours, `sortedProcesses` ranks every operation using four deterministic tie-breakers in exact order:",
          },
          {
            type: "list",
            ordered: true,
            items: [
              '**Scenario Rush Order** *(Sandbox only)*: If `scenarioConfig.type === "rush_order"`, any process whose `orderId`, `id`, or parent `Order` matches `rushOrderId` is placed first (`-1`).',
              "**Order Priority Tier**: `Urgent` (`1`) > `High` (`2`) > `Med` (`3`, default) > `Low` (`4`). Process-level `priority` overrides parent order priority if set.",
              "**SMED 72-Hour Material Clustering**: When `setupMatrixRules.length > 0`, priorities are equal, and two steps have SOP start timestamps within **72 hours** (`72 * 3,600,000 ms`), they are sorted alphabetically by `material` so identical parts batch together and avoid tooling swaps.",
              "**SOP Start Timestamp & Step Number**: Earlier `sopStartDate + sopStartTime` runs first; within the same order, ascending `processId` (`10 -> 20 -> 30`) guarantees predecessor ordering.",
            ],
          },
        ],
      },
      {
        id: "optimization-modes",
        title: "2. Optimization modes compared",
        blocks: [
          {
            type: "table",
            headers: [
              "Mode",
              "Working Hours & Holidays",
              "Machine Occupancy",
              "Group Serialization",
              "Labor Pools (Setter & Operator)",
              "Group Auto-Balancing",
            ],
            rows: [
              [
                "`full` *(default)*",
                "Enforced",
                "Enforced",
                "Enforced unless `allowProcessOverlap` is true",
                "Enforced (`setterCapMin` & `processCapMin`)",
                "Enabled if `maxUtilizeResources` is true",
              ],
              [
                "`workstation`",
                "Enforced",
                "Enforced",
                "Enforced only if `groupSerialization` is true and `!allowProcessOverlap`",
                "Skipped (infinite labor)",
                "Keeps original `machineId`",
              ],
              [
                "`pre`",
                "Snaps start to working hours (`alignToWorkingHours`)",
                "Skipped (allows overlaps)",
                "Skipped",
                "Skipped",
                "Keeps original `machineId`",
              ],
            ],
          },
        ],
      },
      {
        id: "constraint-stack",
        title: "3. The candidate hour validation loop",
        blocks: [
          {
            type: "paragraph",
            text: "For each unscheduled step, `earliestStart` begins at the parent order's `sopStartDate` (or `horizonStart` if `allowSopOverride` is enabled, bounded backwards by `maxPreponeWeeks * 7 days`). If a previous step (`Op 10`) on the same order already finished at `priorEnd`, `earliestStart` is pushed forward to `max(earliestStart, priorEnd)` and rounded up to the next whole working hour.",
          },
          {
            type: "paragraph",
            text: "Then `findEarliestStartForMachine(machineId)` walks hour-by-hour (up to `1,000` search iterations safety cutoff) verifying every hour spanned by `totalTimeMin` passes all active checks:",
          },
          {
            type: "list",
            ordered: true,
            items: [
              "**Holidays & Planned Maintenance**: Rejects any day where `dailyCapacities[date].isHoliday` is true, or timestamp falls within `[startDate, endDate + 1d)` of a `MachineDowntime` record.",
              '**What-If Disruption Windows**: Rejects hours inside `machine_stopped`, `machine_group_delay`, or canceled Shift 2 (`hour >= 13` when `shiftOption === "no_shift_2"`).',
              "**Workstation Occupancy**: Rejects any hour already present in `machineHourOccupants` (1 process per spindle per hour).",
              "**Machine Group Serialization & Setup Exclusivity**: When `!allowProcessOverlap` and (`groupSerialization` or `full`), no two machines in the same `machineGroupId` may run simultaneously. When `allowProcessOverlap` is true, machining (`M`) can overlap across machines in a group, but two setup (`R`) slots in the same group still cannot occur in the exact same hour.",
              "**Global Labor Pools (`full` mode only)**: Verifies `existingSetup + setupUsedInSlot <= setterCapMin + 0.01` (or routes into operator capacity when Setter % = `0`) and `existingMachining + min(60, machiningUsedInSlot * manpowerPct) <= processCapMin + 0.01`.",
            ],
          },
        ],
      },
      {
        id: "machine-group-balancing",
        title: "4. Dynamic machine group balancing",
        blocks: [
          {
            type: "paragraph",
            text: 'When `optimizeMode === "full"` and `maxUtilizeResources === true`, the solver looks up every machine sharing the target `machineGroupId`. It evaluates `findEarliestStartForMachine()` on each sibling machine and reassigns `proc.machineId` to whichever machine yields the **strictly earliest start timestamp**. Setting `maxUtilizeResources = false` pins steps to their imported ERP machine.',
          },
        ],
      },
    ],
  },
  {
    slug: "shifts-and-labor-pools",
    title: "Shift Calendars, Setters & Operators",
    groupId: "core-scheduling",
    groupTitle: "Core Scheduling Engine",
    summary:
      "How CapaSolve models Shift 1 and Shift 2 boundaries, weekends and holidays, dedicated Setter FTEs vs. Operators, and Operator Self-Setup (0% Setter) mode.",
    readTimeMin: 5,
    updatedAt: "Dec 2026",
    keywords: [
      "shift",
      "shift 1",
      "shift 2",
      "setter",
      "operator",
      "self-setup",
      "0% setter",
      "dailyCapacities",
      "holiday",
      "weekends",
    ],
    sections: [
      {
        id: "in-30-seconds",
        title: "In 30 seconds",
        blocks: [
          {
            type: "callout",
            variant: "summary",
            title: "In 30 seconds",
            items: [
              "Standard plant operating hours run **06:00 to 20:00** (`14` working hours/day): **Shift 1** (`06:00–13:00`) and **Shift 2** (`13:00–20:00`).",
              "Saturdays and Sundays are non-working by default unless overridden in `dailyCapacities` or simulated via `weekend_overtime`.",
              "Labor is measured in **percentage FTEs**: `100%` = 60 labor-minutes/hour (1 full-time worker). Setting `globalSetterCapacity = 0` activates **Operator Self-Setup Mode**, routing setups into the operator pool.",
            ],
          },
        ],
      },
      {
        id: "shift-constants",
        title: "Fixed shift boundaries & calendar snapping",
        blocks: [
          {
            type: "table",
            headers: ["Constant", "Value", "Behavior"],
            rows: [
              [
                "`SHIFT_1_START`",
                "`6` (06:00)",
                "Earliest hour any operation can begin on a working day",
              ],
              [
                "`SHIFT_1_END` / `SHIFT_2_START`",
                "`13` (13:00)",
                "Boundary separating Shift 1 slots (`shift: 1`) from Shift 2 slots (`shift: 2`)",
              ],
              [
                "`SHIFT_2_END`",
                "`20` (20:00)",
                "End of daily production; remaining minutes carry over to next working day at 06:00",
              ],
              [
                "`WORKING_HOURS_PER_DAY`",
                "`14`",
                "Used for capacity utilization denominator (`14 * 60 = 840` min/day/machine)",
              ],
            ],
          },
          {
            type: "paragraph",
            text: "Whenever `alignToWorkingHours()` encounters an hour `< 6`, it snaps forward to `06:00` of the same day. Whenever it reaches `>= 20` (or lands on a holiday or weekend without an override), it advances to `06:00` on the next working day (up to a 365-day safety guard).",
          },
        ],
      },
      {
        id: "dual-labor-pools",
        title: "Dedicated Setters vs. Machine Operators",
        blocks: [
          {
            type: "paragraph",
            text: "Each `ScheduleSlot` consumes labor minutes from one of two global pools based on `slotType`:",
          },
          {
            type: "table",
            headers: ["Slot Type", "Phase", "Labor Demand Formula", "Default Global Pool"],
            rows: [
              [
                "`R`",
                "Setup / Tool Changeover",
                "`setupInSlot * 1.0` (100% dedicated technician attention)",
                "`globalSetterCapacity = 100%` (60 setup-min/hr = 1 Setter)",
              ],
              [
                "`M`",
                "Active Machining",
                "`machiningInSlot * proc.manpowerPct`",
                "`globalOperatorCapacity = 200%` (120 operator-min/hr = 2 Operators)",
              ],
            ],
          },
          {
            type: "formula",
            title: "Hourly Labor Pool Ceilings",
            expression: "poolMinutesPerHour = (capacityPct / 100) * 60",
            explanation:
              "For example, 150% Operator capacity allows 90 operator-minutes per clock hour across all machines (e.g. three machines each requiring 0.50 manpowerPct).",
            variables: [
              {
                symbol: "capacityPct",
                meaning:
                  "Day override if set in `dailyCapacities[YYYY-MM-DD]`, otherwise `globalSetterCapacity` or `globalOperatorCapacity`",
              },
              {
                symbol: "manpowerPct",
                meaning: "`manpowerUtilizationMin / processTimeMin` (typically 0.25 to 1.0)",
              },
            ],
          },
        ],
      },
      {
        id: "zero-setter-mode",
        title: "0% Setter Mode (Operator Self-Setup)",
        blocks: [
          {
            type: "callout",
            variant: "info",
            title: "How 0% Setter Mode works",
            text: "If your facility has no dedicated tool setters on a shift and operators perform their own machine changeovers, set **Setter Capacity to `0%`** (or trigger `DISABLE_SETTER_CONSTRAINT` from AI Recommendations). When `setterCapMin === 0`, the solver skips `globalHourSetupMinutes` checks and routes setup minutes directly into `globalHourMachiningOperatorMinutes` against `processCapMin`.",
          },
        ],
      },
    ],
  },
];
