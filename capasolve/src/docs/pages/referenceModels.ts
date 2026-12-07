import type { DocPage } from "../types";

export const referenceModelsPages: DocPage[] = [
  {
    slug: "data-models",
    title: "Domain Data Models & DB Schema",
    groupId: "engineering-reference",
    groupTitle: "Engineering Reference",
    summary:
      "Complete field-by-field reference for every CapaSolve TypeScript domain entity (`types.ts`), CSV ingestion alias, REST API validation, calculated field, and PostgreSQL table.",
    readTimeMin: 10,
    updatedAt: "Dec 2026",
    keywords: [
      "entity reference",
      "data models",
      "Order",
      "OrderProcess",
      "ScheduleSlot",
      "Machine",
      "MachineGroup",
      "MachineDowntime",
      "SetupMatrixRule",
      "MaterialInventoryItem",
      "ScrapEntry",
      "ScenarioConfig",
      "postgres",
      "schema",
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
              "Every domain interface in `src/lib/types.ts`, CSV header alias in `dataCleaner.ts`, REST payload rule in `src/api/v1/*`, and PostgreSQL table in `scripts/migrate-neon.mjs` is cataloged below.",
              "Select an entity tab to inspect its **Storage Layer**, **Writable / Required Fields**, **Derived & Read-Only Fields**, **Validation Bounds**, and **Cascade / Delete Behavior**.",
              "Open the collapsible **Reading the field specifications** fold below for conventions on IDs, ISO dates, and batch aggregation keys.",
            ],
          },
        ],
      },
      {
        id: "entity-tabs",
        title: "Interactive entity reference",
        blocks: [
          {
            type: "tabs",
            tabs: [
              {
                id: "order",
                label: "Order",
                badge: "Core",
                blocks: [
                  {
                    type: "table",
                    headers: ["Property / Aspect", "Specification"],
                    rows: [
                      ["**TypeScript Interface**", "`Order` (`src/lib/types.ts`)"],
                      [
                        "**Persistence**",
                        "`public.schedule_data.data -> orders[]` (JSONB) & Zustand `orders`",
                      ],
                      [
                        "**CSV Aggregation Key**",
                        "`${orderCode}_${step}` (`csvParser.ts`) — duplicate rows sum `orderQty` and keep earliest SOP date",
                      ],
                      [
                        "**REST Endpoints**",
                        "`GET /api/v1/orders`, `POST /api/v1/orders` (max `10,000`), `DELETE /api/v1/orders/:id`",
                      ],
                      [
                        "**Delete Behavior**",
                        "Removes the matching `Order` and cascades deletion to every `OrderProcess` referencing `o.id` or `o.orderId`",
                      ],
                    ],
                  },
                  {
                    type: "table",
                    caption: "Order Fields",
                    headers: ["Field", "Type", "Required", "Source / Notes"],
                    rows: [
                      [
                        "`id`",
                        "`string`",
                        "Yes",
                        "Internal key (`ord-${safeCode}_${step}` or API string `1..200` chars)",
                      ],
                      [
                        "`orderId`",
                        "`string`",
                        "Yes",
                        "External ERP Work Order / Job ID (CSV alias: `Order`, `Auftrag`, `WorkOrder`)",
                      ],
                      [
                        "`material`",
                        "`string`",
                        "Yes",
                        "Finished SKU or part number (e.g. `100-024-830.01-00`)",
                      ],
                      [
                        "`sopStartDate`",
                        "`string`",
                        "Yes",
                        "Earliest Start of Production release date (`YYYY-MM-DD`; defaults to today if unparseable)",
                      ],
                      [
                        "`sopStartTime`",
                        "`string`",
                        "Yes",
                        "Earliest SOP release time (`HH:mm:ss`, default `00:00:00` or `08:00:00`)",
                      ],
                      [
                        "`orderQty`",
                        "`number`",
                        "Yes",
                        "Target batch quantity (`>= 0`, finite; non-finite values coerce to `0`)",
                      ],
                      [
                        "`priority`",
                        "`OrderPriority`",
                        "Optional",
                        "`Urgent` (1) | `High` (2) | `Med` (3, default) | `Low` (4)",
                      ],
                      [
                        "`dueDate`",
                        "`string`",
                        "Optional",
                        "Target completion date (`YYYY-MM-DD`) used in OTD % KPI calculation",
                      ],
                      [
                        "`customerDueDate`",
                        "`string`",
                        "Optional",
                        "Contractual customer delivery date (`YYYY-MM-DD`)",
                      ],
                    ],
                  },
                ],
              },
              {
                id: "order-process",
                label: "OrderProcess",
                badge: "Routing",
                blocks: [
                  {
                    type: "table",
                    headers: ["Property / Aspect", "Specification"],
                    rows: [
                      ["**TypeScript Interface**", "`OrderProcess` (`src/lib/types.ts`)"],
                      [
                        "**Persistence**",
                        "`public.schedule_data.data -> processes[]` (JSONB) & Zustand `processes`",
                      ],
                      [
                        "**REST Endpoints**",
                        "`POST /api/v1/orders` (`processes[]`, max `50,000`, keyed by `orderId::processId`), `POST /api/v1/schedule/solve`",
                      ],
                      [
                        "**Hard Bounds**",
                        "`totalTimeMin` must be finite, `>= 0`, and `<= 43,200` min (`MAX_STEP_MINUTES = 30 days`)",
                      ],
                    ],
                  },
                  {
                    type: "table",
                    caption: "OrderProcess Fields",
                    headers: ["Field", "Type", "Category", "Description & Formula"],
                    rows: [
                      [
                        "`id`",
                        "`string`",
                        "Identity",
                        "Unique operation UUID (`${orderId}-${step}`)",
                      ],
                      [
                        "`orderId`",
                        "`string`",
                        "Reference",
                        "Links to parent `Order.id` or `Order.orderId`",
                      ],
                      [
                        "`processId`",
                        "`number`",
                        "Routing",
                        "Numeric step sequence (`10`, `20`, `30`); enforces predecessor chain",
                      ],
                      [
                        "`machineId`",
                        "`string`",
                        "Resource",
                        "Assigned workcenter ID (may be reassigned inside group by solver)",
                      ],
                      [
                        "`originalMachineId`",
                        "`string`",
                        "Resource",
                        "Imported ERP machine ID preserved for `resetProcessToAuto()`",
                      ],
                      [
                        "`processText`",
                        "`string`",
                        "Metadata",
                        "Operation label (e.g. `FRÄSEN: Planfräsen H-90`)",
                      ],
                      [
                        "`baseQty`",
                        "`number`",
                        "Time Base",
                        "Reference batch denominator (`>= 1`, fallback `1`)",
                      ],
                      [
                        "`setupTimeMin`",
                        "`number`",
                        "Time (`R`)",
                        "Fixed changeover duration in minutes (dynamically updated by SMED matrix)",
                      ],
                      [
                        "`processTimeMin`",
                        "`number`",
                        "Time (`M`)",
                        "Machining runtime per `baseQty` units in minutes",
                      ],
                      [
                        "`manpowerUtilizationMin`",
                        "`number`",
                        "Labor",
                        "Operator labor minutes required per `baseQty`",
                      ],
                      ["`sumV2`", "`number`", "Derived", "`(orderQty / baseQty) * processTimeMin`"],
                      [
                        "`sumV3`",
                        "`number`",
                        "Derived",
                        "`manpowerUtilizationMin * baseQty * orderQty`",
                      ],
                      ["`totalTimeMin`", "`number`", "Derived", "`setupTimeMin + sumV2`"],
                      [
                        "`manpowerPct`",
                        "`number`",
                        "Derived",
                        "`processTimeMin > 0 ? manpowerUtilizationMin / processTimeMin : 0`",
                      ],
                      [
                        "`status`",
                        '`"UNSCHEDULED" \\| "SCHEDULED"`',
                        "Solver Output",
                        "Updated by `applySlotTimes()` after every solve",
                      ],
                      [
                        "`scheduledStart` / `scheduledEnd`",
                        "`string \\| null`",
                        "Solver Output",
                        "ISO 8601 start and completion timestamps",
                      ],
                      [
                        "`isManual`",
                        "`boolean`",
                        "Planner Pin",
                        "If `true`, locked in Pass 1 and protected from auto re-routing",
                      ],
                      [
                        "`executionStatus`",
                        "Enum (6 states)",
                        "MES Floor",
                        "`QUEUED` | `PLANNED` | `IN_PROGRESS` | `PAUSED` | `COMPLETED` | `DELAYED`",
                      ],
                      [
                        "`completedQty` / `scrapQty`",
                        "`number`",
                        "MES Floor",
                        "Good output & cumulative scrap counts",
                      ],
                      [
                        "`holdReason` / `holdNotes`",
                        "`HoldReason` / `string`",
                        "MES Floor",
                        "Cause code when `PAUSED`",
                      ],
                      [
                        "`scrapReason` / `scrapHistory`",
                        "`ScrapReason` / `ScrapEntry[]`",
                        "MES Floor",
                        "Latest scrap code and full chronological scrap audit trail",
                      ],
                    ],
                  },
                ],
              },
              {
                id: "schedule-slot",
                label: "ScheduleSlot",
                badge: "Output",
                blocks: [
                  {
                    type: "table",
                    headers: ["Property / Aspect", "Specification"],
                    rows: [
                      ["**TypeScript Interface**", "`ScheduleSlot` (`src/lib/types.ts`)"],
                      [
                        "**Lifecycle**",
                        "Ephemeral computed output of `generateSchedule()` (rebuilt on solve; max `250,000` slots)",
                      ],
                      [
                        "**Slot Granularity**",
                        "1-hour clock buckets aligned between `06:00` (`SHIFT_1_START`) and `20:00` (`SHIFT_2_END`)",
                      ],
                    ],
                  },
                  {
                    type: "table",
                    caption: "ScheduleSlot Fields",
                    headers: ["Field", "Type", "Values / Calculation"],
                    rows: [
                      ["`id`", "`string`", "`${proc.id}-slot-${slotType}-${dateStr}-${hour}`"],
                      ["`processId`", "`string`", "Associated `OrderProcess.id`"],
                      ["`machineId`", "`string`", "Assigned physical machine ID"],
                      ["`date`", "`string`", "Calendar date (`YYYY-MM-DD`)"],
                      [
                        "`hourStart` / `hourEnd`",
                        "`number`",
                        "24h clock integers (e.g. `6` and `7` for 06:00–07:00)",
                      ],
                      ["`shift`", "`number`", "`1` if `hourStart < 13`, else `2`"],
                      [
                        "`slotType`",
                        '`"R" \\| "M"`',
                        "`R` = Setup/Changeover (first), `M` = Machining",
                      ],
                      [
                        "`minutesUsed`",
                        "`number`",
                        "`0..60` minutes consumed within this 1-hour bucket",
                      ],
                      [
                        "`manpowerPct`",
                        "`number`",
                        "`1.0` for `R` slots; `proc.manpowerPct` for `M` slots",
                      ],
                      [
                        "`overloaded`",
                        "`boolean`",
                        "`true` if shop-wide `M` operator-min or `R` setup-min exceeds daily capacity ceiling",
                      ],
                      [
                        "`collision`",
                        "`boolean`",
                        "`true` if `> 1` process occupies the same machine (or same group when serialized)",
                      ],
                    ],
                  },
                ],
              },
              {
                id: "machine-group",
                label: "Machine & Group",
                badge: "Assets",
                blocks: [
                  {
                    type: "table",
                    headers: ["Property / Aspect", "Specification"],
                    rows: [
                      [
                        "**TypeScript Interfaces**",
                        "`MachineGroup`, `Machine`, `MachineDowntime` (`src/lib/types.ts`)",
                      ],
                      [
                        "**DB Tables**",
                        "`public.machine_groups`, `public.machines` + JSONB inside `schedule_data`",
                      ],
                      ["**REST Endpoints**", "`GET /api/v1/machines`, `POST /api/v1/machines`"],
                      [
                        "**API Limits**",
                        "Max `1,000` machines in solve payload; `FREE`/`PRO` plan cap `100`, `ENTERPRISE` cap `500`",
                      ],
                    ],
                  },
                  {
                    type: "table",
                    caption: "Fields Across MachineGroup, Machine & MachineDowntime",
                    headers: ["Entity", "Field", "Type", "Constraint / Notes"],
                    rows: [
                      ["`MachineGroup`", "`id`", "`string`", "Unique group code (e.g. `M1`, `M2`)"],
                      ["`MachineGroup`", "`name`", "`string`", "Human-readable cell label"],
                      [
                        "`Machine`",
                        "`id`",
                        "`string`",
                        "Unique workstation code (`1..64` chars via API; `409 CONFLICT` on duplicate)",
                      ],
                      [
                        "`Machine`",
                        "`name`",
                        "`string`",
                        "Display label (`1..200` chars; defaults to `id`)",
                      ],
                      [
                        "`Machine`",
                        "`machineGroupId`",
                        "`string`",
                        "Must reference an existing `MachineGroup.id` (`404` via API if missing)",
                      ],
                      [
                        "`MachineDowntime`",
                        "`id`",
                        "`string`",
                        "Generated `dt-${timestamp}-${rand}`",
                      ],
                      [
                        "`MachineDowntime`",
                        "`machineId`",
                        "`string`",
                        "Target machine blocked for maintenance",
                      ],
                      [
                        "`MachineDowntime`",
                        "`startDate` / `endDate`",
                        "`string`",
                        "Inclusive whole days (`YYYY-MM-DD`)",
                      ],
                      ["`MachineDowntime`", "`reason`", "`string?`", "Maintenance description"],
                    ],
                  },
                ],
              },
              {
                id: "setup-and-inventory",
                label: "SetupMatrix & Inventory",
                badge: "SMED / Stock",
                blocks: [
                  {
                    type: "table",
                    caption: "SetupMatrixRule & MaterialInventoryItem",
                    headers: ["Entity", "Field", "Type", "Validation / Behavior"],
                    rows: [
                      ["`SetupMatrixRule`", "`id`", "`string`", "Max `200` chars in API"],
                      [
                        "`SetupMatrixRule`",
                        "`fromMaterial` / `toMaterial`",
                        "`string`",
                        "Material SKU or `*` wildcard (case-insensitive exact match)",
                      ],
                      [
                        "`SetupMatrixRule`",
                        "`machineGroupId`",
                        "`string?`",
                        "Optional scope; applies to all groups if omitted",
                      ],
                      [
                        "`SetupMatrixRule`",
                        "`setupTimeMin`",
                        "`number`",
                        "Changeover minutes (`0..43,200` via API)",
                      ],
                      [
                        "`SetupMatrixRule`",
                        "`description`",
                        "`string?`",
                        "Optional explanatory note (`max 500` chars via API)",
                      ],
                      [
                        "`MaterialInventoryItem`",
                        "`sku`",
                        "`string`",
                        "Matched case-insensitively or by substring against `Order.material`",
                      ],
                      [
                        "`MaterialInventoryItem`",
                        "`availableQty` / `reservedQty`",
                        "`number`",
                        "Net free stock = `Math.max(0, availableQty - reservedQty)`",
                      ],
                      [
                        "`MaterialInventoryItem`",
                        "`leadTimeDays` / `unit`",
                        "`number` / `string?`",
                        "Procurement lead time & UOM (e.g. `pcs`)",
                      ],
                    ],
                  },
                ],
              },
              {
                id: "scenario-and-scrap",
                label: "Scenario & Scrap",
                badge: "Sandbox / MES",
                blocks: [
                  {
                    type: "table",
                    caption: "ScenarioConfig, ScenarioBranch & ScrapEntry",
                    headers: ["Entity", "Field", "Type / Values", "Notes"],
                    rows: [
                      [
                        "`ScenarioConfig`",
                        "`type`",
                        "`machine_group_delay` | `machine_stopped` | `resource_unavailable` | `shift_change` | `rush_order` | `custom`",
                        "Selects disruption behavior inside `generateSchedule()`",
                      ],
                      [
                        "`ScenarioConfig`",
                        "`downtimeHours` / `groupDelayHours`",
                        "`number?`",
                        "Defaults to `24` hours from `startDate` (or `horizonStart`)",
                      ],
                      [
                        "`ScenarioConfig`",
                        "`capacityReductionPct`",
                        "`number?`",
                        "Reduces setter/operator/both pools down to a minimum `10%` floor",
                      ],
                      [
                        "`ScenarioConfig`",
                        "`shiftOption`",
                        '`"no_shift_2" \\| "weekend_overtime"`',
                        "Cancels Shift 2 (`hour >= 13`) or enables Saturday/Sunday scheduling",
                      ],
                      [
                        "`ScenarioBranch`",
                        "KPI Outputs",
                        "`makespanDays`, `totalSetupHours`, `utilizationPct`, `otdPct`",
                        "Calculated per simulated branch alongside `shiftedOrders[]`",
                      ],
                      [
                        "`ScrapEntry`",
                        "`id`, `timestamp`, `scrapQty`",
                        "`string`, ISO, `number`",
                        "Immutable event appended to `OrderProcess.scrapHistory[]`",
                      ],
                      [
                        "`ScrapEntry`",
                        "`reason`",
                        "`ScrapReason`",
                        "`SETUP_SCRAP` | `DIMENSION_OOS` | `SURFACE_FLAW` | `MATERIAL_POROSITY` | `TOOL_BREAKAGE` | `OTHER`",
                      ],
                    ],
                  },
                ],
              },
              {
                id: "postgres-tables",
                label: "PostgreSQL Tables",
                badge: "Neon DB",
                blocks: [
                  {
                    type: "table",
                    caption: "Neon PostgreSQL Schema (`public`, `auth`, `neon_auth`)",
                    headers: ["Table", "Key Columns", "Cascade / Purpose"],
                    rows: [
                      [
                        "`public.organizations`",
                        "`id` (UUID PK), `name`, `slug` (UNIQUE), `plan` (`FREE`/`PRO`/`ENTERPRISE`)",
                        "Root tenant; `DELETE` cascades every child workspace table",
                      ],
                      [
                        "`public.organization_members`",
                        "`org_id`, `user_id`, `role` (`ADMIN`/`DEVELOPER`/`GUEST`)",
                        "Unique `(org_id, user_id)`; enforced by `requireOrgContext`",
                      ],
                      [
                        "`public.invitations`",
                        "`org_id`, `email`, `role`, `token` (UNIQUE), `expires_at`, `accepted_at`",
                        "7-day invite tokens",
                      ],
                      [
                        "`public.profiles`",
                        "`id` (FK `auth.users`), `full_name`, `avatar_url`, `job_title`",
                        "Auto-synced from `neon_auth.user` via `trg_sync_neon_auth_user`",
                      ],
                      [
                        "`public.schedules` & `public.schedule_data`",
                        "`schedule_id` PK, `data` (JSONB), `updated_at`",
                        "Stores the organization's plan JSONB + microsecond version check",
                      ],
                      [
                        "`public.machine_groups` & `public.machines`",
                        "`org_id`, `code`, `name`, `is_active`",
                        "Normalized asset registry; unique `(org_id, code)`",
                      ],
                      [
                        "`public.capacity_profiles` & `daily_capacity_overrides`",
                        "`setter_capacity_pct` (10–1000), `operator_capacity_pct` (10–1000), `date`, `is_holiday`",
                        "Default profile auto-created on signup by `handle_new_user_signup()`",
                      ],
                      [
                        "`public.scheduler_configs`",
                        "`optimization_mode`, `group_serialization`, `allow_process_overlap`, `allow_sop_override`, `max_utilize_resources`, `max_prepone_weeks`",
                        "Upserted on cloud save via `syncScheduleToNeonDB()`",
                      ],
                      [
                        "`public.schedule_execution_logs`",
                        "`schedule_id`, `org_id`, `order_count`, `process_count`, `duration_ms`, `status`, `warning_count`",
                        "Audit telemetry for server-side optimization runs",
                      ],
                      [
                        "`public.api_keys`",
                        "`org_id`, `key_hash` (UNIQUE), `prefix`, `scopes`, `revoked_at`, `last_used_at`",
                        "Stores SHA-256 hashes of `cap_live_` keys",
                      ],
                      [
                        "`public.rate_limits`",
                        "`key`, `window_start`, `count`",
                        "Shared fixed-window rate limiter for API keys, AI, and client errors",
                      ],
                      [
                        "`public.audit_logs` & `public.subscriptions`",
                        "`action`, `details`, `stripe_customer_id`, `status`",
                        "Compliance trail and subscription metadata",
                      ],
                    ],
                  },
                ],
              },
            ],
          },
          {
            type: "fold",
            summary: "Reading the field names, ID conventions & safety coercions",
            blocks: [
              {
                type: "list",
                items: [
                  "**Dual Order Key (`id` vs `orderId`)**: Orders created in the CSV importer or UI have an internal `id` (`ord-1023801_10`) and an ERP number `orderId` (`1023801`). Both `generateSchedule()` and `handleDeleteOrderApi()` match against either key.",
                  "**OrderProcess Foreign Reference**: Inside `csvParser.ts`, `process.orderId` stores the generated internal `ord-...` ID, whereas `addWorkOrder()` stores the trimmed ERP `orderIdStr`—so `orderMap` in `scheduler.ts` indexes orders by both `o.id` and `o.orderId`.",
                  "**Numeric Safety**: `toSafeNumber()` in `csvParser.ts` rejects `NaN`, `Infinity`, and negative numbers, falling back to `0` (or `1` for `baseQty`) so corrupted CSV cells cannot cause infinite loops.",
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];
