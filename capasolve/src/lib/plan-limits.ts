export interface PlanLimits {
  maxOrders: number;
  maxMachines: number;
  maxHorizonDays: number;
  solverTimeoutMs: number;
  allowCustomShifts: boolean;
  allowApiKeyAccess: boolean;
  allowExportExcel: boolean;
}

// During the beta every workspace is on FREE and gets the full product. These limits only
// protect the server from oversized solves.
export const PLAN_TIERS: Record<string, PlanLimits> = {
  FREE: {
    maxOrders: 2000,
    maxMachines: 100,
    maxHorizonDays: 365,
    solverTimeoutMs: 30000,
    allowCustomShifts: true,
    allowApiKeyAccess: true,
    allowExportExcel: true,
  },
  PRO: {
    maxOrders: 2000,
    maxMachines: 100,
    maxHorizonDays: 365,
    solverTimeoutMs: 30000,
    allowCustomShifts: true,
    allowApiKeyAccess: true,
    allowExportExcel: true,
  },
  ENTERPRISE: {
    maxOrders: 10000,
    maxMachines: 500,
    maxHorizonDays: 1095, // 3 years
    solverTimeoutMs: 120000,
    allowCustomShifts: true,
    allowApiKeyAccess: true,
    allowExportExcel: true,
  },
};

export function getPlanLimits(planName?: string): PlanLimits {
  const normalized = (planName || "FREE").toUpperCase();
  return PLAN_TIERS[normalized] || PLAN_TIERS.FREE;
}

export function validateOptimizationPayload(
  orderCount: number,
  machineCount: number,
  planName: string,
): { allowed: boolean; reason?: string } {
  const limits = getPlanLimits(planName);

  if (orderCount > limits.maxOrders) {
    return {
      allowed: false,
      reason: `This workspace can schedule at most ${limits.maxOrders} orders at once; the request had ${orderCount}.`,
    };
  }

  if (machineCount > limits.maxMachines) {
    return {
      allowed: false,
      reason: `This workspace can schedule at most ${limits.maxMachines} machines at once; the request had ${machineCount}.`,
    };
  }

  return { allowed: true };
}
