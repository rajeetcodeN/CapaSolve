import { z } from "zod";
import { CONFLICT_RESPONSE, loadTenantSchedule, saveTenantSchedule } from "./tenant-schedule";

/** Capacity settings of the organization's saved plan (the same values the web app uses). */

const DEFAULT_SETTER_PCT = 100;
const DEFAULT_OPERATOR_PCT = 200;

export async function handleGetCapacityApi(orgId: string) {
  const { data } = await loadTenantSchedule(orgId);
  return {
    status: 200,
    body: {
      success: true,
      data: {
        globalSetterCapacity: data.globalSetterCapacity ?? DEFAULT_SETTER_PCT,
        globalOperatorCapacity: data.globalOperatorCapacity ?? DEFAULT_OPERATOR_PCT,
        dailyCapacities: data.dailyCapacities ?? {},
      },
    },
  };
}

const overrideSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD"),
  setterCapacityPct: z.number().int().min(0).max(1000).optional(),
  operatorCapacityPct: z.number().int().min(0).max(1000).optional(),
  isHoliday: z.boolean().optional(),
});

export async function handlePostCapacityOverrideApi(orgId: string, body: unknown) {
  const parsed = overrideSchema.safeParse(body);
  if (!parsed.success) {
    return {
      status: 400,
      body: {
        success: false,
        error: {
          code: "BAD_REQUEST",
          message: "Required: date (YYYY-MM-DD).",
          details: parsed.error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`),
        },
      },
    };
  }
  const d = parsed.data;

  const schedule = await loadTenantSchedule(orgId);
  const daily = { ...(schedule.data.dailyCapacities ?? {}) };
  const current = daily[d.date] ?? {
    setter: schedule.data.globalSetterCapacity ?? DEFAULT_SETTER_PCT,
    process: schedule.data.globalOperatorCapacity ?? DEFAULT_OPERATOR_PCT,
  };
  const isHoliday = d.isHoliday ?? current.isHoliday ?? false;
  const override = {
    setter: isHoliday ? 0 : (d.setterCapacityPct ?? current.setter),
    process: isHoliday ? 0 : (d.operatorCapacityPct ?? current.process),
    isHoliday,
  };
  daily[d.date] = override;
  schedule.data.dailyCapacities = daily;

  if (!(await saveTenantSchedule(orgId, schedule))) return CONFLICT_RESPONSE;
  return { status: 200, body: { success: true, data: { date: d.date, override } } };
}
