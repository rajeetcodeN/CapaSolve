import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent } from "@/components/ui/card";
import { Terminal, Code2, Link2, AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/api-reference")({
  head: () => ({
    meta: [
      { title: "API Reference | CapaSolve" },
      {
        name: "description",
        content: "Integrate CapaSolve scheduling solver into your ERP system via API endpoints.",
      },
    ],
  }),
  component: ApiReferencePage,
});

const ENDPOINTS: Array<{ method: string; path: string; scope: string; description: string }> = [
  {
    method: "POST",
    path: "/api/v1/schedule/solve",
    scope: "solve",
    description: "Run the finite-capacity solver on the orders/processes/machines in the body.",
  },
  {
    method: "GET",
    path: "/api/v1/orders?q=TERM",
    scope: "read",
    description: "List your workspace's work orders (optional search on id, order no., material).",
  },
  {
    method: "POST",
    path: "/api/v1/orders",
    scope: "write",
    description: "Upsert work orders (and optional process steps) by id.",
  },
  {
    method: "DELETE",
    path: "/api/v1/orders/:id",
    scope: "write",
    description: "Remove a work order and its process steps.",
  },
  {
    method: "GET",
    path: "/api/v1/machines",
    scope: "read",
    description: "List the machine groups and machines of your saved plan.",
  },
  {
    method: "POST",
    path: "/api/v1/machines",
    scope: "write",
    description: "Add a machine to an existing machine group (id, machineGroupId, name).",
  },
  {
    method: "GET",
    path: "/api/v1/capacity",
    scope: "read",
    description: "Global setter and operator capacity and per-day overrides.",
  },
  {
    method: "POST",
    path: "/api/v1/capacity/overrides",
    scope: "write",
    description:
      "Set the capacity of one day (date, setterCapacityPct, operatorCapacityPct, isHoliday).",
  },
];

const pre =
  "bg-muted p-3.5 rounded-lg text-xs text-foreground/90 font-mono border border-border/40 overflow-x-auto whitespace-pre";

function ApiReferencePage() {
  return (
    <div className="flex-1 py-16 px-6 relative bg-gradient-to-b from-background via-muted/10 to-background text-left">
      <div className="max-w-3xl mx-auto space-y-8 relative z-10">
        <div className="space-y-3">
          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-foreground">
            API Reference
          </h1>
          <p className="text-muted-foreground text-xs">
            Connect CapaSolve to your ERP or MES. Workspace admins create API keys in Settings.
          </p>
        </div>

        <Card className="border-border/60 bg-card/60 backdrop-blur-md shadow-sm">
          <CardContent className="pt-6 space-y-6 text-sm text-muted-foreground leading-relaxed">
            <section className="space-y-3">
              <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                <Code2 className="h-4.5 w-4.5 text-primary" />
                Authentication & rate limits
              </h3>
              <p>
                Create a key under <strong>Settings → API Keys</strong> (workspace admins). The key
                is shown once. Store it in your integration's secret store. Send it on every
                request:
              </p>
              <pre className={pre}>X-API-Key: cap_live_••••••••••••••••••••••••</pre>
              <p className="text-xs">
                <code>Authorization: Bearer cap_live_…</code> is also accepted. Each key has scopes
                (<code>read</code>, <code>write</code>, <code>solve</code>) and is limited to{" "}
                <strong>100 requests per minute</strong>. Responses include{" "}
                <code>X-RateLimit-Limit</code>, <code>X-RateLimit-Remaining</code> and{" "}
                <code>X-RateLimit-Reset</code>; a <code>429</code> includes <code>Retry-After</code>
                . Request bodies are limited to 5 MB.
              </p>
            </section>

            <section className="space-y-3">
              <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                <Link2 className="h-4.5 w-4.5 text-primary" />
                Endpoints
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border border-border/40 rounded-lg">
                  <thead className="bg-muted/60 text-foreground">
                    <tr>
                      <th className="p-2 text-left">Method</th>
                      <th className="p-2 text-left">Path</th>
                      <th className="p-2 text-left">Scope</th>
                      <th className="p-2 text-left">Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ENDPOINTS.map((e) => (
                      <tr key={e.method + e.path} className="border-t border-border/40">
                        <td className="p-2 font-mono font-semibold">{e.method}</td>
                        <td className="p-2 font-mono">{e.path}</td>
                        <td className="p-2 font-mono">{e.scope}</td>
                        <td className="p-2">{e.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                <Terminal className="h-4.5 w-4.5 text-primary" />
                Example: push orders, then solve
              </h3>
              <pre className={pre}>{`curl -X POST https://YOUR-DOMAIN/api/v1/orders \\
  -H "X-API-Key: $CAPASOLVE_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"orders":[{"id":"WO-1001","orderId":"1001","material":"100-024-830",
        "orderQty":50,"sopStartDate":"2026-12-01","sopStartTime":"06:00:00"}]}'`}</pre>
              <pre className={pre}>{`curl -X POST https://YOUR-DOMAIN/api/v1/schedule/solve \\
  -H "X-API-Key: $CAPASOLVE_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"orders":[...],"processes":[...],"machines":[...],"optimizationMode":"full"}'`}</pre>
              <p className="text-xs">
                Solve options: <code>optimizationMode</code> (<code>full</code> |{" "}
                <code>workstation</code> | <code>pre</code>), <code>groupSerialization</code>,{" "}
                <code>allowProcessOverlap</code>, <code>allowSopOverride</code>,{" "}
                <code>maxUtilizeResources</code>, <code>maxPreponeWeeks</code> (0–52),{" "}
                <code>globalSetterCapacity</code>, <code>globalOperatorCapacity</code>,{" "}
                <code>dailyCapacities</code>, <code>setupMatrixRules</code> (material-change setup
                times). Order and machine counts are limited by your plan.
              </p>
            </section>

            <section className="space-y-3">
              <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                <AlertTriangle className="h-4.5 w-4.5 text-primary" />
                Errors
              </h3>
              <pre className={pre}>{`{ "success": false,
  "error": { "code": "UNAUTHORIZED", "message": "Invalid API key.",
             "details": null, "timestamp": "2026-11-26T10:00:00.000Z" } }`}</pre>
              <p className="text-xs">
                Codes: <code>400 BAD_REQUEST / INVALID_PAYLOAD / INVALID_JSON</code>,{" "}
                <code>401 UNAUTHORIZED</code>, <code>403 FORBIDDEN</code> (missing scope or plan),{" "}
                <code>404 NOT_FOUND</code>, <code>409 CONFLICT</code>,{" "}
                <code>413 PAYLOAD_TOO_LARGE</code>, <code>429 RATE_LIMIT_EXCEEDED</code>,{" "}
                <code>500 INTERNAL_ERROR</code>.
              </p>
            </section>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
