import { z } from "zod";
import { Order, OrderProcess } from "@/lib/types";
import { CONFLICT_RESPONSE, loadTenantSchedule, saveTenantSchedule } from "./tenant-schedule";

/**
 * Work-order endpoints. Orders are stored per organization inside the organization's primary
 * schedule (the same plan the web app loads), so tenants are fully isolated.
 */

const MAX_ORDERS_PER_REQUEST = 10_000;
const MAX_PROCESSES_PER_REQUEST = 50_000;

const orderSchema = z.object({ id: z.string().min(1).max(200) }).passthrough();
const processSchema = z
  .object({ orderId: z.string().min(1).max(200), processId: z.string().min(1).max(200) })
  .passthrough();

export const postOrdersSchema = z.object({
  orders: z.array(orderSchema).max(MAX_ORDERS_PER_REQUEST),
  processes: z.array(processSchema).max(MAX_PROCESSES_PER_REQUEST).optional(),
});

export async function handleGetOrdersApi(orgId: string, searchQuery?: string) {
  const {
    data: { orders },
  } = await loadTenantSchedule(orgId);
  let filtered = orders;
  if (searchQuery) {
    const q = searchQuery.toLowerCase().slice(0, 200);
    const has = (v: unknown) =>
      String(v ?? "")
        .toLowerCase()
        .includes(q);
    filtered = orders.filter((o) => has(o.id) || has(o.orderId) || has(o.material));
  }
  return { success: true, data: { count: filtered.length, orders: filtered } };
}

export async function handlePostOrdersApi(orgId: string, body: unknown) {
  const parsed = postOrdersSchema.safeParse(body);
  if (!parsed.success) {
    return {
      status: 400,
      body: {
        success: false,
        error: {
          code: "BAD_REQUEST",
          message:
            "Payload must be { orders: [{ id, ... }], processes?: [{ orderId, processId, ... }] }",
          details: parsed.error.issues.slice(0, 10).map((i) => `${i.path.join(".")}: ${i.message}`),
        },
      },
    };
  }

  const tenant = await loadTenantSchedule(orgId);
  const schedule = tenant.data;
  const orderIndex = new Map(schedule.orders.map((o, i) => [o.id, i]));
  for (const incoming of parsed.data.orders as unknown as Order[]) {
    const idx = orderIndex.get(incoming.id);
    if (idx !== undefined) schedule.orders[idx] = incoming;
    else {
      orderIndex.set(incoming.id, schedule.orders.length);
      schedule.orders.push(incoming);
    }
  }

  if (parsed.data.processes) {
    const procKey = (p: OrderProcess) => `${p.orderId}::${p.processId}`;
    const procIndex = new Map(schedule.processes.map((p, i) => [procKey(p), i]));
    for (const incoming of parsed.data.processes as unknown as OrderProcess[]) {
      const idx = procIndex.get(procKey(incoming));
      if (idx !== undefined) schedule.processes[idx] = incoming;
      else {
        procIndex.set(procKey(incoming), schedule.processes.length);
        schedule.processes.push(incoming);
      }
    }
  }

  if (!(await saveTenantSchedule(orgId, tenant))) return CONFLICT_RESPONSE;

  return {
    status: 200,
    body: {
      success: true,
      data: {
        message: `Successfully synchronized ${parsed.data.orders.length} orders.`,
        ordersCount: schedule.orders.length,
      },
    },
  };
}

export async function handleDeleteOrderApi(orgId: string, orderId: string) {
  if (!orderId || orderId.length > 200) {
    return {
      status: 400,
      body: { success: false, error: { code: "BAD_REQUEST", message: "Order ID is required." } },
    };
  }

  const tenant = await loadTenantSchedule(orgId);
  const schedule = tenant.data;
  // Orders created in the web app have an internal id and a separate order number; steps
  // reference either one, so match both.
  const target = schedule.orders.find((o) => o.id === orderId || o.orderId === orderId);
  const removed = Boolean(target);
  if (target) {
    const keys = new Set([target.id, target.orderId]);
    schedule.orders = schedule.orders.filter((o) => o !== target);
    schedule.processes = schedule.processes.filter((p) => !keys.has(p.orderId));
  }
  if (removed && !(await saveTenantSchedule(orgId, tenant))) return CONFLICT_RESPONSE;

  return {
    status: removed ? 200 : 404,
    body: removed
      ? { success: true, data: { message: `Order ${orderId} removed.`, removed: true } }
      : { success: false, error: { code: "NOT_FOUND", message: `Order ${orderId} not found.` } },
  };
}
