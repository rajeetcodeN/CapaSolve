import { describe, it, expect, vi, beforeEach } from "vitest";
import { PLAN_TIERS } from "../plan-limits";
import type { NeonScheduleData } from "../db-service";

// ---- In-memory fakes for the database layer -------------------------------------------------
const VALID_KEY = "cap_live_" + "a".repeat(48);
const READONLY_KEY = "cap_live_" + "b".repeat(48);
const FREE_PLAN_KEY = "cap_live_" + "c".repeat(48);
const REVOKED_KEY = "cap_live_" + "d".repeat(48);

const keyHashes = new Map<
  string,
  { id: string; org_id: string; scopes: string[]; plan: string; revoked?: boolean }
>();
const rateCounts = new Map<string, number>();

vi.mock("../neon", () => {
  const sql = (strings: TemplateStringsArray, ...values: unknown[]) => {
    const q = strings.join("?");
    if (q.includes("FROM public.api_keys ak")) {
      const rec = keyHashes.get(values[0] as string);
      return Promise.resolve(rec && !rec.revoked ? [rec] : []);
    }
    if (q.includes("UPDATE public.api_keys")) return Promise.resolve([]);
    if (q.includes("INSERT INTO public.rate_limits")) {
      const k = `${values[0]}@${values[1]}`;
      const c = (rateCounts.get(k) || 0) + 1;
      rateCounts.set(k, c);
      return Promise.resolve([{ count: c }]);
    }
    return Promise.resolve([]);
  };
  return { sql, neonDb: {} };
});

// Tenant-scoped schedule storage
type OrdersBody = { data: { orders: Array<{ id: string }> } };
const tenantData = new Map<string, NeonScheduleData>();
vi.mock("../db-service", () => ({
  fetchScheduleFromNeonDB: async (orgId: string) => {
    const d = tenantData.get(orgId);
    return d ? { success: true, data: structuredClone(d) } : { success: false, data: null };
  },
  syncScheduleToNeonDB: async (orgId: string, _name: string, data: NeonScheduleData) => {
    tenantData.set(orgId, structuredClone(data));
    return { success: true, scheduleId: `sched-${orgId}` };
  },
}));

import { handleApiRouteRequest } from "../../api/router";
import { hashApiKey } from "../api/auth";

beforeEach(async () => {
  keyHashes.clear();
  rateCounts.clear();
  tenantData.clear();
  keyHashes.set(await hashApiKey(VALID_KEY), {
    id: "key-1",
    org_id: "org-alpha",
    scopes: ["read", "write", "solve"],
    plan: "ENTERPRISE",
  });
  keyHashes.set(await hashApiKey(READONLY_KEY), {
    id: "key-2",
    org_id: "org-beta",
    scopes: ["read"],
    plan: "ENTERPRISE",
  });
  keyHashes.set(await hashApiKey(FREE_PLAN_KEY), {
    id: "key-3",
    org_id: "org-free",
    scopes: ["read"],
    plan: "FREE",
  });
  keyHashes.set(await hashApiKey(REVOKED_KEY), {
    id: "key-4",
    org_id: "org-alpha",
    scopes: ["read"],
    plan: "ENTERPRISE",
    revoked: true,
  });
});

const get = (key: string | undefined, path = "/api/v1/orders") =>
  handleApiRouteRequest({ headers: key ? { "x-api-key": key } : {}, method: "GET", path });

describe("REST API gateway — authentication", () => {
  it("rejects requests without an API key", async () => {
    const res = await get(undefined);
    expect(res.status).toBe(401);
  });

  it("rejects unknown, malformed and legacy demo keys", async () => {
    for (const k of [
      "demo-api-key",
      "cs_test_dev_alpha_9921",
      "cap_live_short",
      "cap_live_" + "z".repeat(48),
    ]) {
      expect((await get(k)).status).toBe(401);
    }
  });

  it("rejects revoked keys", async () => {
    expect((await get(REVOKED_KEY)).status).toBe(401);
  });

  it("accepts keys of free workspaces during the beta", async () => {
    expect((await get(FREE_PLAN_KEY)).status).toBe(200);
  });

  it("rejects keys for plans without API access", async () => {
    PLAN_TIERS.FREE.allowApiKeyAccess = false;
    try {
      expect((await get(FREE_PLAN_KEY)).status).toBe(403);
    } finally {
      PLAN_TIERS.FREE.allowApiKeyAccess = true;
    }
  });

  it("accepts Authorization: Bearer as well as X-API-Key", async () => {
    const res = await handleApiRouteRequest({
      headers: { authorization: `Bearer ${VALID_KEY}` },
      method: "GET",
      path: "/api/v1/orders",
    });
    expect(res.status).toBe(200);
  });

  it("enforces key scopes", async () => {
    const res = await handleApiRouteRequest({
      headers: { "x-api-key": READONLY_KEY },
      method: "POST",
      path: "/api/v1/orders",
      body: { orders: [{ id: "o1" }] },
    });
    expect(res.status).toBe(403);
  });
});

describe("REST API gateway — tenant isolation", () => {
  it("stores orders per organization and never leaks them to another tenant", async () => {
    const post = await handleApiRouteRequest({
      headers: { "x-api-key": VALID_KEY },
      method: "POST",
      path: "/api/v1/orders",
      body: { orders: [{ id: "alpha-1", orderId: "A-100", material: "M1" }] },
    });
    expect(post.status).toBe(200);

    const alpha = await get(VALID_KEY);
    expect((alpha.body as OrdersBody).data.orders.map((o) => o.id)).toEqual(["alpha-1"]);

    const beta = await get(READONLY_KEY);
    expect((beta.body as OrdersBody).data.orders).toEqual([]);
  });

  it("upserts orders by id and deletes them", async () => {
    const headers = { "x-api-key": VALID_KEY };
    await handleApiRouteRequest({
      headers,
      method: "POST",
      path: "/api/v1/orders",
      body: { orders: [{ id: "x", orderQty: 1 }] },
    });
    await handleApiRouteRequest({
      headers,
      method: "POST",
      path: "/api/v1/orders",
      body: { orders: [{ id: "x", orderQty: 2 }] },
    });
    const listed = await get(VALID_KEY);
    expect((listed.body as OrdersBody).data.orders).toEqual([{ id: "x", orderQty: 2 }]);

    const del = await handleApiRouteRequest({
      headers,
      method: "DELETE",
      path: "/api/v1/orders/x",
    });
    expect(del.status).toBe(200);
    const missing = await handleApiRouteRequest({
      headers,
      method: "DELETE",
      path: "/api/v1/orders/x",
    });
    expect(missing.status).toBe(404);
  });

  it("validates order payloads", async () => {
    const res = await handleApiRouteRequest({
      headers: { "x-api-key": VALID_KEY },
      method: "POST",
      path: "/api/v1/orders",
      body: { orders: [{ notAnId: true }] },
    });
    expect(res.status).toBe(400);
  });
});

describe("REST API gateway — limits & routing", () => {
  it("enforces 100 requests/minute per key and returns rate-limit headers", async () => {
    for (let i = 0; i < 100; i++) {
      const ok = await get(VALID_KEY);
      expect(ok.status).toBe(200);
    }
    const blocked = await get(VALID_KEY);
    expect(blocked.status).toBe(429);
    expect(blocked.headers?.["Retry-After"]).toBeDefined();
  });

  it("returns 404 for unknown routes", async () => {
    expect((await get(VALID_KEY, "/api/v1/does-not-exist")).status).toBe(404);
  });

  it("rejects solve payloads that exceed plan limits or are invalid", async () => {
    const bad = await handleApiRouteRequest({
      headers: { "x-api-key": VALID_KEY },
      method: "POST",
      path: "/api/v1/schedule/solve",
      body: { orders: "nope" },
    });
    expect(bad.status).toBe(400);
  });
});

describe("REST API gateway — machines and capacity use the saved plan", () => {
  const headers = { "x-api-key": VALID_KEY };

  it("adds a machine to an existing group and rejects duplicates", async () => {
    tenantData.set("org-alpha", {
      orders: [],
      processes: [],
      machineGroups: [{ id: "G1", name: "Mills" }],
      machines: [],
    });
    const created = await handleApiRouteRequest({
      headers,
      method: "POST",
      path: "/api/v1/machines",
      body: { id: "M-1", machineGroupId: "G1", name: "Mill 1" },
    });
    expect(created.status).toBe(201);
    expect(tenantData.get("org-alpha")?.machines?.map((m) => m.id)).toEqual(["M-1"]);

    const dup = await handleApiRouteRequest({
      headers,
      method: "POST",
      path: "/api/v1/machines",
      body: { id: "M-1", machineGroupId: "G1" },
    });
    expect(dup.status).toBe(409);

    const noGroup = await handleApiRouteRequest({
      headers,
      method: "POST",
      path: "/api/v1/machines",
      body: { id: "M-2", machineGroupId: "missing" },
    });
    expect(noGroup.status).toBe(404);
  });

  it("stores a holiday override as zero capacity", async () => {
    const res = await handleApiRouteRequest({
      headers,
      method: "POST",
      path: "/api/v1/capacity/overrides",
      body: { date: "2026-12-24", isHoliday: true },
    });
    expect(res.status).toBe(200);
    expect(tenantData.get("org-alpha")?.dailyCapacities?.["2026-12-24"]).toEqual({
      setter: 0,
      process: 0,
      isHoliday: true,
    });
  });
});

describe("REST API gateway — delete by order number", () => {
  it("removes the order and its steps whichever id is used", async () => {
    tenantData.set("org-alpha", {
      orders: [{ id: "ord-1-WO7", orderId: "WO7" } as never],
      processes: [{ id: "s1", orderId: "WO7" } as never],
    });
    const res = await handleApiRouteRequest({
      headers: { "x-api-key": VALID_KEY },
      method: "DELETE",
      path: "/api/v1/orders/WO7",
    });
    expect(res.status).toBe(200);
    expect(tenantData.get("org-alpha")?.orders).toEqual([]);
    expect(tenantData.get("org-alpha")?.processes).toEqual([]);
  });
});
