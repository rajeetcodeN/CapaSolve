import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { sql } from "../neon";
import { AuthError, requireOrgContext, toClientError } from "../session.server";
import { validateOptimizationPayload } from "../plan-limits";
import { generateSchedule } from "../scheduler";
import type { Machine, Order, OrderProcess, OptimizationMode, SetupMatrixRule } from "../types";

const tokenSchema = z.string().min(16).max(512);

/** Validates that an element is an object with a string field `key`, keeping its full type. */
const withStringKey = <T>(key: string) =>
  z.custom<T>(
    (v) =>
      typeof v === "object" &&
      v !== null &&
      typeof (v as Record<string, unknown>)[key] === "string",
    { message: `Each item must have a string '${key}'` },
  );

// Schema for running server-side schedule optimization
const optimizeInputSchema = z.object({
  token: tokenSchema,
  scheduleId: z.string().uuid().optional(),
  orders: z.array(withStringKey<Order>("id")).max(10_000),
  processes: z.array(withStringKey<OrderProcess>("orderId")).max(50_000),
  machines: z.array(withStringKey<Machine>("id")).max(1_000),
  optimizeMode: z.enum(["pre", "workstation", "full"]).default("full"),
  groupSerialization: z.boolean().default(false),
  allowProcessOverlap: z.boolean().default(false),
  allowSopOverride: z.boolean().default(false),
  maxUtilizeResources: z.boolean().default(false),
  dailyCapacities: z
    .record(
      z.string(),
      z.object({ setter: z.number(), process: z.number(), isHoliday: z.boolean().optional() }),
    )
    .optional()
    .default({}),
  globalSetterCapacity: z.number().min(0).max(10_000).default(100),
  globalOperatorCapacity: z.number().min(0).max(10_000).default(200),
  maxPreponeWeeks: z.number().int().min(0).max(52).default(0),
  setupMatrixRules: z
    .array(
      z.object({
        id: z.string().max(200),
        fromMaterial: z.string().max(200),
        toMaterial: z.string().max(200),
        machineGroupId: z.string().max(200).optional(),
        setupTimeMin: z.number().min(0).max(43_200),
        description: z.string().max(500).optional(),
      }),
    )
    .max(5_000)
    .default([]),
  machineDowntimes: z
    .array(
      z.object({
        id: z.string().max(200),
        machineId: z.string().max(200),
        startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        reason: z.string().max(500).optional(),
      }),
    )
    .max(5_000)
    .default([]),
});

export const runOptimizeScheduleServer = createServerFn({ method: "POST" })
  .validator(optimizeInputSchema)
  .handler(async ({ data }) => {
    const startTime = Date.now();
    try {
      const { orgId, userId, plan } = await requireOrgContext(data.token, ["ADMIN", "DEVELOPER"]);

      const validation = validateOptimizationPayload(
        data.orders.length,
        data.machines.length,
        plan,
      );
      if (!validation.allowed) {
        return { success: false as const, error: validation.reason };
      }

      const result = generateSchedule(
        data.orders,
        data.processes,
        data.machines,
        data.optimizeMode as OptimizationMode,
        data.groupSerialization,
        data.allowProcessOverlap,
        data.allowSopOverride,
        data.maxUtilizeResources,
        data.dailyCapacities,
        data.globalSetterCapacity,
        data.globalOperatorCapacity,
        data.maxPreponeWeeks,
        data.setupMatrixRules as SetupMatrixRule[],
        undefined,
        data.machineDowntimes,
      );

      const durationMs = Date.now() - startTime;

      // Solving never writes the plan: saving goes through saveStateToCloud, which has the
      // version check and the full payload. A given scheduleId only records a run log entry.
      if (data.scheduleId) {
        const owned = await sql`
          SELECT 1 FROM public.schedules
          WHERE id = ${data.scheduleId}::uuid AND org_id = ${orgId}::uuid
          LIMIT 1;
        `;
        if (owned.length === 0) {
          return { success: false as const, error: "Schedule not found." };
        }

        await sql`
          INSERT INTO public.schedule_execution_logs (
            schedule_id, org_id, triggered_by, order_count, process_count,
            duration_ms, status, warning_count
          ) VALUES (
            ${data.scheduleId}::uuid, ${orgId}::uuid, ${userId}::uuid, ${data.orders.length},
            ${data.processes.length}, ${durationMs},
            ${result.warnings.length > 0 ? "WARNING" : "SUCCESS"}, ${result.warnings.length}
          );
        `;
      }

      return {
        success: true as const,
        slots: result.slots,
        warnings: result.warnings,
        slotsCount: result.slots.length,
        warningsCount: result.warnings.length,
        durationMs,
      };
    } catch (err) {
      return {
        success: false as const,
        error: toClientError(err, "Failed to execute optimization solver"),
        unauthorized: err instanceof AuthError,
      };
    }
  });

export const fetchSchedulesServer = createServerFn({ method: "POST" })
  .validator(z.object({ token: tokenSchema }))
  .handler(async ({ data }) => {
    try {
      const ctx = await requireOrgContext(data.token);
      const schedules = await sql`
        SELECT id, name, created_at, updated_at, created_by
        FROM public.schedules
        WHERE org_id = ${ctx.orgId}::uuid
        ORDER BY updated_at DESC;
      `;
      return { success: true as const, schedules };
    } catch (err) {
      return { success: false as const, error: toClientError(err, "Could not load schedules") };
    }
  });
