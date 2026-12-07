import { z } from "zod";
import { generateSchedule } from "@/lib/scheduler";
import { validateOptimizationPayload } from "@/lib/plan-limits";
import type { Machine, Order, OrderProcess, OptimizationMode, SetupMatrixRule } from "@/lib/types";

const solveSchema = z.object({
  orders: z.array(z.object({ id: z.string().min(1) }).passthrough()).max(10_000),
  processes: z.array(z.object({ orderId: z.string().min(1) }).passthrough()).max(50_000),
  machines: z
    .array(z.object({ id: z.string().min(1) }).passthrough())
    .max(1_000)
    .optional(),
  optimizationMode: z.enum(["full", "workstation", "pre"]).optional(),
  groupSerialization: z.boolean().optional(),
  allowProcessOverlap: z.boolean().optional(),
  allowSopOverride: z.boolean().optional(),
  maxUtilizeResources: z.boolean().optional(),
  maxPreponeWeeks: z.number().int().min(0).max(52).optional(),
  globalSetterCapacity: z.number().min(0).max(10_000).optional(),
  globalOperatorCapacity: z.number().min(0).max(10_000).optional(),
  dailyCapacities: z
    .record(
      z.string(),
      z.object({
        setter: z.number(),
        process: z.number(),
        isHoliday: z.boolean().optional(),
      }),
    )
    .optional(),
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
    .optional(),
});

export type SolveApiRequest = z.infer<typeof solveSchema>;

export function validateSolveRequest(body: unknown): { valid: boolean; errors?: string[] } {
  const parsed = solveSchema.safeParse(body);
  if (parsed.success) return { valid: true, errors: [] };
  return {
    valid: false,
    errors: parsed.error.issues
      .slice(0, 10)
      .map((i) => `${i.path.join(".") || "body"}: ${i.message}`),
  };
}

export function handleScheduleSolveApi(body: unknown, plan: string) {
  const parsed = solveSchema.safeParse(body);
  if (!parsed.success) {
    return {
      success: false as const,
      error: {
        code: "INVALID_PAYLOAD",
        message: "Validation failed for schedule solve payload.",
        details: parsed.error.issues
          .slice(0, 10)
          .map((i) => `${i.path.join(".") || "body"}: ${i.message}`),
      },
    };
  }
  const req = parsed.data;
  const machines = (req.machines || []) as unknown as Machine[];

  const limits = validateOptimizationPayload(req.orders.length, machines.length, plan);
  if (!limits.allowed) {
    return {
      success: false as const,
      error: { code: "PLAN_LIMIT_EXCEEDED", message: limits.reason || "Plan limit exceeded." },
    };
  }

  const startTime = performance.now();
  const scheduleResult = generateSchedule(
    req.orders as unknown as Order[],
    req.processes as unknown as OrderProcess[],
    machines,
    (req.optimizationMode || "full") as OptimizationMode,
    req.groupSerialization ?? false,
    req.allowProcessOverlap ?? true,
    req.allowSopOverride ?? true,
    req.maxUtilizeResources ?? true,
    req.dailyCapacities || {},
    req.globalSetterCapacity ?? 100,
    req.globalOperatorCapacity ?? 200,
    req.maxPreponeWeeks ?? 0,
    (req.setupMatrixRules || []) as SetupMatrixRule[],
  );
  const solveTimeMs = Math.round(performance.now() - startTime);

  return {
    success: true as const,
    data: {
      totalSlots: scheduleResult.slots.length,
      solveTimeMs,
      warnings: scheduleResult.warnings,
      slots: scheduleResult.slots,
      ordersCount: req.orders.length,
      processesCount: req.processes.length,
    },
  };
}
