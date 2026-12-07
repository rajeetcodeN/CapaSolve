/**
 * CapaSolve SaaS — Industrial AI Schedule Assistant Engine
 * Analyzes production schedules, identifies machine bottlenecks, SOP delays,
 * and provides 1-click AI optimization recommendations.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { Order, OrderProcess, ScheduleSlot } from "./types";
import { getAccessToken } from "./neon-auth";
import { requireOrgContext, toClientError } from "./session.server";
import { checkRateLimit } from "./rate-limit.server";

export interface AIAnalysisResult {
  summary: string;
  bottlenecks: string[];
  recommendations: Array<{
    title: string;
    description: string;
    impact: "High" | "Medium" | "Low";
    actionType:
      | "CHANGE_OPTIMIZATION_MODE"
      | "DISABLE_SETTER_CONSTRAINT"
      | "PREPONE_ORDERS"
      | "REBALANCE_GROUPS";
  }>;
  utilizationScore: number;
  otdScore: number;
  aiModel?: string;
  provider?: string;
}

export interface ScenarioContextInfo {
  type?: string;
  machineId?: string;
  machineName?: string;
  machineGroupId?: string;
  machineGroupName?: string;
  downtimeHours?: number;
  groupDelayHours?: number;
  resourceType?: string;
  capacityReductionPct?: number;
  shiftOption?: string;
  rushOrderId?: string;
  startDate?: string;
  shiftedOrdersCount?: number;
  branchName?: string;
}

// Server-side function: Safely executes Mistral AI calls without exposing API keys to the browser
export const requestMistralAiAnalysisServerFn = createServerFn({ method: "POST" })
  .validator(
    z.object({ token: z.string().min(16).max(512), promptText: z.string().min(1).max(30_000) }),
  )
  .handler(async ({ data: { token, promptText } }) => {
    let orgId: string;
    try {
      orgId = (await requireOrgContext(token)).orgId;
    } catch (err) {
      return { success: false, data: null, error: toClientError(err, "Not authorized.") };
    }

    // Per-organization AI quota (requests per hour)
    const aiRequestsPerHour = Number(process.env.AI_REQUESTS_PER_HOUR || 60);
    const rl = await checkRateLimit(`ai:${orgId}`, aiRequestsPerHour, 3600);
    if (!rl.allowed) {
      return {
        success: false,
        data: null,
        error: `AI request limit reached. Try again in ${Math.ceil(rl.resetInSec / 60)} min.`,
      };
    }

    const apiKey = process.env.MISTRAL_API_KEY;
    const modelName = process.env.MISTRAL_MODEL || "mistral-small-latest";

    if (!apiKey) {
      return { success: false, data: null, error: "AI assistant is not configured." };
    }

    try {
      const response = await fetch("https://api.mistral.ai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: modelName,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: "You are an expert industrial AI Assistant. Return valid JSON only.",
            },
            {
              role: "user",
              content: promptText,
            },
          ],
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        console.warn("Mistral AI server API error:", response.status, errText);
        return { success: false, data: null, error: "AI service returned an error." };
      }

      const json = await response.json();
      const contentStr = json?.choices?.[0]?.message?.content || "";
      const parsed = JSON.parse(contentStr);
      return { success: true, data: parsed, error: null };
    } catch (err) {
      console.warn("Mistral AI server exception:", err);
      return { success: false, data: null, error: "Failed to contact the AI service." };
    }
  });

export async function analyzeScheduleWithAI(
  orders: Order[],
  processes: OrderProcess[],
  slots: ScheduleSlot[],
  setterCapPct: number = 500,
  contextScenario?: ScenarioContextInfo,
): Promise<AIAnalysisResult> {
  const totalOrders = orders.length;
  const totalProcesses = processes.length;
  const totalSlots = slots.length;

  const unscheduledCount = processes.filter((p) => p.status === "UNSCHEDULED").length;
  const lateOrdersCount = orders.filter((o) => {
    const proc = processes.find((p) => p.orderId === o.id);
    if (!proc?.scheduledEnd || !o.sopStartDate) return false;
    return new Date(proc.scheduledEnd) > new Date(o.sopStartDate);
  }).length;

  const scenarioStr = contextScenario?.type
    ? `\nACTIVE SIMULATION CONTEXT & FORM CONFIGURATION:
- Selected Scenario Case: ${contextScenario.type.replace(/_/g, " ").toUpperCase()}
- Target Workstation: ${contextScenario.machineName || contextScenario.machineId || "All Lines"} (ID: ${contextScenario.machineId || "N/A"})
- Target Machine Group: ${contextScenario.machineGroupName || contextScenario.machineGroupId || "N/A"} (ID: ${contextScenario.machineGroupId || "N/A"})
- Selected Delay / Downtime Duration: ${contextScenario.groupDelayHours || contextScenario.downtimeHours || 24} Hours Delay
- Staffing Reduction: ${contextScenario.capacityReductionPct ? `${contextScenario.capacityReductionPct}% (${contextScenario.resourceType})` : "Standard Staffing"}
- Shift Option: ${contextScenario.shiftOption || "Standard Operating Hours"}
- Target Rush Order: ${contextScenario.rushOrderId ? `Order #${contextScenario.rushOrderId}` : "N/A"}
- Effective Start Date: ${contextScenario.startDate || "Immediate"}
- Dynamically Shifted Work Orders: ${contextScenario.shiftedOrdersCount || 0} orders
- Scenario Title: ${contextScenario.branchName || "Form Configuration Scenario"}`
    : "\nACTIVE SCENARIO CONTEXT: Master Live Dispatch Baseline Schedule.";

  // Prompt construction for AI API
  const promptText = `You are an expert AI Manufacturing Production Scheduler. Analyze this active factory schedule and scenario context:
- Total Work Orders: ${totalOrders}
- Total Process Steps: ${totalProcesses}
- Allocated Timeline Slots: ${totalSlots}
- Unscheduled Process Steps: ${unscheduledCount}
- SOP Late Target Orders: ${lateOrdersCount}
- Setup Staffing Capacity Ceiling: ${setterCapPct}%${scenarioStr}

Provide a concise JSON analysis formatted EXACTLY as:
{
  "summary": "Short 2-sentence summary of schedule health and scenario breakdown impact",
  "bottlenecks": ["Observation 1", "Observation 2"],
  "recommendations": [
    {
      "title": "Actionable Title",
      "description": "Explanation of fix or machine divert route",
      "impact": "High",
      "actionType": "DISABLE_SETTER_CONSTRAINT"
    }
  ],
  "utilizationScore": 88,
  "otdScore": 94
}`;

  try {
    const token = await getAccessToken();
    const serverResult = token
      ? await requestMistralAiAnalysisServerFn({ data: { token, promptText } })
      : null;
    if (serverResult?.success && serverResult.data) {
      return {
        ...serverResult.data,
        aiModel: "Mistral AI",
        provider: "Mistral AI Assistant",
      } as AIAnalysisResult;
    }
  } catch (err) {
    console.warn("Server AI analysis call skipped or failed, using local heuristic engine:", err);
  }

  // Rule-based summary used when the AI service is unavailable. Every figure comes from the plan.
  const otdScore =
    totalOrders > 0 ? Math.round(((totalOrders - lateOrdersCount) / totalOrders) * 100) : 0;
  // Share of steps the solver could place; there is no machine-hour utilisation figure here.
  const utilizationScore =
    totalProcesses > 0
      ? Math.round(((totalProcesses - unscheduledCount) / totalProcesses) * 100)
      : 0;

  const isNoSetterMode = setterCapPct <= 0;

  let summary = `Rule-based summary (AI unavailable): ${utilizationScore}% of ${totalProcesses} steps are scheduled, and ${lateOrdersCount} of ${totalOrders} orders miss their SOP target date.`;
  let bottlenecks = [
    unscheduledCount > 0
      ? `${unscheduledCount} steps are unscheduled due to workstation capacity constraints.`
      : "All steps are scheduled.",
    setterCapPct < 100
      ? `Setup staffing cap is restricted at ${setterCapPct}%. Setup changeover queuing observed.`
      : `Setup staffing is at ${setterCapPct}%.`,
  ];
  let recommendations: AIAnalysisResult["recommendations"] = [
    {
      title: isNoSetterMode
        ? "Switch to Fully-Optimized Staff Mode"
        : "Enable Operator Self-Setup Mode",
      description: isNoSetterMode
        ? "If dedicated setup technicians become available, set Setter Capacity to 100% or 300% to separate setup from machining."
        : "If no dedicated setup technician is present on shift, enable Operator Self-Setup mode to route setups into operator capacity.",
      impact: "High",
      actionType: "DISABLE_SETTER_CONSTRAINT",
    },
    {
      title: "Rebalance Workstation Machine Group Load",
      description:
        "Allow shift-in-group flexibility to distribute SOP process steps to alternate workstations in Group M1.",
      impact: "Medium",
      actionType: "REBALANCE_GROUPS",
    },
  ];

  if (contextScenario?.type === "resource_unavailable") {
    summary = `Scenario overview: Technician staffing shortage (${contextScenario.capacityReductionPct || 50}% reduction) active. Workstation re-routing alone is ineffective due to labor constraints. AI recommends Operator Self-Setup Mode.`;
    bottlenecks = [
      `Technician pool (${contextScenario.resourceType || "Setter"}) reduced by ${contextScenario.capacityReductionPct || 50}%. Setup changeover queuing observed.`,
      `Labor shortage limits machine utilization across all workstation lines.`,
    ];
    recommendations = [
      {
        title: "Enable Operator Self-Setup Mode (Bypass Setter Constraint)",
        description:
          "Allow machining operators to perform changeovers directly, bypassing dedicated technician queue bottleneck.",
        impact: "High" as const,
        actionType: "DISABLE_SETTER_CONSTRAINT" as const,
      },
      {
        title: "Re-assign Dual-Role Technicians",
        description:
          "Temporarily allocate cross-trained operators to absorb high-priority setup transitions.",
        impact: "Medium" as const,
        actionType: "REBALANCE_GROUPS" as const,
      },
    ];
  } else if (contextScenario?.type === "machine_stopped") {
    summary = `Scenario overview: Unplanned breakdown on Workstation ${contextScenario.machineId || "603011"} (${contextScenario.downtimeHours || 16}h downtime) caused ${contextScenario.shiftedOrdersCount || 0} work order run shifts. Machine group rebalancing recommended.`;
    bottlenecks = [
      `Workstation ${contextScenario.machineId || "603011"} halted for ${contextScenario.downtimeHours || 16} hours due to unplanned breakdown.`,
      `${contextScenario.shiftedOrdersCount || 0} work orders shifted to downstream timeline slots due to machine bottleneck.`,
    ];
    recommendations = [
      {
        title: `Workstation Divert: ${contextScenario.machineId || "Machine 1"} → Alternate Machine`,
        description: `Re-route active process operations from broken ${contextScenario.machineId || "Workstation"} to alternate workstation in the same Machine Group line to recover On-Time Delivery.`,
        impact: "High" as const,
        actionType: "REBALANCE_GROUPS" as const,
      },
      {
        title: "Authorize Weekend Overtime Operating Hours",
        description:
          "Extend operating shifts over the weekend to absorb the downtime queue without delaying customer orders.",
        impact: "Medium" as const,
        actionType: "DISABLE_SETTER_CONSTRAINT" as const,
      },
    ];
  } else if (contextScenario?.type === "machine_group_delay") {
    summary = `Scenario overview: Machine Group ${contextScenario.machineGroupId || "M1"} line delay (${contextScenario.groupDelayHours || 24}h) impacted ${contextScenario.shiftedOrdersCount || 0} order runs.`;
    bottlenecks = [
      `Entire Machine Group ${contextScenario.machineGroupId || "M1"} experiencing ${contextScenario.groupDelayHours || 24}h line halt.`,
      `Capacity constraints tight across adjacent line groups.`,
    ];
    recommendations = [
      {
        title: `Group Line Capacity Rebalancing`,
        description: `Distribute process steps across adjacent lines in Group ${contextScenario.machineGroupId || "M1"}.`,
        impact: "High" as const,
        actionType: "REBALANCE_GROUPS" as const,
      },
      {
        title: "Setup Matrix Tooling Batching",
        description:
          "Group order runs by matching tooling specs to minimize setup changeover time.",
        impact: "Medium" as const,
        actionType: "DISABLE_SETTER_CONSTRAINT" as const,
      },
    ];
  } else if (contextScenario?.type === "shift_change") {
    summary = `Scenario overview: Shift operating schedule adjustment active. ${contextScenario.shiftedOrdersCount || 0} order runs shifted due to operating hour window changes.`;
    bottlenecks = [
      `Operating window restricted during unstaffed shift hours.`,
      `SOP deadline risks accumulated for late-target orders.`,
    ];
    recommendations = [
      {
        title: "Authorize Shift 1 Overtime Extension",
        description: "Extend Shift 1 operating hours by 2 hours to absorb unstaffed shift queue.",
        impact: "High" as const,
        actionType: "DISABLE_SETTER_CONSTRAINT" as const,
      },
      {
        title: "Prioritize Critical SOP Target Orders",
        description:
          "Re-sequence order dispatch to complete high-margin SOP orders within Shift 1 window.",
        impact: "Medium" as const,
        actionType: "REBALANCE_GROUPS" as const,
      },
    ];
  } else if (contextScenario?.type === "rush_order") {
    summary = `Scenario overview: Emergency Rush Order #${contextScenario.rushOrderId || "Priority"} inserted into dispatch. ${contextScenario.shiftedOrdersCount || 0} standard orders pre-empted.`;
    bottlenecks = [
      `Standard work orders pre-empted and shifted downstream for Rush Order #${contextScenario.rushOrderId || "Priority"}.`,
      `Setup changeover required for rush material specs.`,
    ];
    recommendations = [
      {
        title: "Fast-Track Rush Order Line Preemption",
        description:
          "Pre-empt low-priority jobs on the fastest workstation to clear rush order bottleneck.",
        impact: "High" as const,
        actionType: "PREPONE_ORDERS" as const,
      },
      {
        title: "Batch Tooling with Active Material Setup",
        description:
          "Pair rush order tooling with matching material orders to eliminate setup penalty.",
        impact: "Medium" as const,
        actionType: "DISABLE_SETTER_CONSTRAINT" as const,
      },
    ];
  }

  return {
    summary,
    bottlenecks,
    recommendations,
    utilizationScore,
    otdScore,
    aiModel: "Rule-based",
    provider: "Rule-based summary (AI unavailable)",
  };
}
