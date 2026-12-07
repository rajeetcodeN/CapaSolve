import type { DocPage } from "../types";

export const planningShopFloorPages: DocPage[] = [
  {
    slug: "gantt-and-andon",
    title: "Interactive Gantt & Andon Mode",
    groupId: "planning-shop-floor",
    groupTitle: "Planning & Shop Floor",
    summary:
      "Visualize R/M slots across Hour, Week, and Year horizons, drag-and-drop manual pins, detect collisions, and project 60s auto-refreshing Andon wallboards.",
    readTimeMin: 5,
    updatedAt: "Dec 2026",
    keywords: [
      "gantt",
      "HourView",
      "WeekView",
      "YearView",
      "andon",
      "drag and drop",
      "pin",
      "collision",
      "overloaded",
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
              "`/gantt` renders every machine grouped by `MachineGroup` across **Day (Hour)**, **Week**, and **Month/Year** views with `compact`, `normal`, and `wide` zoom levels.",
              "Each operation renders distinct **Setup (`R`)** and **Machining (`M`)** segments; overloaded or colliding hours are flagged visually.",
              "**Andon Wall Display** mode switches `/gantt` into a dark fullscreen shop-floor monitor that re-runs the scheduler every **60 seconds**.",
            ],
          },
        ],
      },
      {
        id: "manual-pinning-and-collisions",
        title: "Manual pinning & drag-and-drop behavior",
        blocks: [
          {
            type: "paragraph",
            text: "When you drag an operation block to a new machine or start hour on the Gantt timeline, `updateSlotSchedule(processId, newMachineId, newStartDateStr, newStartHour)` sets `isManual = true`, computes a new `scheduledStart`/`scheduledEnd`, and immediately re-runs `generateSchedule()`.",
          },
          {
            type: "list",
            items: [
              "**Pass 1 Locking**: Manually pinned steps keep their exact `machineId` and start time while other unpinned operations flow around them.",
              "**Collision Flagging**: If two pinned operations overlap on the same machine-hour (or same machine group when `!allowProcessOverlap`), every affected slot receives `collision: true` and surfaces a warning.",
              "**Releasing a Pin**: Click **Reset to Auto** (`resetProcessToAuto`) to restore `originalMachineId` and let Pass 2 choose the earliest conflict-free slot.",
            ],
          },
        ],
      },
      {
        id: "andon-wall-display",
        title: "Andon wall display mode",
        blocks: [
          {
            type: "paragraph",
            text: "Click **Andon Display** on `/gantt` to mount a live factory TV view. It displays a live clock, date, and a 60-second countdown timer that calls `runScheduler()` on every cycle. Press `Esc` (or click Exit) to return to interactive planner mode.",
          },
        ],
      },
    ],
  },
  {
    slug: "capacity-and-oee",
    title: "Capacity, Monthly, Pivot & OEE",
    groupId: "planning-shop-floor",
    groupTitle: "Planning & Shop Floor",
    summary:
      "Balance hourly Setter/Operator capacity, manage monthly plant holidays, inspect Pivot Load Matrices, and measure OEE & setup ratios.",
    readTimeMin: 5,
    updatedAt: "Dec 2026",
    keywords: [
      "capacity",
      "monthly",
      "pivot",
      "oee",
      "analytics",
      "dailyCapacities",
      "utilization",
      "holiday",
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
              "**Capacity Planner (`/capacity`)** charts per-hour scheduled Setter and Operator percentages against ceiling lines and lets you configure global or per-day overrides.",
              "**Monthly Planner (`/monthly`)** provides a calendar grid of daily machine loads, holiday toggles, and SOP delivery risk indicators.",
              "**Pivot (`/pivot`)** and **Analytics (`/analytics`)** provide tabular Raw/Grouped/Load Matrix breakdowns alongside OEE and setup-to-run ratio charts.",
            ],
          },
        ],
      },
      {
        id: "four-analytical-views",
        title: "Choosing the right planning view",
        blocks: [
          {
            type: "table",
            headers: ["Route", "Primary View", "Key Actions"],
            rows: [
              [
                "`/capacity`",
                "Hourly stacked bar + limit line chart & day-level pivot matrix",
                "Adjust `globalSetterCapacity`, `globalOperatorCapacity`, or per-day `setter` / `process` / `isHoliday`",
              ],
              [
                "`/monthly`",
                "Calendar-month master fulfillment grid",
                "Toggle holidays (auto-zeros Setter & Operator to `0%`), toggle solver flags (`allowProcessOverlap`, `allowSopOverride`, `maxUtilizeResources`)",
              ],
              [
                "`/pivot`",
                "Multi-tab tabular spreadsheets (`Raw`, `Grouped`, `Load Matrix`)",
                "Filter by Order, Machine, or date range using `dd-MM-yyyy` / `HH:mm:ss` formatting",
              ],
              [
                "`/analytics`",
                "OEE, machine utilization, setup ratio, and labor load charts",
                "Filter by Machine Group, inspect bottleneck utilization, run/reset shop-floor demo progress",
              ],
            ],
          },
          {
            type: "callout",
            variant: "info",
            title: "Holiday override behavior",
            text: "When `setDailyCapacity(dateStr, { isHoliday: true })` is called, `store.ts` automatically forces both `setter: 0` and `process: 0` for that date, and `isNonWorkingDay()` skips the entire calendar day during scheduling.",
          },
        ],
      },
    ],
  },
  {
    slug: "scenario-sandbox",
    title: "What-If Sandbox & AI Diagnostics",
    groupId: "planning-shop-floor",
    groupTitle: "Planning & Shop Floor",
    summary:
      "Simulate 5 disruption types on isolated branches, quantify shifted/expedited orders, run Mistral AI bottleneck analysis, and promote winning plans to live production.",
    readTimeMin: 6,
    updatedAt: "Dec 2026",
    keywords: [
      "sandbox",
      "what-if",
      "simulateScenario",
      "mistral",
      "ai",
      "breakdown",
      "rush order",
      "shift change",
      "ShiftedOrderImpact",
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
              "`simulateScenario()` clones your current processes into isolated `baselineProcs` and `scenarioProcs` arrays—live production data is untouched until you click **Commit to Live Production**.",
              "Supports **5 scenario types**: `machine_group_delay`, `machine_stopped`, `resource_unavailable`, `shift_change`, and `rush_order`.",
              "AI Bottleneck Diagnostics (`analyzeScheduleWithAI()`) calls **Mistral AI** securely via `requestMistralAiAnalysisServerFn` (rate-limited per org) with an automatic offline rule-based fallback.",
            ],
          },
        ],
      },
      {
        id: "five-scenario-types",
        title: "Supported what-if scenario modes",
        blocks: [
          {
            type: "table",
            headers: ["ScenarioType", "Configuration Inputs", "Solver Effect"],
            rows: [
              [
                "`machine_group_delay`",
                "`machineGroupId`, `groupDelayHours` (default 24h), `startDate`",
                "Blocks every machine in the target group during `[start, start + hours)`",
              ],
              [
                "`machine_stopped`",
                "`machineId`, `downtimeHours` (default 24h), `startDate`",
                "Blocks the specified machine; supports 1-click **Machine Divert** to an alternate sibling machine",
              ],
              [
                "`resource_unavailable`",
                "`resourceType` (`setter` | `operator` | `both`), `capacityReductionPct` (default 50%)",
                "Scales `globalSetterCapacity`, `globalOperatorCapacity`, and `dailyCapacities` down (min floor `10%`)",
              ],
              [
                "`shift_change`",
                "`shiftOption`: `no_shift_2` | `weekend_overtime`",
                "`no_shift_2` restricts hours to `06:00–13:00`; `weekend_overtime` unlocks Saturdays & Sundays",
              ],
              [
                "`rush_order`",
                "`rushOrderId`",
                "Elevates matching order/process to rank #1 in `sortedProcesses`, revealing displaced jobs",
              ],
            ],
          },
        ],
      },
      {
        id: "impact-kpis-and-ai",
        title: "Impact diffing & Mistral AI recommendations",
        blocks: [
          {
            type: "paragraph",
            text: "`simulateScenario()` compares baseline vs. scenario start timestamps and emits a `ShiftedOrderImpact` entry whenever `|scenStartMs - baseStartMs| > 0.2 hours`, classifying each impacted order as `delayed` or `expedited` alongside `makespanDays`, `totalSetupHours`, `utilizationPct`, and `otdPct`.",
          },
          {
            type: "paragraph",
            text: "Clicking **Run AI Scenario Solver** posts a summarized telemetry prompt (never raw PII) to `requestMistralAiAnalysisServerFn`. Rate-limited via `AI_REQUESTS_PER_HOUR` (default `60/hr/org`). Returns structured bottlenecks and 1-click `actionType` fixes (`CHANGE_OPTIMIZATION_MODE`, `DISABLE_SETTER_CONSTRAINT`, `PREPONE_ORDERS`, `REBALANCE_GROUPS`). If the server Mistral key is unset or unreachable, CapaSolve falls back cleanly to a rule-based analyzer.",
          },
        ],
      },
    ],
  },
  {
    slug: "shop-floor-kiosk",
    title: "Shop-Floor Execution & Kiosk",
    groupId: "planning-shop-floor",
    groupTitle: "Planning & Shop Floor",
    summary:
      "Live dispatch tracking on `/status`, touch-optimized `/kiosk` terminal with supervisor PIN lock, material stock readiness, scrap logging, and Job Traveler Sheets.",
    readTimeMin: 5,
    updatedAt: "Dec 2026",
    keywords: [
      "kiosk",
      "status",
      "shop floor",
      "mes",
      "scrap",
      "holdReason",
      "material readiness",
      "job traveler",
      "pin lock",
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
              "**Shop Floor Status (`/status`)** gives supervisors a batch dispatch console to release orders, update priorities, and monitor live completion % via `calculateExecutionStats()`.",
              "**Operator Kiosk (`/kiosk`)** renders a distraction-free workstation terminal (without the app sidebar) showing active jobs, upcoming queue (`slice(0, 5)`), shift clock, and touch buttons.",
              "Even `GUEST` (Floor Operator) accounts have `canDispatchFloor: true` and `canLogScrap: true`, allowing shop-floor reporting without modifying the master schedule.",
            ],
          },
        ],
      },
      {
        id: "kiosk-and-inventory",
        title: "Kiosk controls, PIN lock & material readiness",
        blocks: [
          {
            type: "list",
            items: [
              "**Fullscreen & Supervisor PIN Lock**: Supervisors can enter fullscreen mode and lock the kiosk to a single machine using an in-memory session PIN (`lockPin`), preventing accidental machine switching.",
              "**Material Readiness Gating**: `checkMaterialReadiness(sku, requiredQty)` checks `available = max(0, availableQty - reservedQty)` against `materialsInventory` and returns `READY`, `LOW_STOCK`, `SHORTAGE`, or `UNTRACKED` (if SKU is not in inventory).",
              "**Job Traveler Sheet**: Printable shop-floor traveler (`JobTravelerSheet.tsx`) containing order number, material SKU, routing operation, machine code, setup/run times, and sign-off fields.",
            ],
          },
        ],
      },
      {
        id: "holds-and-scrap",
        title: "Hold reasons & scrap audit history",
        blocks: [
          {
            type: "table",
            headers: ["Enum", "Allowed Codes"],
            rows: [
              [
                "`HoldReason`",
                "`TOOLING_ISSUE`, `MACHINE_FAULT`, `MATERIAL_DEFECT`, `OPERATOR_PAUSE`, `QUALITY_CHECK`, `OTHER`",
              ],
              [
                "`ScrapReason`",
                "`SETUP_SCRAP`, `DIMENSION_OOS`, `SURFACE_FLAW`, `MATERIAL_POROSITY`, `TOOL_BREAKAGE`, `OTHER`",
              ],
            ],
          },
          {
            type: "paragraph",
            text: "Every `logScrap()` call increments `process.scrapQty` and appends an immutable `ScrapEntry` (`id`, `timestamp`, `orderId`, `processId`, `machineId`, `scrapQty`, `reason`, `notes`, `loggedBy`) to `process.scrapHistory`.",
          },
        ],
      },
    ],
  },
];
