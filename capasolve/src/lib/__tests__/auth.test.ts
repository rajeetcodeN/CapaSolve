import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the server-only SQL client with a programmable responder.
const responder = vi.fn<(query: string, values: unknown[]) => unknown[]>();
vi.mock("../neon", () => {
  const sql = (strings: TemplateStringsArray, ...values: unknown[]) =>
    Promise.resolve(responder(strings.join("?"), values));
  return { sql, neonDb: {} };
});

import { authenticateRequest } from "../api/auth";
import { verifySessionToken, requireOrgContext } from "../session.server";

const VALID_TOKEN = "valid-session-token-0123456789";

function req(auth?: string) {
  return new Request("http://localhost", auth ? { headers: { Authorization: auth } } : undefined);
}

beforeEach(() => {
  responder.mockReset();
  responder.mockImplementation((query, values) => {
    if (query.includes("neon_auth.session")) {
      return values.includes(VALID_TOKEN)
        ? [{ auth_user_id: "u-1", email: "planner@plant.com", name: "Planner", image: null }]
        : [];
    }
    if (query.includes("FROM auth.users")) return [{ id: "11111111-1111-1111-1111-111111111111" }];
    if (query.includes("organization_members")) {
      return [{ org_id: "org-1", role: "DEVELOPER", org_name: "Plant", plan: "PRO" }];
    }
    return [];
  });
});

describe("authenticateRequest", () => {
  it("rejects requests without an Authorization header", async () => {
    const res = await authenticateRequest(req());
    expect(res.status).toBe(401);
    expect(res.ctx).toBeUndefined();
  });

  it("does NOT fall back to a default admin for unknown tokens", async () => {
    const res = await authenticateRequest(req("Bearer some-random-unknown-token-xyz"));
    expect(res.status).toBe(401);
    expect(res.ctx).toBeUndefined();
  });

  it("does NOT accept an email address or user id as a token", async () => {
    for (const fake of ["planner@plant.com", "11111111-1111-1111-1111-111111111111"]) {
      const res = await authenticateRequest(req(`Bearer ${fake}`));
      expect(res.ctx).toBeUndefined();
    }
  });

  it("accepts a valid session token and returns the member's org context", async () => {
    const res = await authenticateRequest(req(`Bearer ${VALID_TOKEN}`));
    expect(res.ctx).toMatchObject({ orgId: "org-1", role: "DEVELOPER", plan: "PRO" });
  });

  it("enforces required roles", async () => {
    const res = await authenticateRequest(req(`Bearer ${VALID_TOKEN}`), ["ADMIN"]);
    expect(res.status).toBe(403);
  });

  it("rejects API keys that do not match a stored hash", async () => {
    const res = await authenticateRequest(req("Bearer cap_live_not_a_real_key_123456"));
    expect(res.status).toBe(401);
  });
});

describe("session verification", () => {
  it("rejects short or missing tokens without querying the database", async () => {
    await expect(verifySessionToken("")).rejects.toThrow();
    await expect(verifySessionToken("short")).rejects.toThrow();
    expect(responder).not.toHaveBeenCalled();
  });

  it("requireOrgContext rejects users without a workspace", async () => {
    responder.mockImplementation((query, values) => {
      if (query.includes("neon_auth.session") && values.includes(VALID_TOKEN)) {
        return [{ auth_user_id: "u-2", email: "new@plant.com", name: null, image: null }];
      }
      if (query.includes("FROM auth.users"))
        return [{ id: "22222222-2222-2222-2222-222222222222" }];
      return [];
    });
    await expect(requireOrgContext(VALID_TOKEN)).rejects.toMatchObject({ status: 403 });
  });
});
