import type { DocPage } from "../types";

export const operationsApiPages: DocPage[] = [
  {
    slug: "rbac-and-teams",
    title: "Team Roles, Permissions & Invites",
    groupId: "operations-integration",
    groupTitle: "Operations & Integration",
    summary:
      "Role-based access control matrix across ADMIN, DEVELOPER, and GUEST users, 7-day invitation tokens, and server-side role enforcement.",
    readTimeMin: 4,
    updatedAt: "Dec 2026",
    keywords: [
      "rbac",
      "permissions",
      "admin",
      "developer",
      "guest",
      "invitations",
      "team management",
      "requireOrgContext",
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
              "CapaSolve enforces three roles (`ADMIN`, `DEVELOPER`, `GUEST`) both in UI hooks (`usePermissions()`) and on the server (`requireOrgContext(token, requiredRoles)`).",
              "Workspace Admins invite colleagues via **Settings -> Team Members & Plant Access**, generating 7-day token links (`/signup?invite=inv_...`).",
              "REST API keys (`cap_live_...`) operate with `DEVELOPER` privileges—they can read/write orders and solve schedules, but cannot manage team members or delete the workspace.",
            ],
          },
        ],
      },
      {
        id: "permissions-matrix",
        title: "Role permissions matrix",
        blocks: [
          {
            type: "table",
            headers: ["Permission / Capability", "`ADMIN`", "`DEVELOPER`", "`GUEST` (Operator)"],
            rows: [
              ["Modify schedules & Gantt pins (`canModifySchedules`)", "Yes", "Yes", "No"],
              ["Run APS solver (`canRunSolver`)", "Yes", "Yes", "No"],
              ["Upload / clear CSV data (`canUploadData`, `canClearData`)", "Yes", "Yes", "No"],
              ["Edit SMED setup matrix (`canModifySetupMatrix`)", "Yes", "Yes", "No"],
              [
                "Dispatch shop floor & log scrap (`canDispatchFloor`, `canLogScrap`)",
                "Yes",
                "Yes",
                "Yes",
              ],
              [
                "Invite / remove team members (`createInvitationServerFn`)",
                "Yes (Server-enforced)",
                "No",
                "No",
              ],
              [
                "Create / revoke REST API keys (`createApiKeyServerFn`)",
                "Yes (Server-enforced)",
                "No",
                "No",
              ],
              [
                "Export or delete workspace (`exportWorkspaceServerFn` / `delete`)",
                "Yes (Server-enforced)",
                "No",
                "No",
              ],
              ["Dev diagnostics (`canAccessDevTools`, `canBypassPlanLimits`)", "No", "Yes", "No"],
            ],
          },
        ],
      },
      {
        id: "invitation-lifecycle",
        title: "Invitation & membership rules",
        blocks: [
          {
            type: "list",
            items: [
              "**7-Day Expiration**: `neonDb.createInvitation()` generates a 64-hex random `inv_` token expiring `7 * 24 * 60 * 60 * 1000 ms` after creation.",
              "**Visibility**: Only `ADMIN` users receive pending invitation tokens from `listTeamServerFn`; non-admins see the member roster only.",
              "**Self-Removal Guard**: `removeMemberServerFn` blocks an admin from deleting their own membership (`memberUserId === ctx.userId`), preventing orphaned workspaces.",
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "cloud-sync-and-backups",
    title: "Cloud Sync, Concurrency & Backups",
    groupId: "operations-integration",
    groupTitle: "Operations & Integration",
    summary:
      "Optimistic concurrency (`cloudVersion`), dirty-state fingerprinting (`planHash`), Neon S3 backups, and GDPR workspace JSON export/deletion.",
    readTimeMin: 5,
    updatedAt: "Dec 2026",
    keywords: [
      "cloud sync",
      "saveToCloud",
      "loadFromCloud",
      "autoLoadFromCloud",
      "optimistic concurrency",
      "409 conflict",
      "s3",
      "backup",
      "gdpr",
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
              "Every organization owns a single primary schedule document (`public.schedule_data`) serialized with an atomic microsecond `version` derived from `updated_at`.",
              "Saving compares `expectedVersion` in SQL (`WHERE ... = expectedVersion`); if a colleague saved first, `saveToCloud()` surfaces a conflict prompt rather than silently overwriting their work.",
              "Every cloud save also writes a redundant JSON backup to Neon S3 object storage (`{orgId}/scheduler-state.json`).",
            ],
          },
        ],
      },
      {
        id: "optimistic-concurrency",
        title: "How optimistic concurrency & `planHash` work",
        blocks: [
          {
            type: "paragraph",
            text: "`planHash()` computes an FNV-1a fingerprint over user-editable plan inputs (`orders`, `processes` excluding solver-derived dates/status unless `isManual`, `machines`, `machineGroups`, `setupMatrixRules`, `materialsInventory`, `machineDowntimes`, capacity, and solver flags). Re-running the solver on an already-loaded plan does **not** mark the browser dirty.",
          },
          {
            type: "list",
            ordered: true,
            items: [
              "**On Sign-In (`autoLoadFromCloud`)**: Fetches the server plan. If `res.version === cloudVersion`, it does nothing. If the browser has unsaved local edits (`hasUnsavedChanges`), it keeps local edits and shows a non-destructive toast with a **Load saved plan** action.",
              "**On Save (`saveToCloud`)**: Sends `stateJson` (capped at `4 MB` for Vercel serverless body limits) and `expectedVersion` to `saveStateToCloud`. If `syncScheduleToNeonDB` returns `conflict: true`, the user chooses whether to overwrite (`force: true`) or keep the server's version.",
              '**On S3 Fallback (`loadStateFromCloud`)**: If `public.schedule_data` has no row yet, the server falls back to `getAsset("${orgId}/scheduler-state.json")` from Neon S3.',
            ],
          },
        ],
      },
      {
        id: "exports-and-gdpr",
        title: "Local backups, exports & GDPR erasure",
        blocks: [
          {
            type: "table",
            headers: ["Action", "Location", "Output / Effect"],
            rows: [
              [
                "Export Schedule CSV / Excel",
                "Top bar `ExportButton`",
                "Downloads `CapaSolve_Schedule_YYYY-MM-DD.csv` (with formula-injection escaping) or `.xlsx` (`Production Schedule` + `KPI Summary` sheets)",
              ],
              [
                "System Backup / Restore JSON",
                "Settings -> Backup & Restore",
                "Exports/restores full client snapshot (`orders`, `processes`, `setupMatrixRules`, `materialsInventory`, `machines`, `dailyCapacities`, flags)",
              ],
              [
                "Full Workspace Export",
                "Settings -> Workspace data (`ADMIN`)",
                "`exportWorkspaceServerFn`: exports `organization`, `members`, `invitations`, API key prefixes, `auditLog`, and saved `plan` (secrets excluded)",
              ],
              [
                "Permanent Workspace Deletion",
                "Settings -> Workspace data (`ADMIN`)",
                "`deleteWorkspaceServerFn`: requires typing exact `organization.name`, deletes `organizations` row (cascading all child tables) and deletes the S3 backup object",
              ],
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "rest-api-and-webhooks",
    title: "REST API v1 & Outbound Webhooks",
    groupId: "operations-integration",
    groupTitle: "Operations & Integration",
    summary:
      "Authenticate with scoped `cap_live_` API keys, integrate all 8 `/api/v1/*` endpoints, handle rate limits & 409 conflicts, and verify HMAC-SHA256 webhook signatures.",
    readTimeMin: 6,
    updatedAt: "Dec 2026",
    keywords: [
      "api",
      "rest",
      "cap_live_",
      "x-api-key",
      "rate limit",
      "webhook",
      "hmac",
      "X-CapaSolve-Signature",
      "scopes",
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
              "Generate API keys (`cap_live_` + 48 hex chars, 192 bits of entropy) under **Settings -> API Keys**. Raw keys are displayed once; only SHA-256 hashes are stored in `public.api_keys`.",
              "Authenticate with `X-API-Key: cap_live_...` or `Authorization: Bearer cap_live_...`. Keys enforce scopes (`read`, `write`, `solve`) and **100 requests/minute/key** shared via `public.rate_limits`.",
              "Outbound webhooks sign JSON payloads with HMAC-SHA256 in `X-CapaSolve-Signature: sha256=<hex_digest>`.",
            ],
          },
        ],
      },
      {
        id: "endpoints-catalog",
        title: "REST API v1 endpoints",
        blocks: [
          {
            type: "table",
            headers: ["Method", "Path", "Required Scope", "Behavior"],
            rows: [
              [
                "`POST`",
                "`/api/v1/schedule/solve` *(alias `/api/v1/schedules/solve`)*",
                "`solve`",
                "Stateless finite-capacity solve over `{ orders, processes, machines?, ...flags }`; enforces `PLAN_TIERS` order/machine bounds",
              ],
              [
                "`GET`",
                "`/api/v1/orders?q=TERM`",
                "`read`",
                "Returns workspace orders (optional case-insensitive filter on `id`, `orderId`, `material`)",
              ],
              [
                "`POST`",
                "`/api/v1/orders`",
                "`write`",
                "Upserts `orders` (by `id`, max 10,000) and optional `processes` (by `orderId::processId`, max 50,000) with optimistic concurrency (`409` on conflict)",
              ],
              [
                "`DELETE`",
                "`/api/v1/orders/:id`",
                "`write`",
                "Deletes matching order (by `id` or `orderId`) and all child process steps (`404` if missing)",
              ],
              [
                "`GET`",
                "`/api/v1/machines`",
                "`read`",
                "Returns `{ machineGroups, machines }` from the organization's saved plan",
              ],
              [
                "`POST`",
                "`/api/v1/machines`",
                "`write`",
                "Adds `{ id, machineGroupId, name? }` (`404` if group missing, `409` if machine ID exists)",
              ],
              [
                "`GET`",
                "`/api/v1/capacity`",
                "`read`",
                "Returns `globalSetterCapacity`, `globalOperatorCapacity`, and `dailyCapacities`",
              ],
              [
                "`POST`",
                "`/api/v1/capacity/overrides`",
                "`write`",
                "Sets one day's override (`date` `YYYY-MM-DD`, `setterCapacityPct` 0–1000, `operatorCapacityPct` 0–1000, `isHoliday`)",
              ],
            ],
          },
          {
            type: "code",
            language: "bash",
            title: "Example: Upsert Orders and Solve via cURL",
            code: `curl -X POST https://YOUR-DOMAIN/api/v1/orders \\
  -H "X-API-Key: $CAPASOLVE_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "orders": [{ "id": "WO-1001", "orderId": "1001", "material": "100-024-830.01-00", "orderQty": 120, "sopStartDate": "2026-12-01", "sopStartTime": "06:00:00" }],
    "processes": [{ "id": "WO-1001-10", "orderId": "WO-1001", "processId": 10, "machineId": "603012", "setupTimeMin": 30, "processTimeMin": 2.5, "baseQty": 1, "sumV2": 300, "totalTimeMin": 330, "manpowerPct": 0.5 }]
  }'`,
          },
        ],
      },
      {
        id: "rate-limiting-headers",
        title: "Rate limiting & payload caps",
        blocks: [
          {
            type: "table",
            headers: ["Header / Limit", "Value", "Description"],
            rows: [
              [
                "`X-RateLimit-Limit`",
                "`100`",
                "Requests allowed per 60-second fixed window per API key",
              ],
              ["`X-RateLimit-Remaining`", "`0..100`", "Remaining requests in current window"],
              [
                "`X-RateLimit-Reset`",
                "Seconds",
                "Seconds until window resets (also sent as `Retry-After` on `429`)",
              ],
              [
                "`MAX_API_BODY_BYTES`",
                "`5 MB`",
                "Requests exceeding 5 MB return `413 PAYLOAD_TOO_LARGE`",
              ],
            ],
          },
        ],
      },
      {
        id: "outbound-webhooks",
        title: "Outbound webhooks & HMAC verification",
        blocks: [
          {
            type: "paragraph",
            text: "The webhook dispatcher (`src/lib/webhook-dispatcher.ts`) supports four event types: `schedule.updated`, `job.delayed`, `order.completed`, and `capacity.overload`. Every delivery sets `User-Agent: CapaSolve-Webhook-Dispatcher/1.0`, `X-CapaSolve-Event`, and—when a secret is configured—`X-CapaSolve-Signature: sha256=<hex_digest>` computed with Web Crypto HMAC-SHA256.",
          },
          {
            type: "code",
            language: "typescript",
            title: "Verifying X-CapaSolve-Signature in Node / TypeScript",
            code: `import { verifyWebhookSignature } from "@/lib/webhook-dispatcher";

const isValid = await verifyWebhookSignature(
  process.env.WEBHOOK_SECRET!,
  rawRequestBody,
  request.headers.get("X-CapaSolve-Signature") || ""
);`,
          },
        ],
      },
    ],
  },
];
