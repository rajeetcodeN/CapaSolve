import { z } from "zod";
import type { Machine } from "@/lib/types";
import { CONFLICT_RESPONSE, loadTenantSchedule, saveTenantSchedule } from "./tenant-schedule";

/** Machines of the organization's saved plan (the same list the web app shows). */

export async function handleGetMachinesApi(orgId: string) {
  const { data } = await loadTenantSchedule(orgId);
  return {
    status: 200,
    body: {
      success: true,
      data: { machineGroups: data.machineGroups ?? [], machines: data.machines ?? [] },
    },
  };
}

const createMachineSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().max(200).optional(),
  machineGroupId: z.string().trim().min(1).max(200),
});

export async function handlePostMachineApi(orgId: string, body: unknown) {
  const parsed = createMachineSchema.safeParse(body);
  if (!parsed.success) {
    return {
      status: 400,
      body: {
        success: false,
        error: { code: "BAD_REQUEST", message: "Required: id, machineGroupId. Optional: name." },
      },
    };
  }
  const { id, name, machineGroupId } = parsed.data;

  const schedule = await loadTenantSchedule(orgId);
  const groups = schedule.data.machineGroups ?? [];
  if (!groups.some((g) => g.id === machineGroupId)) {
    return {
      status: 404,
      body: {
        success: false,
        error: { code: "NOT_FOUND", message: `Machine group ${machineGroupId} not found.` },
      },
    };
  }
  const machines = schedule.data.machines ?? [];
  if (machines.some((m) => m.id === id)) {
    return {
      status: 409,
      body: {
        success: false,
        error: { code: "CONFLICT", message: `A machine with ID ${id} already exists.` },
      },
    };
  }

  const machine: Machine = { id, name: name || id, machineGroupId };
  schedule.data.machines = [...machines, machine];
  if (!(await saveTenantSchedule(orgId, schedule))) return CONFLICT_RESPONSE;
  return { status: 201, body: { success: true, data: { machine } } };
}
