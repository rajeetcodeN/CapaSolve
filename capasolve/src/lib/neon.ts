import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

/**
 * SERVER-ONLY database access.
 *
 * The connection string is read exclusively from server environment variables and is never
 * exposed through `import.meta.env.VITE_*`. Calling `sql` from browser code throws, so every
 * query must go through a `createServerFn` handler (see `account.server.ts`, `sync.server.ts`).
 */
type NeonSql = NeonQueryFunction<false, false>;

const isBrowser = typeof window !== "undefined";
let client: NeonSql | null = null;

function getClient(): NeonSql {
  if (isBrowser) {
    throw new Error(
      "[CapaSolve] Database access is server-only. Call a server function instead of using `sql` in the browser.",
    );
  }
  if (!client) {
    const connectionString = process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED;
    if (!connectionString) {
      throw new Error("[CapaSolve] DATABASE_URL is not configured on the server.");
    }
    client = neon(connectionString);
  }
  return client;
}

// Lazily-initialised Neon serverless SQL client (HTTP transport, pooled connection).
export const sql = ((strings: TemplateStringsArray, ...values: unknown[]) =>
  getClient()(strings, ...values)) as unknown as NeonSql;
(sql as unknown as { query: NeonSql["query"] }).query = ((query: string, params?: unknown[]) =>
  getClient().query(query, params)) as NeonSql["query"];

export interface OrganizationRow {
  id: string;
  name: string;
  slug: string;
  plan: "FREE" | "PRO" | "ENTERPRISE";
  created_at: string;
  updated_at: string;
}

export interface OrganizationMemberRow {
  id: string;
  org_id: string;
  user_id: string;
  role: "ADMIN" | "DEVELOPER" | "GUEST";
  created_at: string;
}

export interface OrganizationMemberListRow {
  id: string;
  user_id: string;
  role: string;
  email: string;
  full_name: string;
  created_at: string;
}

export interface InvitationListRow {
  id: string;
  org_id: string;
  email: string;
  role: string;
  token: string;
  expires_at: string;
  created_at: string;
  accepted_at: string | null;
}

export interface ScheduleRow {
  id: string;
  org_id: string;
  name: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Neon Database Repository helpers
 */
export const neonDb = {
  async getOrganization(orgId: string): Promise<OrganizationRow | null> {
    const rows = await sql`
      SELECT id, name, slug, plan, created_at, updated_at
      FROM public.organizations
      WHERE id = ${orgId}
      LIMIT 1;
    `;
    return (rows[0] as OrganizationRow) || null;
  },

  async getUserOrganization(
    userId: string,
  ): Promise<{ org: OrganizationRow; role: string } | null> {
    const rows = await sql`
      SELECT 
        o.id, o.name, o.slug, o.plan, o.created_at, o.updated_at,
        om.role
      FROM public.organization_members om
      JOIN public.organizations o ON om.org_id = o.id
      WHERE om.user_id = ${userId}
      LIMIT 1;
    `;
    if (!rows.length) return null;
    const row = rows[0] as OrganizationRow & { role: string };
    return {
      org: {
        id: row.id,
        name: row.name,
        slug: row.slug,
        plan: row.plan,
        created_at: row.created_at,
        updated_at: row.updated_at,
      },
      role: row.role,
    };
  },

  /**
   * Saves the organization's single schedule. `version` is the value returned by the last load or
   * save. When it no longer matches the stored row, someone else saved in between and nothing is
   * written unless `force` is set.
   */
  async saveSchedule(
    orgId: string,
    scheduleName: string,
    data: unknown,
    userId?: string | null,
    options: { expectedVersion?: string | null; force?: boolean } = { force: true },
  ): Promise<{ scheduleId: string; version: string } | { conflict: true; version: string | null }> {
    const force = options.force ?? false;
    const expected = options.expectedVersion ?? null;

    const existing = await sql`
      SELECT s.id,
             (extract(epoch FROM sd.updated_at) * 1000000)::bigint::text AS version
      FROM public.schedules s
      LEFT JOIN public.schedule_data sd ON sd.schedule_id = s.id
      WHERE s.org_id = ${orgId}
      ORDER BY s.created_at ASC
      LIMIT 1;
    `;
    let scheduleId: string | undefined = existing[0]?.id;
    const currentVersion: string | null = existing[0]?.version ?? null;

    if (!scheduleId) {
      // Two first saves can race; with the unique index from 0004 the loser inserts nothing
      // and reads the winner's row instead of failing.
      const inserted = await sql`
        INSERT INTO public.schedules (org_id, name, created_by)
        VALUES (${orgId}, ${scheduleName}, ${userId || null})
        ON CONFLICT DO NOTHING
        RETURNING id;
      `;
      scheduleId = inserted[0]?.id as string | undefined;
      if (!scheduleId) {
        const again = await sql`
          SELECT id FROM public.schedules WHERE org_id = ${orgId}
          ORDER BY created_at ASC LIMIT 1;
        `;
        scheduleId = again[0]?.id as string | undefined;
      }
      if (!scheduleId) throw new Error("Could not create schedule row");
    }

    const json = JSON.stringify(data);
    let rows;
    if (currentVersion === null) {
      rows = await sql`
        INSERT INTO public.schedule_data (schedule_id, data, updated_at)
        VALUES (${scheduleId}, ${json}, clock_timestamp())
        ON CONFLICT (schedule_id) DO NOTHING
        RETURNING (extract(epoch FROM updated_at) * 1000000)::bigint::text AS version;
      `;
    } else {
      // The version check is in the WHERE clause so two concurrent saves cannot both pass it.
      rows = await sql`
        UPDATE public.schedule_data
        SET data = ${json}, updated_at = clock_timestamp()
        WHERE schedule_id = ${scheduleId}
          AND (${force}::boolean
               OR (extract(epoch FROM updated_at) * 1000000)::bigint::text = ${expected})
        RETURNING (extract(epoch FROM updated_at) * 1000000)::bigint::text AS version;
      `;
    }
    if (!rows.length && force) {
      // A forced save lost the race for the first insert: overwrite what the other save wrote.
      rows = await sql`
        UPDATE public.schedule_data
        SET data = ${json}, updated_at = clock_timestamp()
        WHERE schedule_id = ${scheduleId}
        RETURNING (extract(epoch FROM updated_at) * 1000000)::bigint::text AS version;
      `;
    }
    if (!rows.length) return { conflict: true, version: currentVersion };

    await sql`
      UPDATE public.schedules SET updated_at = clock_timestamp() WHERE id = ${scheduleId};
    `;
    return { scheduleId, version: rows[0].version as string };
  },

  async loadSchedule(orgId: string): Promise<{ data: unknown; version: string } | null> {
    const rows = await sql`
      SELECT sd.data,
             (extract(epoch FROM sd.updated_at) * 1000000)::bigint::text AS version
      FROM public.schedules s
      JOIN public.schedule_data sd ON s.id = sd.schedule_id
      WHERE s.org_id = ${orgId}
      ORDER BY s.created_at ASC
      LIMIT 1;
    `;
    if (!rows.length) return null;
    const data = typeof rows[0].data === "string" ? JSON.parse(rows[0].data) : rows[0].data;
    return { data, version: rows[0].version as string };
  },

  async logAudit(orgId: string, action: string, details?: string, userId?: string | null) {
    await sql`
      INSERT INTO public.audit_logs (org_id, user_id, action, details)
      VALUES (${orgId}, ${userId || null}, ${action}, ${details || null});
    `;
  },

  async getOrganizationMembers(orgId: string): Promise<OrganizationMemberListRow[]> {
    try {
      const rows = await sql`
        SELECT 
          om.id, om.user_id, om.role, om.created_at,
          COALESCE(u.email, 'member@plant.com') as email,
          COALESCE(p.full_name, split_part(u.email, '@', 1), 'Team Member') as full_name
        FROM public.organization_members om
        LEFT JOIN auth.users u ON om.user_id = u.id
        LEFT JOIN public.profiles p ON om.user_id = p.id
        WHERE om.org_id = ${orgId}
        ORDER BY om.created_at ASC;
      `;
      return rows as OrganizationMemberListRow[];
    } catch (err) {
      console.error("[Neon] Error fetching organization members:", err);
      return [];
    }
  },

  async getOrganizationInvitations(orgId: string): Promise<InvitationListRow[]> {
    try {
      const rows = await sql`
        SELECT id, org_id, email, role, token, expires_at, created_at, accepted_at
        FROM public.invitations
        WHERE org_id = ${orgId} AND accepted_at IS NULL AND expires_at > timezone('utc'::text, now())
        ORDER BY created_at DESC;
      `;
      return rows as InvitationListRow[];
    } catch (err) {
      console.error("[Neon] Error fetching organization invitations:", err);
      return [];
    }
  },

  async createInvitation(
    orgId: string,
    email: string,
    role: string = "GUEST",
  ): Promise<{ id: string; token: string; inviteLink: string }> {
    const token =
      "inv_" + crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const rows = await sql`
      INSERT INTO public.invitations (org_id, email, role, token, expires_at)
      VALUES (${orgId}, ${email}, ${role}, ${token}, ${expiresAt}::timestamptz)
      RETURNING id, token;
    `;
    return {
      id: rows[0].id,
      token: rows[0].token,
      // Callers build the absolute link from the browser origin.
      inviteLink: `/signup?invite=${rows[0].token}`,
    };
  },

  async getInvitationByToken(token: string): Promise<{
    invitation: { id: string; org_id: string; email: string; role: string; expires_at: string };
    orgName: string;
  } | null> {
    try {
      const rows = await sql`
        SELECT 
          i.id, i.org_id, i.email, i.role, i.expires_at,
          o.name as org_name
        FROM public.invitations i
        JOIN public.organizations o ON i.org_id = o.id
        WHERE i.token = ${token} AND i.accepted_at IS NULL AND i.expires_at > timezone('utc'::text, now())
        LIMIT 1;
      `;
      if (!rows.length) return null;
      return {
        invitation: {
          id: rows[0].id,
          org_id: rows[0].org_id,
          email: rows[0].email,
          role: rows[0].role,
          expires_at: rows[0].expires_at,
        },
        orgName: rows[0].org_name,
      };
    } catch (err) {
      console.error("[Neon] Error querying invitation:", err);
      return null;
    }
  },

  async acceptInvitation(
    token: string,
    userId: string,
  ): Promise<{ success: boolean; orgId: string; role: string; orgName: string } | null> {
    try {
      const inviteData = await neonDb.getInvitationByToken(token);
      if (!inviteData) return null;

      const { org_id, role, id: inviteId } = inviteData.invitation;

      // 1. Insert into organization_members
      await sql`
        INSERT INTO public.organization_members (org_id, user_id, role)
        VALUES (${org_id}, ${userId}, ${role})
        ON CONFLICT (org_id, user_id) DO UPDATE SET role = EXCLUDED.role;
      `;

      // 2. Mark invitation accepted
      await sql`
        UPDATE public.invitations
        SET accepted_at = timezone('utc'::text, now())
        WHERE id = ${inviteId};
      `;

      return { success: true, orgId: org_id, role, orgName: inviteData.orgName };
    } catch (err) {
      console.error("[Neon] Error accepting invitation:", err);
      return null;
    }
  },

  async removeMember(orgId: string, memberId: string): Promise<boolean> {
    await sql`
      DELETE FROM public.organization_members
      WHERE org_id = ${orgId} AND (id = ${memberId} OR user_id = ${memberId});
    `;
    return true;
  },

  async revokeInvitation(orgId: string, invitationId: string): Promise<boolean> {
    await sql`
      DELETE FROM public.invitations
      WHERE id = ${invitationId} AND org_id = ${orgId};
    `;
    return true;
  },
};
