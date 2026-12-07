import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { sql, neonDb } from "./neon";
import {
  AuthError,
  ensureAppUser,
  findMembership,
  requireOrgContext,
  toClientError,
  verifySessionToken,
  type UserRole,
} from "./session.server";
import { generateApiKey, hashApiKey } from "./api/auth";
import { getPlanLimits } from "./plan-limits";

/**
 * Account, organization and team server functions.
 * Every handler verifies the caller's Neon Auth session token on the server; the browser never
 * talks to Postgres directly.
 */

const tokenSchema = z.string().min(16).max(512);
const roleSchema = z.enum(["ADMIN", "DEVELOPER", "GUEST"]);

export interface AccountSnapshot {
  user: {
    id: string;
    email: string;
    user_metadata: { full_name: string; avatar_url: string | null };
  };
  organization: { id: string; name: string; plan: "FREE" | "PRO" | "ENTERPRISE" };
  role: UserRole;
}

function normalizePlan(plan: string): "FREE" | "PRO" | "ENTERPRISE" {
  return plan === "PRO" || plan === "ENTERPRISE" ? plan : "FREE";
}

async function loadProfileName(appUserId: string, fallback: string): Promise<string> {
  const rows =
    await sql`SELECT full_name FROM public.profiles WHERE id = ${appUserId}::uuid LIMIT 1;`;
  return (rows[0]?.full_name as string | undefined) || fallback;
}

/**
 * Returns the signed-in user's account + workspace. If the user has no workspace yet, a new
 * organization is created with the user as ADMIN (self-serve signup). Users can only ever join
 * an existing organization through an invitation.
 */
export const bootstrapAccountServerFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      token: tokenSchema,
      companyName: z.string().trim().min(1).max(120).optional(),
      fullName: z.string().trim().min(1).max(120).optional(),
    }),
  )
  .handler(
    async ({
      data,
    }): Promise<
      | { success: true; account: AccountSnapshot }
      | { success: false; error: string; status?: number }
    > => {
      try {
        const user = await verifySessionToken(data.token);
        const appUserId = await ensureAppUser(user);

        if (data.fullName) {
          await sql`
          UPDATE public.profiles SET full_name = ${data.fullName}, updated_at = timezone('utc'::text, now())
          WHERE id = ${appUserId}::uuid;
        `;
        }

        let membership = await findMembership(appUserId);

        if (!membership) {
          const companyName = data.companyName || `${user.email.split("@")[0]} Operations`;
          const baseSlug =
            companyName
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/(^-|-$)+/g, "")
              .slice(0, 40) || "factory";
          // Random suffix: a new signup can never collide with (and join) an existing org.
          const slug = `${baseSlug}-${crypto.randomUUID().slice(0, 8)}`;

          const orgRows = await sql`
          INSERT INTO public.organizations (name, slug, plan)
          VALUES (${companyName}, ${slug}, 'FREE')
          RETURNING id::text AS id;
        `;
          await sql`
          INSERT INTO public.organization_members (org_id, user_id, role)
          VALUES (${orgRows[0].id}::uuid, ${appUserId}::uuid, 'ADMIN')
          ON CONFLICT (org_id, user_id) DO NOTHING;
        `;
          membership = await findMembership(appUserId);
          if (!membership) throw new Error("Workspace provisioning failed.");
        }

        const fullName = await loadProfileName(appUserId, user.name || user.email.split("@")[0]);

        return {
          success: true,
          account: {
            user: {
              id: appUserId,
              email: user.email,
              user_metadata: { full_name: fullName, avatar_url: user.image },
            },
            organization: {
              id: membership.orgId,
              name: membership.orgName,
              plan: normalizePlan(membership.plan),
            },
            role: membership.role,
          },
        };
      } catch (err) {
        return {
          success: false,
          error: toClientError(err, "Could not load your account."),
          status: err instanceof AuthError ? err.status : 500,
        };
      }
    },
  );

/** Public: shows which workspace an invitation is for (used to prefill the signup form). */
export const getInvitationPreviewServerFn = createServerFn({ method: "POST" })
  .validator(z.object({ invite: z.string().min(10).max(200) }))
  .handler(async ({ data }) => {
    try {
      const res = await neonDb.getInvitationByToken(data.invite);
      if (!res) return { success: false as const, error: "Invitation is invalid or has expired." };
      return {
        success: true as const,
        orgName: res.orgName,
        email: res.invitation.email,
        role: res.invitation.role,
      };
    } catch (err) {
      return { success: false as const, error: toClientError(err, "Could not load invitation.") };
    }
  });

/** Accepts an invitation. The signed-in user's email must match the invited email. */
export const acceptInvitationServerFn = createServerFn({ method: "POST" })
  .validator(z.object({ token: tokenSchema, invite: z.string().min(10).max(200) }))
  .handler(async ({ data }) => {
    try {
      const user = await verifySessionToken(data.token);
      const inviteData = await neonDb.getInvitationByToken(data.invite);
      if (!inviteData) {
        return { success: false as const, error: "Invitation is invalid or has expired." };
      }
      if (inviteData.invitation.email.trim().toLowerCase() !== user.email.trim().toLowerCase()) {
        return {
          success: false as const,
          error: `This invitation was sent to ${inviteData.invitation.email}. Sign in with that email to accept it.`,
        };
      }
      const appUserId = await ensureAppUser(user);
      const accepted = await neonDb.acceptInvitation(data.invite, appUserId);
      if (!accepted) return { success: false as const, error: "Could not accept invitation." };

      // The auth.users insert trigger auto-provisions a personal workspace for every new user.
      // When they join via invitation, remove that personal workspace if it is still unused
      // (only this user, no schedules) so they land in the inviting organization.
      await sql`
        DELETE FROM public.organizations o
        WHERE o.id <> ${accepted.orgId}::uuid
          AND EXISTS (
            SELECT 1 FROM public.organization_members m
            WHERE m.org_id = o.id AND m.user_id = ${appUserId}::uuid
          )
          AND NOT EXISTS (
            SELECT 1 FROM public.organization_members m
            WHERE m.org_id = o.id AND m.user_id <> ${appUserId}::uuid
          )
          AND NOT EXISTS (SELECT 1 FROM public.schedules s WHERE s.org_id = o.id);
      `;
      return {
        success: true as const,
        orgId: accepted.orgId,
        orgName: accepted.orgName,
        role: accepted.role,
      };
    } catch (err) {
      return { success: false as const, error: toClientError(err, "Could not accept invitation.") };
    }
  });

export const updateProfileServerFn = createServerFn({ method: "POST" })
  .validator(z.object({ token: tokenSchema, fullName: z.string().trim().min(1).max(120) }))
  .handler(async ({ data }) => {
    try {
      const ctx = await requireOrgContext(data.token);
      await sql`
        UPDATE public.profiles
        SET full_name = ${data.fullName}, updated_at = timezone('utc'::text, now())
        WHERE id = ${ctx.userId}::uuid;
      `;
      return { success: true as const };
    } catch (err) {
      return { success: false as const, error: toClientError(err, "Could not update profile.") };
    }
  });

export const listTeamServerFn = createServerFn({ method: "POST" })
  .validator(z.object({ token: tokenSchema }))
  .handler(async ({ data }) => {
    try {
      const ctx = await requireOrgContext(data.token);
      const members = await neonDb.getOrganizationMembers(ctx.orgId);
      // Only admins may see pending invitation tokens.
      const invitations =
        ctx.role === "ADMIN" ? await neonDb.getOrganizationInvitations(ctx.orgId) : [];
      return { success: true as const, members, invitations };
    } catch (err) {
      return {
        success: false as const,
        error: toClientError(err, "Could not load team."),
        members: [],
        invitations: [],
      };
    }
  });

export const createInvitationServerFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      token: tokenSchema,
      email: z.string().trim().toLowerCase().email().max(254),
      role: roleSchema,
    }),
  )
  .handler(async ({ data }) => {
    try {
      const ctx = await requireOrgContext(data.token, ["ADMIN"]);
      const result = await neonDb.createInvitation(ctx.orgId, data.email, data.role);
      await neonDb
        .logAudit(ctx.orgId, "INVITATION_CREATED", `${data.email} as ${data.role}`, ctx.userId)
        .catch(() => {});
      return { success: true as const, id: result.id, inviteToken: result.token };
    } catch (err) {
      return { success: false as const, error: toClientError(err, "Could not create invitation.") };
    }
  });

export const revokeInvitationServerFn = createServerFn({ method: "POST" })
  .validator(z.object({ token: tokenSchema, invitationId: z.string().uuid() }))
  .handler(async ({ data }) => {
    try {
      const ctx = await requireOrgContext(data.token, ["ADMIN"]);
      await neonDb.revokeInvitation(ctx.orgId, data.invitationId);
      return { success: true as const };
    } catch (err) {
      return { success: false as const, error: toClientError(err, "Could not revoke invitation.") };
    }
  });

export const removeMemberServerFn = createServerFn({ method: "POST" })
  .validator(z.object({ token: tokenSchema, memberUserId: z.string().uuid() }))
  .handler(async ({ data }) => {
    try {
      const ctx = await requireOrgContext(data.token, ["ADMIN"]);
      if (data.memberUserId === ctx.userId) {
        return { success: false as const, error: "You cannot remove your own account." };
      }
      await neonDb.removeMember(ctx.orgId, data.memberUserId);
      await neonDb
        .logAudit(ctx.orgId, "MEMBER_REMOVED", data.memberUserId, ctx.userId)
        .catch(() => {});
      return { success: true as const };
    } catch (err) {
      return { success: false as const, error: toClientError(err, "Could not remove member.") };
    }
  });

// ---------------------------------------------------------------------------------------------
// API keys (ERP / REST integrations) — ADMIN only
// ---------------------------------------------------------------------------------------------

const scopeSchema = z.enum(["read", "write", "solve"]);

export const listApiKeysServerFn = createServerFn({ method: "POST" })
  .validator(z.object({ token: tokenSchema }))
  .handler(async ({ data }) => {
    try {
      const ctx = await requireOrgContext(data.token, ["ADMIN"]);
      const keys = await sql`
        SELECT id::text AS id, name, prefix, scopes, created_at, last_used_at, revoked_at
        FROM public.api_keys
        WHERE org_id = ${ctx.orgId}::uuid
        ORDER BY created_at DESC;
      `;
      return {
        success: true as const,
        apiAccessAllowed: getPlanLimits(ctx.plan).allowApiKeyAccess,
        keys: keys as Array<{
          id: string;
          name: string;
          prefix: string;
          scopes: string[] | null;
          created_at: string;
          last_used_at: string | null;
          revoked_at: string | null;
        }>,
      };
    } catch (err) {
      return {
        success: false as const,
        error: toClientError(err, "Could not load API keys."),
        apiAccessAllowed: false,
        keys: [],
      };
    }
  });

/** Creates an API key. The raw key is returned exactly once; only its SHA-256 hash is stored. */
export const createApiKeyServerFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      token: tokenSchema,
      name: z.string().trim().min(1).max(100),
      scopes: z.array(scopeSchema).min(1).max(3).default(["read", "write", "solve"]),
    }),
  )
  .handler(async ({ data }) => {
    try {
      const ctx = await requireOrgContext(data.token, ["ADMIN"]);
      if (!getPlanLimits(ctx.plan).allowApiKeyAccess) {
        return {
          success: false as const,
          error: "API access is not enabled for this workspace.",
        };
      }
      const rawKey = generateApiKey();
      const keyHash = await hashApiKey(rawKey);
      const prefix = rawKey.slice(0, 13);
      const rows = await sql`
        INSERT INTO public.api_keys (org_id, key_hash, prefix, name, scopes)
        VALUES (${ctx.orgId}::uuid, ${keyHash}, ${prefix}, ${data.name}, ${data.scopes}::text[])
        RETURNING id::text AS id;
      `;
      await neonDb
        .logAudit(ctx.orgId, "API_KEY_CREATED", `${data.name} (${prefix}…)`, ctx.userId)
        .catch(() => {});
      return { success: true as const, id: rows[0].id as string, apiKey: rawKey, prefix };
    } catch (err) {
      return { success: false as const, error: toClientError(err, "Could not create API key.") };
    }
  });

export const revokeApiKeyServerFn = createServerFn({ method: "POST" })
  .validator(z.object({ token: tokenSchema, keyId: z.string().uuid() }))
  .handler(async ({ data }) => {
    try {
      const ctx = await requireOrgContext(data.token, ["ADMIN"]);
      const rows = await sql`
        UPDATE public.api_keys SET revoked_at = now()
        WHERE id = ${data.keyId}::uuid AND org_id = ${ctx.orgId}::uuid AND revoked_at IS NULL
        RETURNING prefix;
      `;
      if (rows.length === 0) return { success: false as const, error: "API key not found." };
      await neonDb
        .logAudit(ctx.orgId, "API_KEY_REVOKED", `${rows[0].prefix}…`, ctx.userId)
        .catch(() => {});
      return { success: true as const };
    } catch (err) {
      return { success: false as const, error: toClientError(err, "Could not revoke API key.") };
    }
  });

// ---------------------------------------------------------------------------------------------
// Workspace export and deletion (GDPR access, portability and erasure) — ADMIN only
// ---------------------------------------------------------------------------------------------

/** Everything stored for the caller's workspace, as one JSON document. Secrets are left out. */
export const exportWorkspaceServerFn = createServerFn({ method: "POST" })
  .validator(z.object({ token: tokenSchema }))
  .handler(async ({ data }) => {
    try {
      const ctx = await requireOrgContext(data.token, ["ADMIN"]);
      const [organization] = await sql`
        SELECT id, name, plan, created_at FROM public.organizations WHERE id = ${ctx.orgId};
      `;
      const members = await sql`
        SELECT om.user_id, om.role, om.created_at, u.email, p.full_name
        FROM public.organization_members om
        LEFT JOIN auth.users u ON u.id = om.user_id
        LEFT JOIN public.profiles p ON p.id = om.user_id
        WHERE om.org_id = ${ctx.orgId};
      `;
      const invitations = await sql`
        SELECT email, role, created_at, expires_at, accepted_at
        FROM public.invitations WHERE org_id = ${ctx.orgId};
      `;
      const apiKeys = await sql`
        SELECT prefix, name, scopes, created_at, last_used_at, revoked_at
        FROM public.api_keys WHERE org_id = ${ctx.orgId};
      `;
      const auditLog = await sql`
        SELECT user_id, action, details, created_at
        FROM public.audit_logs WHERE org_id = ${ctx.orgId} ORDER BY created_at;
      `;
      const schedule = await neonDb.loadSchedule(ctx.orgId);
      const json = JSON.stringify({
        exportedAt: new Date().toISOString(),
        organization,
        members,
        invitations,
        apiKeys,
        auditLog,
        plan: schedule?.data ?? null,
      });
      return { success: true as const, json };
    } catch (err) {
      return { success: false as const, error: toClientError(err, "Could not export workspace.") };
    }
  });

/**
 * Permanently deletes the caller's workspace. Every workspace table cascades from
 * `organizations`, so one DELETE removes plans, members, invitations, API keys and audit records.
 * The caller must type the workspace name to confirm.
 */
export const deleteWorkspaceServerFn = createServerFn({ method: "POST" })
  .validator(z.object({ token: tokenSchema, confirmName: z.string().max(200) }))
  .handler(async ({ data }) => {
    try {
      const ctx = await requireOrgContext(data.token, ["ADMIN"]);
      const [org] = await sql`SELECT name FROM public.organizations WHERE id = ${ctx.orgId};`;
      if (!org || data.confirmName.trim() !== String(org.name).trim()) {
        return { success: false as const, error: "The workspace name does not match." };
      }
      await sql`DELETE FROM public.organizations WHERE id = ${ctx.orgId};`;
      try {
        const { deleteAsset } = await import("./storage");
        await deleteAsset(`${ctx.orgId}/scheduler-state.json`);
      } catch (storageErr) {
        console.warn("[account] workspace backup file not deleted:", storageErr);
      }
      console.info(`[account] workspace ${ctx.orgId} deleted by ${ctx.userId}`);
      return { success: true as const };
    } catch (err) {
      return { success: false as const, error: toClientError(err, "Could not delete workspace.") };
    }
  });
