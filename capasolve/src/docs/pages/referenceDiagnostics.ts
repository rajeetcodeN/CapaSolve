import type { DocPage } from "../types";

export const referenceDiagnosticsPages: DocPage[] = [
  {
    slug: "diagnostics-and-errors",
    title: "Solver Warnings & Error Codes",
    groupId: "engineering-reference",
    groupTitle: "Engineering Reference",
    summary:
      "Every non-fatal solver warning, Data Cleaning Hub validation severity, authentication failure, and REST API HTTP error code with remediation steps.",
    readTimeMin: 6,
    updatedAt: "Dec 2026",
    keywords: [
      "warnings",
      "error codes",
      "overload",
      "collision",
      "401",
      "403",
      "409",
      "429",
      "413",
      "BAD_REQUEST",
      "CONFLICT",
      "PLAN_LIMIT_EXCEEDED",
      "RATE_LIMIT_EXCEEDED",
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
              "Solver warnings are **non-fatal**: `generateSchedule()` returns `slots` plus a `warnings[]` array flagging labor overloads, machine collisions, or skipped oversized steps.",
              "Data Cleaning Hub scores files from `100` downward (`-15` per `critical`, `-5` per `warning`, `-1` per `info`).",
              "REST API v1 errors always return `{ success: false, error: { code, message, details, timestamp } }`.",
            ],
          },
        ],
      },
      {
        id: "solver-warnings",
        title: "Solver warnings (`ScheduleResult.warnings`)",
        blocks: [
          {
            type: "table",
            headers: ["Warning Prefix", "Trigger Condition", "How to Resolve"],
            rows: [
              [
                "`Operator overload, whole shop | ...`",
                "Total `M`-slot `minutesUsed * manpowerPct` in one hour exceeds `processCapMin = (dayCap.process / 100) * 60` (can occur around manual pins or `pre`/`workstation` modes)",
                "Switch to `full` optimization mode, increase Operator % on `/capacity`, or unpin overlapping jobs",
              ],
              [
                "`Setup Technician Overload | ...`",
                "Total `R`-slot `minutesUsed` in one hour exceeds `setterCapMin = (dayCap.setter / 100) * 60`",
                "Increase Setter % on `/capacity`, set Setter % to `0` for Self-Setup mode, or enable SMED rules",
              ],
              [
                "`Collision on workstation <id> at ...`",
                "`> 1` operation occupies the same `machineId + date + hourStart` (usually caused by dragging two manual pins into the same hour)",
                "Drag one conflicting block to an open slot or click **Reset to Auto**",
              ],
              [
                "`Group collision on <groupId> at ...`",
                '`> 1` operation runs simultaneously inside the same `machineGroupId` while `(groupSerialization || optimizeMode === "full") && !allowProcessOverlap`',
                "Enable **Allow Process Overlap** or unpin the conflicting manual override",
              ],
              [
                "`Step <id> skipped: duration ... min is invalid or longer than 30 days.`",
                "`totalTimeMin` is `NaN`, `< 0`, `Infinity`, or `> 43,200` minutes (`MAX_STEP_MINUTES`)",
                "Check `Order QTY`, `Base-Qty`, and `Process time` in the CSV—ensure `Base-Qty` is not abnormally tiny relative to `Order QTY`",
              ],
              [
                "`Step <id> skipped: the schedule reached 250000 hourly slots.`",
                "Total generated `ScheduleSlot` count hit `MAX_TOTAL_SLOTS` (`250,000`)",
                "Split multi-year runs into smaller planning horizons or adjust `Base-Qty` / cycle durations",
              ],
            ],
          },
        ],
      },
      {
        id: "rest-api-errors",
        title: "REST API v1 HTTP error codes",
        blocks: [
          {
            type: "table",
            headers: ["HTTP", "Code", "Typical Cause", "Action"],
            rows: [
              [
                "`400`",
                "`BAD_REQUEST` / `INVALID_PAYLOAD` / `INVALID_JSON`",
                "Malformed JSON or Zod schema violation (e.g. invalid `YYYY-MM-DD`, missing `id`)",
                "Inspect `error.details[]` for exact field path messages",
              ],
              [
                "`401`",
                "`UNAUTHORIZED`",
                "Missing `X-API-Key` / `Bearer` header, wrong prefix, or revoked/unknown key",
                "Verify key starts with `cap_live_` and is not revoked under Settings -> API Keys",
              ],
              [
                "`403`",
                "`FORBIDDEN`",
                "Key lacks required scope (`read`, `write`, `solve`) or plan disallows API access",
                "Create a key with the required scope",
              ],
              [
                "`403`",
                "`PLAN_LIMIT_EXCEEDED` *(returned `400` in solve)*",
                "Orders or machines exceed workspace `PLAN_TIERS` bounds",
                "Reduce batch size below `maxOrders` / `maxMachines`",
              ],
              [
                "`404`",
                "`NOT_FOUND`",
                "Unknown API path, order ID not found on `DELETE`, or `machineGroupId` missing on `POST /machines`",
                "Verify endpoint URL and create parent `MachineGroup` first",
              ],
              [
                "`409`",
                "`CONFLICT`",
                "Optimistic concurrency version mismatch during save, or duplicate machine `id` on `POST /machines`",
                "Retry the `GET` -> modify -> `POST` cycle with fresh state",
              ],
              [
                "`413`",
                "`PAYLOAD_TOO_LARGE`",
                "Request body exceeds `5 MB` (`MAX_API_BODY_BYTES`)",
                "Chunk large order imports into batches of `<= 10,000` orders",
              ],
              [
                "`429`",
                "`RATE_LIMIT_EXCEEDED`",
                "Exceeded `100` requests/min for the API key",
                "Wait `Retry-After` seconds before retrying",
              ],
              [
                "`500`",
                "`INTERNAL_ERROR`",
                "Unhandled server exception (logged + reported to Sentry if configured)",
                "Check `/api/health` and server logs",
              ],
            ],
          },
        ],
      },
      {
        id: "health-and-telemetry",
        title: "Health endpoint & client error reporting",
        blocks: [
          {
            type: "paragraph",
            text: 'Use `GET /api/health` for uptime checks—it runs `SELECT 1` against Neon Postgres and returns `200 { status: "ok", db: "ok" }` or `503 { status: "degraded", db: "error" }`. Browser uncaught errors are posted to `POST /api/client-errors` (rate-limited at `30 req/min/IP`, `16 KB` body cap) and forwarded to structured server logs and Sentry when server error telemetry is configured.',
          },
        ],
      },
    ],
  },
  {
    slug: "constraints-limits-glossary",
    title: "Hard Limits, Formulas & Glossary",
    groupId: "engineering-reference",
    groupTitle: "Engineering Reference",
    summary:
      "Exact system bounds, plan limits, duration & utilization formulas, known solver behaviors, and manufacturing APS terminology.",
    readTimeMin: 6,
    updatedAt: "Dec 2026",
    keywords: [
      "limits",
      "bounds",
      "formulas",
      "sumV2",
      "sumV3",
      "manpowerPct",
      "glossary",
      "smed",
      "sop",
      "oee",
      "PLAN_TIERS",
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
              "Every solver and API boundary enforces explicit safety caps (`MAX_STEP_MINUTES = 43,200`, `MAX_TOTAL_SLOTS = 250,000`, `1,000`-hour search cutoff, `5 MB` API payload, `4 MB` cloud state payload).",
              "During the beta, `FREE` and `PRO` share the same generous limits (`2,000` orders, `100` machines, `365`-day horizon); `ENTERPRISE` raises caps to `10,000` orders and `500` machines.",
            ],
          },
        ],
      },
      {
        id: "system-limits",
        title: "Hard limits & plan bounds",
        blocks: [
          {
            type: "table",
            headers: ["Limit / Constant", "Value", "Where Enforced"],
            rows: [
              [
                "`MAX_STEP_MINUTES`",
                "`43,200` min (30 days)",
                "`scheduler.ts`: single step exceeding 30 days is skipped as unschedulable",
              ],
              [
                "`MAX_TOTAL_SLOTS`",
                "`250,000` slots",
                "`scheduler.ts`: stops allocating further hourly slots once reached",
              ],
              [
                "Search iteration cutoff",
                "`1,000` hourly probes",
                "`findEarliestStartForMachine()` breaks after 1,000 iterations to prevent browser freeze",
              ],
              [
                "`MAX_ORDERS_PER_REQUEST` / `PROCESSES`",
                "`10,000` / `50,000`",
                "`orders.ts` & `schedule.ts` Zod schemas",
              ],
              [
                "`PLAN_TIERS.FREE` & `PRO`",
                "`2,000` orders · `100` machines · `365` days · `30s` timeout",
                "`plan-limits.ts`",
              ],
              [
                "`PLAN_TIERS.ENTERPRISE`",
                "`10,000` orders · `500` machines · `1,095` days · `120s` timeout",
                "`plan-limits.ts`",
              ],
              [
                "`MAX_API_BODY_BYTES` / `MAX_STATE_BYTES`",
                "`5 MB` / `4 MB`",
                "`server.ts` / `sync.server.ts` (Vercel body limit safety)",
              ],
              [
                "`RATE_LIMIT_PER_MINUTE`",
                "`100 req/min` (API), `60 req/hr` (AI), `30 req/min` (errors)",
                "`router.ts`, `ai-service.ts`, `server.ts`",
              ],
              ["`maxPreponeWeeks`", "`0..52` weeks", "`schedule.ts` & `schedules.server.ts`"],
            ],
          },
        ],
      },
      {
        id: "core-formulas",
        title: "Exact calculation formulas",
        blocks: [
          {
            type: "formula",
            title: "Total Machining & Operation Duration",
            expression:
              "sumV2 = (orderQty / baseQty) * processTimeMin   |   totalTimeMin = setupTimeMin + sumV2",
            explanation:
              "Setup time (`R`) is fixed per operation batch (or overridden by SMED `SetupMatrixRule`), whereas machining runtime (`M`) scales linearly with `orderQty / baseQty`.",
          },
          {
            type: "formula",
            title: "Operator Utilization Ratio",
            expression:
              "manpowerPct = processTimeMin > 0 ? manpowerUtilizationMin / processTimeMin : 0",
            explanation:
              "Determines how much of the global Operator pool (`globalOperatorCapacity`) each hour of active machining consumes (for example, 1 operator tending 2 machines = `0.5`).",
          },
          {
            type: "formula",
            title: "CSV Data Health Score",
            expression:
              "healthScore = max(0, 100 - 15 * criticalCount - 5 * warningCount - 1 * infoCount)",
            explanation: "Computed by `validateCSVData()` prior to cleaning and import.",
          },
        ],
      },
      {
        id: "known-behaviours",
        title: "Known solver & platform behaviours",
        blocks: [
          {
            type: "list",
            items: [
              "**Hour-Boundary Snapping**: Dynamic Pass 2 start times round up to whole hours (`:00`) when a predecessor finishes mid-hour (`getMinutes() > 0`).",
              "**Setup + Machining Split Slot**: When `setupTimeMin` ends mid-hour (e.g. 45 min setup), the solver emits both an `R` slot (`45 min`) and an `M` slot (`15 min`) inside that same clock hour.",
              "**Same-Material Cap**: When `setupMatrixRules` is active and the same `material` runs twice consecutively on the same machine, setup time is capped at `Math.min(proc.setupTimeMin, 10)` minutes.",
              "**Untracked Inventory**: If a part SKU does not exist in `materialsInventory`, `checkMaterialReadiness()` returns `UNTRACKED` rather than falsely flagging a shortage.",
            ],
          },
        ],
      },
      {
        id: "glossary",
        title: "Manufacturing & APS glossary",
        blocks: [
          {
            type: "table",
            headers: ["Term", "Definition in CapaSolve"],
            rows: [
              [
                "**SOP (Start of Production)**",
                "Earliest release date/time an order may begin unless `allowSopOverride` preponement is enabled.",
              ],
              [
                "**R-Slot (Rüstzeit)**",
                'Hourly `ScheduleSlot` (`slotType: "R"`) representing fixed machine tooling/changeover time consuming Setter capacity.',
              ],
              [
                "**M-Slot (Maschinenzeit)**",
                'Hourly `ScheduleSlot` (`slotType: "M"`) representing active production runtime consuming Operator capacity.',
              ],
              [
                "**SMED**",
                "Single-Minute Exchange of Die — sequence-dependent changeover rules (`SetupMatrixRule`) and 72h material batching.",
              ],
              [
                "**Setter vs. Operator**",
                "Two distinct labor pools: Setters handle `R` changeovers (`100%` per machine); Operators run `M` cycles (`manpowerPct` per machine).",
              ],
              [
                "**Preponement (`allowSopOverride`)**",
                "Pulling orders earlier than their nominal SOP release date up to `maxPreponeWeeks` when upstream machine capacity is idle.",
              ],
              [
                "**OTD (On-Time Delivery %)**",
                "Percentage of scheduled orders whose last operation finishes on or before `dueDate` / `customerDueDate`.",
              ],
              [
                "**Andon Display**",
                "Fullscreen dark-theme shop-floor monitor view on `/gantt` that auto-solves every 60 seconds.",
              ],
            ],
          },
        ],
      },
    ],
  },
];
