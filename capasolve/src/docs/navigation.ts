import type { DocGroup } from "./types";

export const DOC_GROUPS: DocGroup[] = [
  {
    id: "getting-started",
    title: "Getting Started",
    pages: [
      { slug: "overview", title: "Platform Overview" },
      { slug: "quick-start", title: "5-Minute Quick Start" },
    ],
  },
  {
    id: "core-scheduling",
    title: "Core Scheduling Engine",
    pages: [
      { slug: "system-architecture", title: "System Architecture & Data Flow" },
      { slug: "order-lifecycle", title: "Work Order & Operation Lifecycle" },
      { slug: "finite-capacity-solver", title: "Finite-Capacity APS Solver" },
      { slug: "shifts-and-labor-pools", title: "Shift Calendars, Setters & Operators" },
    ],
  },
  {
    id: "factory-ingestion",
    title: "Factory Setup & Ingestion",
    pages: [
      { slug: "workspaces-and-auth", title: "Workspaces, Sign-In & Onboarding" },
      { slug: "csv-data-cleaning", title: "ERP CSV Ingestion & Cleaning Hub" },
      { slug: "workcenters-and-downtime", title: "Machines, Groups & Maintenance" },
      { slug: "changeover-matrix", title: "SMED Changeover & Setup Matrix" },
    ],
  },
  {
    id: "planning-shop-floor",
    title: "Planning & Shop Floor",
    pages: [
      { slug: "gantt-and-andon", title: "Interactive Gantt & Andon Mode" },
      { slug: "capacity-and-oee", title: "Capacity, Monthly, Pivot & OEE" },
      { slug: "scenario-sandbox", title: "What-If Sandbox & AI Diagnostics" },
      { slug: "shop-floor-kiosk", title: "Shop-Floor Execution & Kiosk" },
    ],
  },
  {
    id: "operations-integration",
    title: "Operations & Integration",
    pages: [
      { slug: "rbac-and-teams", title: "Team Roles, Permissions & Invites" },
      { slug: "cloud-sync-and-backups", title: "Cloud Sync, Concurrency & Backups" },
      { slug: "rest-api-and-webhooks", title: "REST API v1 & Webhooks" },
    ],
  },
  {
    id: "engineering-reference",
    title: "Engineering Reference",
    pages: [
      { slug: "data-models", title: "Domain Data Models & DB Schema" },
      { slug: "diagnostics-and-errors", title: "Solver Warnings & Error Codes" },
      { slug: "constraints-limits-glossary", title: "Hard Limits, Formulas & Glossary" },
    ],
  },
];

export const ORDERED_SLUGS: string[] = DOC_GROUPS.flatMap((g) => g.pages.map((p) => p.slug));

export function getPrevNextSlugs(slug: string): {
  prev: { slug: string; title: string; groupTitle: string } | null;
  next: { slug: string; title: string; groupTitle: string } | null;
} {
  const flat: Array<{ slug: string; title: string; groupTitle: string }> = DOC_GROUPS.flatMap((g) =>
    g.pages.map((p) => ({ slug: p.slug, title: p.title, groupTitle: g.title })),
  );
  const idx = flat.findIndex((item) => item.slug === slug);
  if (idx === -1) return { prev: null, next: null };
  return {
    prev: idx > 0 ? flat[idx - 1] : null,
    next: idx < flat.length - 1 ? flat[idx + 1] : null,
  };
}

/** Maps legacy single-page hash anchors to the corresponding dedicated doc slug. */
export const LEGACY_HASH_TO_SLUG: Record<string, string> = {
  orders: "csv-data-cleaning",
  solver: "finite-capacity-solver",
  gantt: "gantt-and-andon",
  status: "shop-floor-kiosk",
  sandbox: "scenario-sandbox",
  capacity: "capacity-and-oee",
  machines: "workcenters-and-downtime",
};
