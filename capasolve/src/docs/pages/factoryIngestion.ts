import type { DocPage } from "../types";

export const factoryIngestionPages: DocPage[] = [
  {
    slug: "workspaces-and-auth",
    title: "Workspaces, Sign-In & Onboarding",
    groupId: "factory-ingestion",
    groupTitle: "Factory Setup & Ingestion",
    summary:
      "How Neon Auth, Google OAuth callback reconciliation, first-party `/api/auth` proxying, and automatic workspace provisioning work.",
    readTimeMin: 5,
    updatedAt: "Dec 2026",
    keywords: [
      "auth",
      "neon auth",
      "google oauth",
      "login",
      "signup",
      "invite",
      "password reset",
      "workspace",
      "bootstrapAccountServerFn",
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
              "Authentication uses **Neon Auth (Managed Better Auth)** proxied through `/api/auth/*` on the same origin so session cookies remain first-party.",
              "Every new self-serve signup automatically provisions an isolated `organizations` tenant, an `ADMIN` membership row, and a default capacity profile.",
              "Joining an existing plant requires an invitation token (`/signup?invite=inv_...`) matching the invited email address.",
            ],
          },
        ],
      },
      {
        id: "auth-flows",
        title: "Sign-in & onboarding paths",
        blocks: [
          {
            type: "table",
            headers: ["Route", "Purpose", "Server Backing"],
            rows: [
              [
                "`/login`",
                "Email/password sign-in and Google OAuth trigger",
                "`/api/auth/sign-in/email`, `syncUserSession(true)`",
              ],
              [
                "`/signup`",
                "Create a new plant workspace or accept an `?invite=` token",
                "`bootstrapAccountServerFn`, `acceptInvitationServerFn`",
              ],
              [
                "`/auth/callback`",
                "OAuth redirect target; reconciles session & pending invites",
                "`verifyOAuthCallbackServerFn`, `neon_auth.session`",
              ],
              [
                "`/forgot-password`",
                "Requests password reset email via Neon Auth",
                "`/api/auth/forget-password`",
              ],
              [
                "`/reset-password`",
                "Applies new password using email reset token",
                "`/api/auth/reset-password`",
              ],
            ],
          },
        ],
      },
      {
        id: "invite-cleanup",
        title: "How invited users avoid duplicate workspaces",
        blocks: [
          {
            type: "paragraph",
            text: "When a user verifies their email during signup, the database trigger `on_auth_user_created` creates a personal workspace automatically. If they arrived via an invitation link, `savePendingSignup()` caches the invite token locally (valid for 14 days). Immediately after sign-in, `acceptInvitationServerFn` adds them to the inviting organization and cleans up the empty personal organization—provided no other members or schedules exist inside it.",
          },
          {
            type: "callout",
            variant: "warning",
            title: "Email match requirement",
            text: "Invitation acceptance checks `inviteData.invitation.email.trim().toLowerCase() === user.email.trim().toLowerCase()`. Signing in with a different Google or email address will be rejected to prevent unauthorized tenant access.",
          },
        ],
      },
      {
        id: "browser-isolation",
        title: "Shared-browser workspace hygiene",
        blocks: [
          {
            type: "paragraph",
            text: '`claimLocalWorkspace(userId, orgId)` tags persisted browser data with `workspaceOwner = "${userId}:${orgId}"`. If a different account signs in on the same browser, `resetLocalWorkspace()` immediately wipes local orders, processes, machines, and cloud version hashes while keeping only `theme` and `language`.',
          },
        ],
      },
    ],
  },
  {
    slug: "csv-data-cleaning",
    title: "ERP CSV Ingestion & Cleaning Hub",
    groupId: "factory-ingestion",
    groupTitle: "Factory Setup & Ingestion",
    summary:
      "Detailed specification for delimiter detection, EN/DE ERP column mapping, date normalization, health scoring, rule-based repairs, and batch aggregation.",
    readTimeMin: 6,
    updatedAt: "Dec 2026",
    keywords: [
      "csv",
      "tsv",
      "dataCleaner",
      "csvParser",
      "detectColumnMapping",
      "validateCSVData",
      "cleanCSVData",
      "healthScore",
      "dayMonthOrder",
      "sap",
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
              "`detectCSVFormat()` inspects the first 5 lines to auto-select **Comma (`,`)**, **Semicolon (`;`)**, or **Tab (`\\t`)** delimiters.",
              "`detectColumnMapping()` matches English, German SAP (`Auftrag`, `Vorgang`, `Rüstzeit`, `Bearbeitungszeit`, `Arbeitsplatz`), and custom ERP column names automatically.",
              "`validateCSVData()` scores file hygiene from **0 to 100** and flags `critical` (`-15`), `warning` (`-5`), and `info` (`-1`) issues before import.",
            ],
          },
        ],
      },
      {
        id: "column-aliases",
        title: "Detected ERP column aliases",
        blocks: [
          {
            type: "table",
            headers: ["Mapping Key", "Standard Header", "Auto-Detected Aliases (Case-Insensitive)"],
            rows: [
              [
                "`order`",
                "`Order`",
                "`order`, `order id`, `auftrag`, `job id`, `workorder`, `order no`, `job no`, `auftragsnummer`",
              ],
              [
                "`material`",
                "`Material`",
                "`material`, `part`, `materialnr`, `part id`, `product code`, `item`, `part number`, `materialnumber`",
              ],
              [
                "`processId`",
                "`Order Process ID`",
                "`process id`, `step`, `vorgang`, `order process id`, `operation`, `processstep`, `step no`, `step number`",
              ],
              [
                "`qty`",
                "`Order QTY`",
                "`qty`, `quantity`, `menge`, `order qty`, `volume`, `targetqty`, `order quantity`",
              ],
              [
                "`sopStartDate`",
                "`SOP Start Date`",
                "`sop date`, `start date`, `sop-startdatum`, `sop start date`, `releasedate`, `date sop`",
              ],
              [
                "`machine`",
                "`Machine`",
                "`machine`, `arbeitsplatz`, `machine id`, `assembly line`, `production line`, `work center`, `cell`, `resource`, `station`, `line`, `linie`, `assembly`",
              ],
              [
                "`setupTime`",
                "`Set up Time (Not related to any qty)`",
                "`set up time (not related to any qty)`, `setup`, `rustzeit`, `setup duration`, `preptime`, `setup time`, `setup (mins)`",
              ],
              [
                "`processTime`",
                "`Process time (related to qty)`",
                "`process time (related to qty)`, `process time`, `bearbeitungszeit`, `processing duration`, `cycletime`, `process time (mins)`",
              ],
              [
                "`baseQty`",
                "`Base-Qty each process`",
                "`base-qty each process`, `base qty`, `basis`, `base`",
              ],
              [
                "`manpower`",
                "`Manpower Utilization`",
                "`manpwer utilization`, `manpower utilization`, `manpower`, `bediener`, `crewsize`, `operator load`, `manpower %`, `manpower utilization in %`",
              ],
            ],
          },
        ],
      },
      {
        id: "date-and-priority-parsing",
        title: "Date normalization & priority detection",
        blocks: [
          {
            type: "paragraph",
            text: "`parseAndNormalizeDate()` and `parseSOPDate()` convert international date strings into ISO `YYYY-MM-DD`: German dotted dates (`DD.MM.YYYY`), ISO (`YYYY-MM-DD`), and slashed/dashed numeric dates (`DD/MM/YYYY`, `DD-MM-YYYY`). Numeric dates assume **day-first** unless the second segment exceeds 12 (`dayMonthOrder(first, second)` flips `06/15/2026` to June 15).",
          },
          {
            type: "table",
            headers: ["CSV Priority Text", "Normalized `OrderPriority`"],
            rows: [
              ["Contains `urg`, `dringend`, or equals `1`", "`Urgent`"],
              ["Contains `high`, `hoch`, or equals `2`", "`High`"],
              ["Contains `med`, `mittel`, equals `3`, or omitted", "`Med`"],
              ["Contains `low`, `niedrig`, or equals `4`", "`Low`"],
            ],
          },
        ],
      },
      {
        id: "cleaning-and-prompt-commands",
        title: "Rule-based repairs & natural-language commands",
        blocks: [
          {
            type: "paragraph",
            text: "Inside `/orders` -> **CSV Data Upload & Cleaning Hub** (`DataCleaningHub.tsx`), you can apply deterministic cleanup rules (`cleanCSVData()`), review heuristic anomaly suggestions (`generateAISuggestions()`), or run bulk command transformations (`runCustomPromptCleaning()`):",
          },
          {
            type: "code",
            language: "text",
            title: "Supported Bulk Command Patterns in Cleaning Hub",
            code: `assign 603012 to milling
set setup time to 25 where process time is 0
change setup time to 45 for material 100-024-830
double quantity for order 1023801
clean all spaces`,
          },
          {
            type: "fold",
            summary: "Exact batch aggregation & duration formulas in `parseCSVData()`",
            blocks: [
              {
                type: "paragraph",
                text: "Rows with matching `${orderCode}_${step}` are aggregated before scheduling: `orderQty` values are summed, the earliest `sopStartDate` wins, and numeric fields pass through `toSafeNumber()` (rejecting `NaN`, `Infinity`, and negatives). Then `sumV2 = (orderQty / baseQty) * processTimeMin`, `manpowerPct = manpowerUtilizationMin / processTimeMin`, and `totalTimeMin = setupTimeMin + sumV2`.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "workcenters-and-downtime",
    title: "Machines, Groups & Maintenance",
    groupId: "factory-ingestion",
    groupTitle: "Factory Setup & Ingestion",
    summary:
      "Configure interchangeable machine groups, add workstations, block out whole-day maintenance windows, and execute breakdown re-routing.",
    readTimeMin: 4,
    updatedAt: "Dec 2026",
    keywords: [
      "machine",
      "machineGroup",
      "MachineDowntime",
      "maintenance",
      "breakdown",
      "re-route",
      "seedData",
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
              "A **`MachineGroup`** represents a pool of functionally interchangeable workcenters (default seeds: `M1` and `M2`).",
              "When `maxUtilizeResources` is enabled in `full` mode, the solver automatically balances load across all machines in the same `machineGroupId`.",
              "Adding a **`MachineDowntime`** record blocks `[startDate, endDate]` inclusive on **only that machine**, forcing the solver to route around maintenance days.",
            ],
          },
        ],
      },
      {
        id: "default-seed-topology",
        title: "Default plant topology",
        blocks: [
          {
            type: "table",
            headers: ["Machine ID", "Name", "Machine Group", "Role"],
            rows: [
              ["`603012`", "`603012`", "`M1`", "Primary M1 CNC workcenter"],
              [
                "`605001`",
                "`605001`",
                "`M1`",
                "Parallel M1 workcenter (eligible for M1 balancing)",
              ],
              ["`603010`", "`603010`", "`M2`", "Primary M2 finishing / drilling workcenter"],
              [
                "`603011`",
                "`603011`",
                "`M2`",
                "Parallel M2 workcenter (eligible for M2 balancing)",
              ],
            ],
          },
        ],
      },
      {
        id: "maintenance-and-reroute",
        title: "Planned maintenance & breakdown re-routing",
        blocks: [
          {
            type: "paragraph",
            text: "On `/machines`, each workstation exposes two operational actions:",
          },
          {
            type: "list",
            items: [
              "**Schedule Maintenance (`addMachineDowntime`)**: Select inclusive `startDate` and `endDate` (`YYYY-MM-DD`) plus an optional reason. Internally converted to `[startOfStartDate, startOfDayAfterEndDate)` in local milliseconds and evaluated in `findEarliestStartForMachine()`.",
              '**Breakdown & Re-route Assistant**: Filters all incomplete operations (`executionStatus !== "COMPLETED"`) assigned to the failed machine, lists compatible sibling machines sharing the same `machineGroupId`, reassigns `machineId`, resets `status` to `UNSCHEDULED`, and triggers `runScheduler()`.',
            ],
          },
          {
            type: "callout",
            variant: "info",
            title: "Note on `/shifts` route",
            text: "The standalone `/shifts` prototype view is gated to `import.meta.env.DEV` only; in production, all solver-connected maintenance windows live on `/machines` and daily shift capacity overrides live on `/capacity` and `/monthly`.",
          },
        ],
      },
    ],
  },
  {
    slug: "changeover-matrix",
    title: "SMED Changeover & Setup Matrix",
    groupId: "factory-ingestion",
    groupTitle: "Factory Setup & Ingestion",
    summary:
      "Minimize non-productive tool swaps with sequence-dependent `SetupMatrixRule` transitions, wildcard matching, group scoping, and 72-hour auto-clustering.",
    readTimeMin: 5,
    updatedAt: "Dec 2026",
    keywords: [
      "smed",
      "setup matrix",
      "changeover",
      "SetupMatrixRule",
      "getSequenceSetupTime",
      "clustering",
      "fromMaterial",
      "toMaterial",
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
              "A **`SetupMatrixRule`** overrides a process step's static catalog `setupTimeMin` based on which `material` ran immediately prior on that same machine.",
              "Rules support `*` wildcards for `fromMaterial` / `toMaterial` and optional `machineGroupId` scoping.",
              "Running two identical materials back-to-back on the same machine automatically caps setup time at `Math.min(proc.setupTimeMin, 10)` minutes.",
            ],
          },
        ],
      },
      {
        id: "rule-resolution-order",
        title: "How `getSequenceSetupTime()` evaluates rules",
        blocks: [
          {
            type: "paragraph",
            text: "When `allocateSlotsForProcess()` places a step on `proc.machineId`, it looks up `lastMaterialPerMachine.get(proc.machineId)`. If a previous material exists and `setupMatrixRules.length > 0`, `getSequenceSetupTime()` returns the `setupTimeMin` of the **first matching rule** in array order where:",
          },
          {
            type: "list",
            ordered: true,
            items: [
              "`!rule.machineGroupId || rule.machineGroupId === machineGroupId`",
              '`rule.fromMaterial === "*" || rule.fromMaterial.toLowerCase() === fromMaterial.toLowerCase()`',
              '`rule.toMaterial === "*" || rule.toMaterial.toLowerCase() === toMaterial.toLowerCase()`',
            ],
          },
          {
            type: "callout",
            variant: "tip",
            title: "Rule ordering matters",
            text: "Place specific material-to-material rules (e.g., `100-024-830.01-00` -> `100-024-830.02-00` = `45` min) **before** your catch-all `*` -> `*` rule (`15` min), because `rules.find()` stops at the first match.",
          },
        ],
      },
      {
        id: "matrix-csv-import-export",
        title: "CSV template & bulk import/export",
        blocks: [
          {
            type: "paragraph",
            text: "Manage rules visually under **Settings -> Setup Changeover Matrix** (`SetupMatrixConfig.tsx`), or download/upload CSV rules using these exact columns:",
          },
          {
            type: "code",
            language: "csv",
            title: "setup_matrix_template.csv",
            code: `fromMaterial,toMaterial,machineGroupId,setupTimeMin,description
"*","*",,15,"Default baseline changeover"
"100-024-830.01-00","100-024-830.02-00","M1",45,"Heavy die tooling swap"
"RAW-STEE-01","RAW-ALUM-02",,60,"Material cleanout and coolant purge"`,
          },
          {
            type: "paragraph",
            text: "The solver tracks cumulative savings in `ScheduleResult.totalSetupMinutesSaved = Math.max(0, baselineSetupTotalMinutes - actualSetupTotalMinutes)`.",
          },
        ],
      },
    ],
  },
];
