import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { uploadAsset, getAsset } from "./storage";
import { fetchScheduleFromNeonDB, syncScheduleToNeonDB } from "./db-service";
import { AuthError, requireOrgContext, toClientError } from "./session.server";

/**
 * Server functions for saving and loading schedule state (Neon Postgres + S3 backup).
 * The organization is always taken from the verified session, never from client input.
 */

// Vercel rejects request bodies above about 4.5 MB, so larger payloads would fail anyway.
const MAX_STATE_BYTES = 4 * 1024 * 1024;

export const saveStateToCloud = createServerFn({ method: "POST" })
  .validator(
    z.object({
      token: z.string().min(16).max(512),
      stateJson: z.string().max(MAX_STATE_BYTES),
      // Version from the last load or save; null when this browser has never synced.
      expectedVersion: z.string().max(40).nullable(),
      force: z.boolean().default(false),
    }),
  )
  .handler(async ({ data: { token, stateJson, expectedVersion, force } }) => {
    try {
      const ctx = await requireOrgContext(token, ["ADMIN", "DEVELOPER"]);

      let parsed: unknown;
      try {
        parsed = JSON.parse(stateJson);
      } catch {
        return { success: false as const, error: "State payload is not valid JSON." };
      }

      const dbRes = await syncScheduleToNeonDB(
        ctx.orgId,
        "Primary Production Plan",
        parsed as Parameters<typeof syncScheduleToNeonDB>[2],
        ctx.userId,
        { expectedVersion, force },
      );

      if (dbRes.conflict) {
        return {
          success: false as const,
          conflict: true as const,
          error: "Someone else saved this plan after you loaded it.",
        };
      }
      if (!dbRes.success) {
        return { success: false as const, error: "Could not save schedule to the database." };
      }

      // Best-effort object-storage backup
      try {
        await uploadAsset(`${ctx.orgId}/scheduler-state.json`, stateJson, "application/json");
      } catch (s3Err) {
        console.warn("[sync] S3 backup failed:", s3Err);
      }

      return { success: true as const, version: dbRes.version ?? null };
    } catch (err) {
      return {
        success: false as const,
        error: toClientError(err, "Could not save schedule."),
        unauthorized: err instanceof AuthError,
      };
    }
  });

export const loadStateFromCloud = createServerFn({ method: "POST" })
  .validator(z.object({ token: z.string().min(16).max(512) }))
  .handler(async ({ data: { token } }) => {
    try {
      const ctx = await requireOrgContext(token);

      const dbRes = await fetchScheduleFromNeonDB(ctx.orgId);
      if ("error" in dbRes && dbRes.error) {
        return { success: false as const, error: "Could not load schedule." };
      }
      if (dbRes.success && dbRes.data) {
        return {
          success: true as const,
          data: JSON.stringify(dbRes.data),
          version: dbRes.version ?? null,
        };
      }

      try {
        const fileContent = await getAsset(`${ctx.orgId}/scheduler-state.json`);
        if (fileContent) return { success: true as const, data: fileContent, version: null };
      } catch {
        // no backup available
      }

      return { success: true as const, data: null, version: null };
    } catch (err) {
      return {
        success: false as const,
        error: toClientError(err, "Could not load schedule."),
        unauthorized: err instanceof AuthError,
      };
    }
  });
