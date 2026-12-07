import { fetchScheduleFromNeonDB, syncScheduleToNeonDB, NeonScheduleData } from "@/lib/db-service";

/**
 * The organization's saved plan: the same document the web app loads and saves. REST endpoints
 * read it, change it and write it back with the version they read, so a change made in the web
 * app in between is never silently overwritten.
 */
export interface TenantSchedule {
  data: NeonScheduleData;
  version: string | null;
}

export async function loadTenantSchedule(orgId: string): Promise<TenantSchedule> {
  const res = await fetchScheduleFromNeonDB(orgId);
  // A database error must not look like an empty plan (a GET would report zero orders).
  if ("error" in res && res.error) throw new Error("Failed to load schedule");
  if (res.success && res.data) {
    return {
      data: { ...res.data, orders: res.data.orders || [], processes: res.data.processes || [] },
      version: res.version ?? null,
    };
  }
  return { data: { orders: [], processes: [] }, version: null };
}

/** Returns false when the plan changed since it was loaded; the caller should answer 409. */
export async function saveTenantSchedule(
  orgId: string,
  schedule: TenantSchedule,
): Promise<boolean> {
  const res = await syncScheduleToNeonDB(orgId, "Primary Production Plan", schedule.data, null, {
    expectedVersion: schedule.version,
    force: false,
  });
  if (res.conflict) return false;
  if (!res.success) throw new Error("Failed to persist schedule");
  return true;
}

export const CONFLICT_RESPONSE = {
  status: 409,
  body: {
    success: false,
    error: {
      code: "CONFLICT",
      message: "The plan was changed by someone else while this request ran. Retry the request.",
    },
  },
} as const;
