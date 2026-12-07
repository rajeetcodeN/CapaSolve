import { sql } from "./neon";
import { reportServerError } from "./monitoring.server";

/**
 * Server-side session verification.
 *
 * A session token is only trusted if it matches an unexpired row in `neon_auth.session`
 * (written by Neon Auth / Better Auth). User ids and emails are never accepted as tokens.
 */

export type UserRole = "ADMIN" | "DEVELOPER" | "GUEST";

export interface VerifiedUser {
  /** Neon Auth user id */
  authUserId: string;
  /** Id of the matching row in auth.users (used by organization_members / profiles FKs) */
  appUserId: string | null;
  email: string;
  name: string | null;
  image: string | null;
}

export interface OrgContext {
  user: VerifiedUser;
  userId: string;
  orgId: string;
  orgName: string;
  role: UserRole;
  plan: string;
  email: string;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

const VALID_ROLES: UserRole[] = ["ADMIN", "DEVELOPER", "GUEST"];

export function isValidRole(role: unknown): role is UserRole {
  return typeof role === "string" && (VALID_ROLES as string[]).includes(role);
}

/** Better Auth cookies carry `<token>.<signature>`; the DB stores only `<token>`. */
function normalizeToken(raw: string): string {
  const token = raw.trim().replace(/^Bearer\s+/i, "");
  return token;
}

export async function verifySessionToken(
  rawToken: string | undefined | null,
): Promise<VerifiedUser> {
  if (!rawToken || typeof rawToken !== "string" || rawToken.trim().length < 16) {
    throw new AuthError("Missing or malformed session token.", 401);
  }
  const token = normalizeToken(rawToken);
  const unsigned = token.includes(".") ? token.split(".")[0] : token;

  const rows = await sql`
    SELECT u.id::text AS auth_user_id, u.email, u.name, u.image
    FROM neon_auth.session s
    JOIN neon_auth.user u ON s."userId" = u.id
    WHERE s.token IN (${token}, ${unsigned})
      AND s."expiresAt" > now()
    LIMIT 1;
  `;

  if (rows.length === 0) {
    throw new AuthError("Session is invalid or has expired. Please sign in again.", 401);
  }

  const row = rows[0] as {
    auth_user_id: string;
    email: string;
    name: string | null;
    image: string | null;
  };

  const appUsers = await sql`
    SELECT id::text AS id FROM auth.users WHERE lower(email) = lower(${row.email}) LIMIT 1;
  `;

  return {
    authUserId: row.auth_user_id,
    appUserId: (appUsers[0]?.id as string | undefined) ?? null,
    email: row.email,
    name: row.name,
    image: row.image,
  };
}

/**
 * Makes sure the verified user has rows in auth.users and public.profiles
 * (required by foreign keys). Returns the auth.users id.
 */
export async function ensureAppUser(user: VerifiedUser): Promise<string> {
  let appUserId = user.appUserId;
  const meta = JSON.stringify({ full_name: user.name, avatar_url: user.image });

  if (!appUserId) {
    const inserted = await sql`
      INSERT INTO auth.users (id, email, raw_user_meta_data)
      VALUES (${user.authUserId}::uuid, ${user.email}, ${meta}::jsonb)
      ON CONFLICT (email) DO UPDATE SET updated_at = timezone('utc'::text, now())
      RETURNING id::text AS id;
    `;
    appUserId = inserted[0].id as string;
    user.appUserId = appUserId;
  }

  await sql`
    INSERT INTO public.profiles (id, full_name, avatar_url)
    VALUES (${appUserId}::uuid, ${user.name || user.email.split("@")[0]}, ${user.image})
    ON CONFLICT (id) DO NOTHING;
  `;

  return appUserId;
}

export async function findMembership(appUserId: string) {
  const rows = await sql`
    SELECT om.org_id::text AS org_id, om.role, o.name AS org_name, o.plan
    FROM public.organization_members om
    JOIN public.organizations o ON o.id = om.org_id
    WHERE om.user_id = ${appUserId}::uuid
    ORDER BY om.created_at ASC
    LIMIT 1;
  `;
  if (rows.length === 0) return null;
  const r = rows[0] as { org_id: string; role: string; org_name: string; plan: string };
  return {
    orgId: r.org_id,
    orgName: r.org_name,
    role: (isValidRole(r.role) ? r.role : "GUEST") as UserRole,
    plan: r.plan || "FREE",
  };
}

/**
 * Verifies the session token AND that the user belongs to an organization with one of the
 * required roles. Throws AuthError (401/403) otherwise. There is no fallback identity.
 */
export async function requireOrgContext(
  rawToken: string | undefined | null,
  requiredRoles: UserRole[] = VALID_ROLES,
): Promise<OrgContext> {
  const user = await verifySessionToken(rawToken);
  if (!user.appUserId) {
    throw new AuthError("No workspace found for this account.", 403);
  }
  const membership = await findMembership(user.appUserId);
  if (!membership) {
    throw new AuthError("No workspace found for this account.", 403);
  }
  if (!requiredRoles.includes(membership.role)) {
    throw new AuthError(`Forbidden: requires one of [${requiredRoles.join(", ")}] role.`, 403);
  }
  return {
    user,
    userId: user.appUserId,
    orgId: membership.orgId,
    orgName: membership.orgName,
    role: membership.role,
    plan: membership.plan,
    email: user.email,
  };
}

/** Converts an unknown error into a safe client-facing message (no SQL/stack details). */
export function toClientError(err: unknown, fallback = "Request failed."): string {
  if (err instanceof AuthError) return err.message;
  reportServerError(err, { source: "server-fn", fallback });
  return fallback;
}
