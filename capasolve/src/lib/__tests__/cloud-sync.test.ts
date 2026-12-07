import { describe, it, expect, beforeEach, vi } from "vitest";

const saveStateToCloud = vi.fn();
const loadStateFromCloud = vi.fn();

vi.mock("../sync.server", () => ({
  saveStateToCloud: (args: unknown) => saveStateToCloud(args),
  loadStateFromCloud: (args: unknown) => loadStateFromCloud(args),
}));
vi.mock("../neon-auth", () => ({
  neonAuth: {
    getSession: async () => ({ data: { session: { access_token: "t".repeat(32) } } }),
  },
}));

const { useAppStore } = await import("../store");

const confirm = vi.fn();
vi.stubGlobal("window", { confirm });

const org = { id: "org-1", name: "Plant", plan: "FREE" as const };

function freshWorkspace() {
  useAppStore.setState({ ...useAppStore.getInitialState(), organization: org }, true);
}

beforeEach(() => {
  saveStateToCloud.mockReset();
  loadStateFromCloud.mockReset();
  confirm.mockReset();
  freshWorkspace();
});

describe("saveToCloud", () => {
  it("sends machines and setup rules with the last known version", async () => {
    useAppStore.setState({ cloudVersion: "v1" });
    saveStateToCloud.mockResolvedValue({ success: true, version: "v2" });

    await useAppStore.getState().saveToCloud();

    const sent = saveStateToCloud.mock.calls[0][0].data;
    const payload = JSON.parse(sent.stateJson);
    expect(sent.expectedVersion).toBe("v1");
    expect(sent.force).toBe(false);
    expect(payload.machines.length).toBeGreaterThan(0);
    expect(payload).toHaveProperty("setupMatrixRules");
    expect(payload).toHaveProperty("materialsInventory");
    expect(payload).not.toHaveProperty("language");
    expect(useAppStore.getState().cloudVersion).toBe("v2");
  });

  it("does not overwrite a newer cloud plan unless the user confirms", async () => {
    saveStateToCloud.mockResolvedValueOnce({ success: false, conflict: true, error: "x" });
    confirm.mockReturnValueOnce(false);
    await useAppStore.getState().saveToCloud();
    expect(saveStateToCloud).toHaveBeenCalledTimes(1);

    saveStateToCloud
      .mockResolvedValueOnce({ success: false, conflict: true, error: "x" })
      .mockResolvedValueOnce({ success: true, version: "v9" });
    confirm.mockReturnValueOnce(true);
    await useAppStore.getState().saveToCloud();
    expect(saveStateToCloud).toHaveBeenCalledTimes(3);
    expect(saveStateToCloud.mock.calls[2][0].data.force).toBe(true);
    expect(useAppStore.getState().cloudVersion).toBe("v9");
  });
});

describe("autoLoadFromCloud", () => {
  const cloudPlan = {
    orders: [
      {
        id: "C1",
        orderId: "C1",
        material: "M",
        orderQty: 1,
        sopStartDate: "2026-11-02",
        sopStartTime: "08:00:00",
      },
    ],
    processes: [],
    machines: [{ id: "CM1", name: "Cloud mill", machineGroupId: "G" }],
  };

  it("loads the saved plan into an untouched workspace", async () => {
    loadStateFromCloud.mockResolvedValue({
      success: true,
      data: JSON.stringify(cloudPlan),
      version: "v5",
    });
    await useAppStore.getState().autoLoadFromCloud();
    const s = useAppStore.getState();
    expect(s.orders.map((o) => o.id)).toEqual(["C1"]);
    expect(s.machines.map((m) => m.id)).toEqual(["CM1"]);
    expect(s.cloudVersion).toBe("v5");
  });

  it("keeps unsaved local work instead of replacing it", async () => {
    useAppStore.setState({
      orders: [
        {
          id: "L1",
          orderId: "L1",
          material: "M",
          orderQty: 1,
          sopStartDate: "2026-11-02",
          sopStartTime: "08:00:00",
        },
      ],
    });
    loadStateFromCloud.mockResolvedValue({
      success: true,
      data: JSON.stringify(cloudPlan),
      version: "v5",
    });
    await useAppStore.getState().autoLoadFromCloud();
    expect(useAppStore.getState().orders.map((o) => o.id)).toEqual(["L1"]);
    expect(useAppStore.getState().cloudVersion).toBeNull();
  });
});

describe("order safety", () => {
  it("rejects a work order whose ID already exists", () => {
    const add = useAppStore.getState().addWorkOrderWithRouting;
    const step = {
      processId: 10,
      machineId: "M1",
      processText: "Op",
      setupTimeMin: 0,
      processTimeMin: 1,
    };
    add({ orderId: "WO-1", material: "A", sopStartDate: "2026-11-02", orderQty: 5 }, [step]);
    add({ orderId: "WO-1", material: "B", sopStartDate: "2026-11-02", orderQty: 9 }, [step]);
    const orders = useAppStore.getState().orders.filter((o) => o.orderId === "WO-1");
    expect(orders).toHaveLength(1);
    expect(orders[0].material).toBe("A");
  });

  it("Release All leaves started and finished steps alone", () => {
    useAppStore.setState({
      processes: [
        { id: "p1", status: "SCHEDULED", executionStatus: "COMPLETED" },
        { id: "p2", status: "SCHEDULED", executionStatus: "QUEUED" },
        { id: "p3", status: "SCHEDULED", executionStatus: "IN_PROGRESS" },
      ] as never,
    });
    useAppStore.getState().releaseAllScheduled();
    const byId = Object.fromEntries(
      useAppStore.getState().processes.map((p) => [p.id, p.executionStatus]),
    );
    expect(byId).toEqual({ p1: "COMPLETED", p2: "PLANNED", p3: "IN_PROGRESS" });
  });
});

describe("no invented data", () => {
  it("adds a workstation once and rejects a duplicate ID", () => {
    const { addMachine, machineGroups } = useAppStore.getState();
    const group = machineGroups[0].id;
    expect(addMachine({ id: "NEW-1", name: "Saw", machineGroupId: group })).toBe(true);
    expect(addMachine({ id: "NEW-1", name: "Other", machineGroupId: group })).toBe(false);
    expect(useAppStore.getState().machines.filter((m) => m.id === "NEW-1")).toHaveLength(1);
  });

  it("reports untracked materials instead of claiming stock", () => {
    useAppStore.setState({ materialsInventory: [] });
    const r = useAppStore.getState().checkMaterialReadiness("UNKNOWN-SKU", 10);
    expect(r.readiness).toBe("UNTRACKED");
    expect(r.available).toBe(0);
  });
});

describe("review fixes", () => {
  it("does not treat re-solved dates as unsaved work", async () => {
    const step = {
      id: "p1",
      orderId: "C1",
      processId: 10,
      machineId: "M1",
      originalMachineId: "M1",
      status: "UNSCHEDULED",
      scheduledStart: null,
      scheduledEnd: null,
    };
    loadStateFromCloud.mockResolvedValueOnce({
      success: true,
      data: JSON.stringify({ orders: [], processes: [step] }),
      version: "v1",
    });
    await useAppStore.getState().autoLoadFromCloud();
    // The solver later places the step on another machine of the group with real dates.
    useAppStore.setState({
      processes: [
        {
          ...step,
          machineId: "M2",
          status: "SCHEDULED",
          scheduledStart: "2026-11-02T08:00:00.000Z",
          scheduledEnd: "2026-11-02T09:00:00.000Z",
        },
      ] as never,
    });
    loadStateFromCloud.mockResolvedValueOnce({
      success: true,
      data: JSON.stringify({ orders: [], processes: [{ ...step, id: "p2" }] }),
      version: "v2",
    });
    await useAppStore.getState().autoLoadFromCloud();
    expect(useAppStore.getState().cloudVersion).toBe("v2");
    expect(useAppStore.getState().processes.map((p) => p.id)).toEqual(["p2"]);
  });
});
