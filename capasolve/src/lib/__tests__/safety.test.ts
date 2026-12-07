import { describe, it, expect } from "vitest";
import { escapeHtml, toCsv } from "../utils";
import { generateSchedule, MAX_STEP_MINUTES } from "../scheduler";
import type { Machine, Order, OrderProcess } from "../types";

describe("escapeHtml", () => {
  it("neutralises markup from imported data", () => {
    expect(escapeHtml(`<img src=x onerror="alert(1)">`)).toBe(
      "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;",
    );
    expect(escapeHtml(null)).toBe("");
  });
});

describe("toCsv", () => {
  it("quotes cells and stops spreadsheet formulas", () => {
    const csv = toCsv([
      ["id", "material"],
      ['=HYPERLINK("http://evil")', 'Steel "A", 4140'],
      ["-5", "@SUM(A1)"],
    ]);
    const lines = csv.split("\n");
    expect(lines[0]).toBe("id,material");
    expect(lines[1]).toBe(`"'=HYPERLINK(""http://evil"")","Steel ""A"", 4140"`);
    expect(lines[2]).toBe(`'-5,'@SUM(A1)`);
  });
});

describe("solver input limits", () => {
  const machines: Machine[] = [{ id: "M1", machineGroupId: "G1", name: "Mill" }];
  const orders: Order[] = [
    {
      id: "O1",
      orderId: "O1",
      material: "Steel",
      orderQty: 1,
      sopStartDate: "2026-11-02",
      sopStartTime: "08:00:00",
      priority: "Med",
    },
  ];
  const step = (id: string, minutes: number): OrderProcess => ({
    id,
    orderId: "O1",
    processId: 10,
    machineId: "M1",
    processText: "Op",
    baseQty: 1,
    setupTimeMin: 0,
    processTimeMin: minutes,
    sumV2: minutes,
    totalTimeMin: minutes,
    manpowerUtilizationMin: 1,
    sumV3: 1,
    manpowerPct: 1,
    status: "UNSCHEDULED",
    scheduledStart: null,
    scheduledEnd: null,
  });

  it("skips infinite or oversized steps with a warning instead of hanging", () => {
    const result = generateSchedule(
      orders,
      [step("bad-inf", Infinity), step("bad-big", MAX_STEP_MINUTES + 1)],
      machines,
      "full",
    );
    expect(result.slots).toHaveLength(0);
    expect(result.warnings.filter((w) => w.includes("skipped"))).toHaveLength(2);
  });
});

describe("solver correctness (Batch I)", () => {
  const machines: Machine[] = [
    { id: "M1", machineGroupId: "G1", name: "Mill 1" },
    { id: "M2", machineGroupId: "G2", name: "Lathe" },
  ];
  const order = (id: string, material: string): Order => ({
    id,
    orderId: id,
    material,
    orderQty: 1,
    sopStartDate: "2026-11-02",
    sopStartTime: "08:00:00",
    priority: "Med",
  });
  const step = (id: string, orderId: string, machineId: string, setup: number): OrderProcess => ({
    id,
    orderId,
    processId: 10,
    machineId,
    processText: "Op",
    baseQty: 1,
    setupTimeMin: setup,
    processTimeMin: 30,
    sumV2: 30,
    totalTimeMin: setup + 30,
    manpowerUtilizationMin: 1,
    sumV3: 1,
    manpowerPct: 1,
    status: "UNSCHEDULED",
    scheduledStart: null,
    scheduledEnd: null,
  });

  it("does not change the processes it is given", () => {
    const procs = [step("a", "O1", "M1", 60), step("b", "O2", "M1", 60)];
    const before = JSON.stringify(procs);
    generateSchedule(
      [order("O1", "STEEL"), order("O2", "ALU")],
      procs,
      machines,
      "full",
      false,
      true,
      true,
      true,
      {},
      100,
      200,
      0,
      [{ id: "r", fromMaterial: "*", toMaterial: "*", setupTimeMin: 5 }],
    );
    expect(JSON.stringify(procs)).toBe(before);
  });

  it("keeps planned maintenance off that machine only", () => {
    const result = generateSchedule(
      [order("O1", "STEEL"), order("O2", "ALU")],
      [step("a", "O1", "M1", 0), step("b", "O2", "M2", 0)],
      machines,
      "workstation",
      false,
      true,
      true,
      true,
      {},
      100,
      200,
      0,
      [],
      undefined,
      [{ id: "d", machineId: "M1", startDate: "2026-11-02", endDate: "2026-11-02" }],
    );
    const days = (id: string) =>
      new Set(result.slots.filter((s) => s.processId === id).map((s) => s.date));
    expect(days("a").has("2026-11-02")).toBe(false);
    expect(days("b").has("2026-11-02")).toBe(true);
  });
});

describe("date order", () => {
  it("reads numeric dates day-first unless the second number cannot be a month", async () => {
    const { parseAndNormalizeDate } = await import("../dataCleaner");
    const { parseSOPDate } = await import("../scheduler");
    expect(parseAndNormalizeDate("03/04/2026")).toBe("2026-04-03");
    expect(parseAndNormalizeDate("06/15/2026")).toBe("2026-06-15");
    expect(parseAndNormalizeDate("25-12-2026")).toBe("2026-12-25");
    const d = parseSOPDate("06/15/2026", "08:00:00");
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 5, 15]);
  });
});
