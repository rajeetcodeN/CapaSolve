import { sql } from "../neon";
import { AuthError, requireOrgContext, type UserRole } from "../session.server";
import { getPlanLimits } from "../plan-limits";

export type { UserRole };

export interface AuthContext {
  userId: string;
  orgId: string;
  role: UserRole;
  email: string;
  plan: string;
}

export const API_KEY_PREFIX = "cap_live_";
export type ApiScope = "read" | "write" | "solve";
export const ALL_API_SCOPES: ApiScope[] = ["read", "write", "solve"];

export async function hashApiKey(key: string): Promise<string> {
  const enc = new TextEncoder();
  const hashBuf = await crypto.subtle.digest("SHA-256", enc.encode(key));
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Generates a new raw API key (shown to the user once) — 192 bits of randomness. */
export function generateApiKey(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return API_KEY_PREFIX + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export interface ApiKeyContext {
  keyId: string;
  orgId: string;
  plan: string;
  scopes: ApiScope[];
}

/**
 * Validates an ERP/REST API key against public.api_keys (SHA-256 hash, not revoked).
 * Keys are only honoured for plans that include API access.
 */
export async function authenticateApiKey(
  rawKey: string | undefined | null,
): Promise<{ ctx?: ApiKeyContext; error?: string; status?: number }> {
  const key = (rawKey || "").trim();
  if (!key) return { error: "Missing API key. Send it in the X-API-Key header.", status: 401 };
  if (
    !key.startsWith(API_KEY_PREFIX) ||
    key.length < API_KEY_PREFIX.length + 32 ||
    key.length > 200
  ) {
    return { error: "Invalid API key.", status: 401 };
  }

  const keyHash = await hashApiKey(key);
  const rows = await sql`
    SELECT ak.id::text AS id, ak.org_id::text AS org_id, ak.scopes, o.plan
    FROM public.api_keys ak
    JOIN public.organizations o ON o.id = ak.org_id
    WHERE ak.key_hash = ${keyHash} AND ak.revoked_at IS NULL
    LIMIT 1;
  `;
  if (rows.length === 0) return { error: "Invalid API key.", status: 401 };

  const row = rows[0] as { id: string; org_id: string; scopes: string[] | null; plan: string };
  if (!getPlanLimits(row.plan).allowApiKeyAccess) {
    return { error: "API access is not included in your plan.", status: 403 };
  }

  sql`UPDATE public.api_keys SET last_used_at = now() WHERE id = ${row.id}::uuid;`.catch(() => {});

  const scopes = (row.scopes && row.scopes.length ? row.scopes : ALL_API_SCOPES).filter(
    (s): s is ApiScope => (ALL_API_SCOPES as string[]).includes(s),
  );
  return { ctx: { keyId: row.id, orgId: row.org_id, plan: row.plan || "FREE", scopes } };
}

/**
 * Validates request authentication and returns the caller's organization context.
 *
 * Accepted credentials:
 *  - Enterprise API key (`cap_live_...`), matched by SHA-256 hash against public.api_keys
 *  - Neon Auth session token, verified against neon_auth.session
 *
 * There is no fallback identity: anything else is rejected.
 */
export async function authenticateRequest(
  request: Request,
  requiredRoles: UserRole[] = ["ADMIN", "DEVELOPER", "GUEST"],
): Promise<{ error?: string; status?: number; ctx?: AuthContext }> {
  try {
    const authHeader = request.headers.get("authorization");
    if (!authHeader) {
      return { error: "Missing Authorization header", status: 401 };
    }

    const token = authHeader.replace(/^Bearer\s+/i, "").trim();

    if (token.startsWith(API_KEY_PREFIX)) {
      const keyAuth = await authenticateApiKey(token);
      if (!keyAuth.ctx) return { error: keyAuth.error, status: keyAuth.status };

      // API keys act with DEVELOPER privileges (no team administration).
      const keyRole: UserRole = "DEVELOPER";
      if (!requiredRoles.includes(keyRole)) {
        return { error: "Forbidden: API keys cannot perform this action", status: 403 };
      }
      return {
        ctx: {
          userId: "system-api-key",
          orgId: keyAuth.ctx.orgId,
          role: keyRole,
          email: "api-service@capasolve.internal",
          plan: keyAuth.ctx.plan,
        },
      };
    }

    const ctx = await requireOrgContext(token, requiredRoles);
    return {
      ctx: {
        userId: ctx.userId,
        orgId: ctx.orgId,
        role: ctx.role,
        email: ctx.email,
        plan: ctx.plan,
      },
    };
  } catch (err) {
    if (err instanceof AuthError) {
      return { error: err.message, status: err.status };
    }
    console.error("authenticateRequest error:", err);
    return { error: "Authentication internal error", status: 500 };
  }
}
