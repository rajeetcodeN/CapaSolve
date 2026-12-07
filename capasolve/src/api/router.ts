import { authenticateApiKey, type ApiScope } from "@/lib/api/auth";
import { checkRateLimit } from "@/lib/rate-limit.server";
import { reportServerError } from "@/lib/monitoring.server";
import { handleScheduleSolveApi } from "./v1/schedule";
import { handleGetOrdersApi, handlePostOrdersApi, handleDeleteOrderApi } from "./v1/orders";
import { handleGetMachinesApi, handlePostMachineApi } from "./v1/machines";
import { handleGetCapacityApi, handlePostCapacityOverrideApi } from "./v1/capacity";

/**
 * REST API gateway for ERP / MES integrations (`/api/v1/*`).
 *
 * Auth: `X-API-Key: cap_live_...` (or `Authorization: Bearer cap_live_...`). Keys are stored as
 * SHA-256 hashes in public.api_keys and are scoped to one organization.
 * Rate limit: 100 requests / minute / key, shared across all server instances.
 */

export interface ApiRequestOptions {
  headers: Record<string, string>;
  method: string;
  path: string;
  body?: unknown;
  queryParams?: Record<string, string>;
}

export interface ApiResponse {
  status: number;
  body: unknown;
  headers?: Record<string, string>;
}

export const RATE_LIMIT_PER_MINUTE = 100;

export function formatApiError(code: string, message: string, details?: unknown) {
  return {
    success: false,
    error: {
      code,
      message,
      details: details ?? null,
      timestamp: new Date().toISOString(),
    },
  };
}

function extractApiKey(headers: Record<string, string>): string | undefined {
  const direct = headers["x-api-key"];
  if (direct) return direct;
  const auth = headers["authorization"];
  if (auth && /^Bearer\s+/i.test(auth)) return auth.replace(/^Bearer\s+/i, "");
  return undefined;
}

type Handler = (orgId: string, req: ApiRequestOptions, plan: string) => Promise<ApiResponse>;

interface Route {
  method: string;
  match: (path: string) => boolean;
  scope: ApiScope;
  handler: Handler;
}

const ORDER_ID_PREFIX = "/api/v1/orders/";

const routes: Route[] = [
  {
    method: "POST",
    match: (p) => p === "/api/v1/schedule/solve" || p === "/api/v1/schedules/solve",
    scope: "solve",
    handler: async (_orgId, req, plan) => {
      const result = handleScheduleSolveApi(req.body, plan);
      return { status: result.success ? 200 : 400, body: result };
    },
  },
  {
    method: "GET",
    match: (p) => p === "/api/v1/orders",
    scope: "read",
    handler: async (orgId, req) => ({
      status: 200,
      body: await handleGetOrdersApi(orgId, req.queryParams?.q),
    }),
  },
  {
    method: "POST",
    match: (p) => p === "/api/v1/orders",
    scope: "write",
    handler: (orgId, req) => handlePostOrdersApi(orgId, req.body),
  },
  {
    method: "DELETE",
    match: (p) => p.startsWith(ORDER_ID_PREFIX) && p.length > ORDER_ID_PREFIX.length,
    scope: "write",
    handler: (orgId, req) =>
      handleDeleteOrderApi(orgId, decodeURIComponent(req.path.slice(ORDER_ID_PREFIX.length))),
  },
  {
    method: "GET",
    match: (p) => p === "/api/v1/machines",
    scope: "read",
    handler: (orgId) => handleGetMachinesApi(orgId),
  },
  {
    method: "POST",
    match: (p) => p === "/api/v1/machines",
    scope: "write",
    handler: (orgId, req) => handlePostMachineApi(orgId, req.body),
  },
  {
    method: "GET",
    match: (p) => p === "/api/v1/capacity",
    scope: "read",
    handler: (orgId) => handleGetCapacityApi(orgId),
  },
  {
    method: "POST",
    match: (p) => p === "/api/v1/capacity/overrides",
    scope: "write",
    handler: (orgId, req) => handlePostCapacityOverrideApi(orgId, req.body),
  },
];

export async function handleApiRouteRequest(opts: ApiRequestOptions): Promise<ApiResponse> {
  const method = opts.method.toUpperCase();
  const path = opts.path.replace(/\/+$/, "") || "/";

  const route = routes.find((r) => r.method === method && r.match(path));
  if (!route) {
    return {
      status: 404,
      body: formatApiError("NOT_FOUND", `API route ${method} ${path} not found.`),
    };
  }

  try {
    // 1. Authentication (DB-backed API keys)
    const auth = await authenticateApiKey(extractApiKey(opts.headers));
    if (!auth.ctx) {
      return {
        status: auth.status || 401,
        body: formatApiError(
          auth.status === 403 ? "FORBIDDEN" : "UNAUTHORIZED",
          auth.error || "Authentication failed",
        ),
      };
    }

    // 2. Rate limiting (shared across instances)
    const rl = await checkRateLimit(`api:${auth.ctx.keyId}`, RATE_LIMIT_PER_MINUTE, 60);
    const rateHeaders = {
      "X-RateLimit-Limit": String(rl.limit),
      "X-RateLimit-Remaining": String(rl.remaining),
      "X-RateLimit-Reset": String(rl.resetInSec),
    };
    if (!rl.allowed) {
      return {
        status: 429,
        headers: { ...rateHeaders, "Retry-After": String(rl.resetInSec) },
        body: formatApiError(
          "RATE_LIMIT_EXCEEDED",
          `Rate limit exceeded. Try again in ${rl.resetInSec}s.`,
        ),
      };
    }

    // 3. Scope check
    if (!auth.ctx.scopes.includes(route.scope)) {
      return {
        status: 403,
        headers: rateHeaders,
        body: formatApiError("FORBIDDEN", `This API key lacks the '${route.scope}' scope.`),
      };
    }

    // 4. Dispatch
    const res = await route.handler(auth.ctx.orgId, { ...opts, method, path }, auth.ctx.plan);
    return { ...res, headers: { ...rateHeaders, ...(res.headers || {}) } };
  } catch (err) {
    reportServerError(err, { source: "api-v1", method, path });
    return { status: 500, body: formatApiError("INTERNAL_ERROR", "Internal server error.") };
  }
}
