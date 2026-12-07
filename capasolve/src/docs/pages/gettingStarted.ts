import type { DocPage } from "../types";

export const gettingStartedPages: DocPage[] = [
  {
    slug: "overview",
    title: "Platform Overview",
    groupId: "getting-started",
    groupTitle: "Getting Started",
    summary:
      "What CapaSolve does, how its finite-capacity APS engine replaces manual Excel scheduling, and how the 20-page documentation is organized.",
    readTimeMin: 4,
    updatedAt: "Dec 2026",
    keywords: [
      "capasolve",
      "overview",
      "aps",
      "mes",
      "finite capacity scheduling",
      "manufacturing",
      "erp",
      "sap",
    ],
    sections: [
      {
        id: "in-30-seconds",
        title: "In 30 seconds",
        blocks: [
          {
            type: "callout",
            variant: "summary",
            title: "In 30 seconds",
            items: [
              "**CapaSolve** is a full-stack Finite Capacity Scheduling (APS) and Shop-Floor Execution (MES) platform for discrete manufacturers, CNC shops, assembly lines, and high-mix job shops.",
              "Import ERP exports (SAP, ProAlpha, JobBOSS, custom CSV/TSV), automatically clean anomalies, and compute collision-free schedules across machines, shifts, and human labor pools.",
              "Every schedule enforces **two distinct labor constraints** (Setup Technicians vs. Machine Operators), **sequence-dependent SMED changeover rules**, and **multi-step operation precedence** (`10 -> 20 -> 30`).",
            ],
          },
        ],
      },
      {
        id: "why-finite-capacity",
        title: "Why finite capacity scheduling matters",
        blocks: [
          {
            type: "paragraph",
            text: "Traditional ERP MRP runs assume **infinite capacity**: they schedule every work order on its earliest requested date regardless of whether a 5-axis CNC mill is already booked or whether enough setup technicians are on shift. Planners then spend hours manually sliding blocks in spreadsheets.",
          },
          {
            type: "paragraph",
            text: "CapaSolve models your actual physical factory floor as discrete 1-hour timeline slots (`ScheduleSlot`) split into **Setup (`R`)** and **Machining (`M`)** phases. Before the week begins, you see exact overload warnings, bottleneck workcenters, and late SOP risks—and resolve them interactively on the Gantt chart or inside isolated What-If Sandbox branches.",
          },
        ],
      },
      {
        id: "platform-capabilities",
        title: "Core modules at a glance",
        blocks: [
          {
            type: "cards",
            columns: 2,
            items: [
              {
                title: "Finite-Capacity APS Solver",
                badge: "Engine",
                description:
                  "Two-pass deterministic scheduler supporting Full Optimization, Workstation, and Pre-Scheduling modes with Web Worker offloading.",
                slug: "finite-capacity-solver",
              },
              {
                title: "ERP CSV & Data Cleaning Hub",
                badge: "Ingestion",
                description:
                  "Auto-detects comma/semicolon/tab delimiters, maps English & German ERP headers, scores data health, and repairs anomalies.",
                slug: "csv-data-cleaning",
              },
              {
                title: "Interactive Gantt & Andon Wall",
                badge: "Planning",
                description:
                  "Drag-and-drop manual pinning across machines, real-time collision indicators, Hour/Week/Year views, and 60s auto-refresh TV mode.",
                slug: "gantt-and-andon",
              },
              {
                title: "Shop-Floor Kiosk & MES",
                badge: "Execution",
                description:
                  "Touch-friendly operator station with fullscreen lock, material stock readiness checks, hold reasons, scrap audit log, and printable travelers.",
                slug: "shop-floor-kiosk",
              },
              {
                title: "What-If Scenario Sandbox",
                badge: "Simulation",
                description:
                  "Branch your live plan to test machine breakdowns, staffing cuts, shift cancellations, or rush orders with Mistral AI diagnostics.",
                slug: "scenario-sandbox",
              },
              {
                title: "Domain Data Models & REST API",
                badge: "Integration",
                description:
                  "Connect SAP or custom MES via scoped `cap_live_` API keys, optimistic-concurrency cloud sync, and HMAC-SHA256 webhooks.",
                slug: "data-models",
              },
            ],
          },
        ],
      },
      {
        id: "how-docs-are-organized",
        title: "How this documentation is organized",
        blocks: [
          {
            type: "table",
            headers: ["Section", "Pages", "Best for"],
            rows: [
              [
                "**Getting Started**",
                "Platform Overview, 5-Minute Quick Start",
                "First-time planners loading their first schedule",
              ],
              [
                "**Core Scheduling Engine**",
                "Architecture, Order Lifecycle, APS Solver, Shifts & Labor",
                "Understanding exact scheduling rules and math",
              ],
              [
                "**Factory Setup & Ingestion**",
                "Auth, CSV Cleaning, Workcenters, SMED Matrix",
                "Preparing plant master data and ERP exports",
              ],
              [
                "**Planning & Shop Floor**",
                "Gantt & Andon, Capacity & OEE, Sandbox, Kiosk",
                "Daily dispatching, capacity leveling, and floor execution",
              ],
              [
                "**Operations & Integration**",
                "RBAC & Teams, Cloud Sync, REST API & Webhooks",
                "Admins, DevOps, and ERP/MES integrators",
              ],
              [
                "**Engineering Reference**",
                "Data Models & DB Schema, Diagnostics & Errors, Limits & Glossary",
                "Field-level lookups, error debugging, and hard bounds",
              ],
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "quick-start",
    title: "5-Minute Quick Start",
    groupId: "getting-started",
    groupTitle: "Getting Started",
    summary:
      "Go from an empty workspace to an optimized, collision-free production schedule and live shop-floor dispatch list in five minutes.",
    readTimeMin: 5,
    updatedAt: "Dec 2026",
    keywords: [
      "quick start",
      "sample dataset",
      "upload csv",
      "first schedule",
      "gantt",
      "tutorial",
    ],
    sections: [
      {
        id: "in-30-seconds",
        title: "In 30 seconds",
        blocks: [
          {
            type: "callout",
            variant: "summary",
            title: "In 30 seconds",
            items: [
              "Sign in (or create a free beta workspace) at `/signup` — your first organization and default capacity profile are provisioned automatically.",
              "Load one of the built-in industry sample datasets on `/dashboard` (such as **CNC Milling & Machining**) or upload your own CSV.",
              "Inspect the generated schedule on `/gantt`, check staffing loads on `/capacity`, and click **Save to Cloud** to persist your plan to Neon Postgres.",
            ],
          },
        ],
      },
      {
        id: "step-by-step-walkthrough",
        title: "Step-by-step walkthrough",
        blocks: [
          {
            type: "flow",
            title: "From Zero to Dispatched Plan",
            steps: [
              {
                label: "1. Create or join a workspace",
                detail:
                  "Register with email/password or Google OAuth on `/signup`. Every new workspace automatically gets two seed machine groups (`M1`, `M2`) and four workstations (`603010`–`605001`).",
              },
              {
                label: "2. Load production orders",
                detail:
                  "On `/dashboard`, click any card under **Pre-Filled Industry Sample Datasets** (or click **Select CSV File** to upload your ERP export). If your spreadsheet needs cleanup, route it through **CSV Data Upload & Cleaning Hub** on `/orders`.",
              },
              {
                label: "3. Run the finite-capacity solver",
                detail:
                  "As soon as data loads, `runScheduler()` executes automatically—using the server function `runOptimizeScheduleServer` when signed in, a Web Worker for >40 orders, or the synchronous client solver as fallback.",
              },
              {
                label: "4. Review Gantt & resolve bottlenecks",
                detail:
                  "Open `/gantt` to inspect amber **Setup (`R`)** and blue **Machining (`M`)** blocks. Drag any block to pin it manually (`isManual: true`), or open `/capacity` to raise daily Setter / Operator percentages.",
              },
              {
                label: "5. Save & release to the shop floor",
                detail:
                  "Click **Save to Cloud** in the top bar (or press `⌘K` -> Save), then open `/status` or `/kiosk` so operators can log completed pieces, holds, and scrap.",
              },
            ],
          },
        ],
      },
      {
        id: "included-sample-datasets",
        title: "Built-in industry sample datasets",
        blocks: [
          {
            type: "paragraph",
            text: "CapaSolve ships with ready-to-load sample datasets in `src/lib/sampleCsvDatasets.ts` and `datasets/` so you can benchmark scheduling behavior immediately without crafting a CSV by hand:",
          },
          {
            type: "table",
            headers: ["Dataset ID", "Name", "Industry", "Format Highlights"],
            rows: [
              [
                "`cnc_milling`",
                "CNC Milling & Machining",
                "Precision Engineering",
                "German SAP ERP format (`FRÄSEN`, `BOHREN`, `DD-MM-YYYY`, `M1`/`M2` groups)",
              ],
              [
                "`automotive_assembly`",
                "Automotive Assembly Line",
                "Automotive & Powertrain",
                "Multi-step powertrain assembly and balancing operations",
              ],
              [
                "`electronics_smt`",
                "Electronics SMT Lines",
                "High-Tech Electronics",
                "SMT placement, reflow oven zones, and AOI inspection steps",
              ],
              [
                "`aerospace_fab`",
                "Aerospace Precision Fab",
                "Aerospace & Defense",
                "Long setup times, tight multi-operation precedence chains",
              ],
              [
                "`medical_cleanroom`",
                "Medical Device Cleanroom",
                "Medical & Life Sciences",
                "Batch sterilization and QA gating steps",
              ],
              [
                "`plastics_molding`",
                "Plastics Injection Molding",
                "Consumer & Industrial Plastics",
                "Multi-cavity mold changeovers ideal for testing SMED matrix rules",
              ],
            ],
          },
        ],
      },
      {
        id: "keyboard-shortcuts",
        title: "Productivity shortcuts",
        blocks: [
          {
            type: "table",
            headers: ["Shortcut", "Action"],
            rows: [
              [
                "`⌘K` / `Ctrl+K`",
                "Open the workspace Command Palette to jump between views or run the solver",
              ],
              ["`⌘D`", "Jump to Dashboard (from Command Palette)"],
              ["`⌘G`", "Jump to Workstation Gantt Chart (from Command Palette)"],
              ["`Esc`", "Exit fullscreen Andon Wall Display mode on `/gantt`"],
            ],
          },
          {
            type: "callout",
            variant: "tip",
            title: "Where to next",
            text: "Read [System Architecture & Data Flow](/documentation/system-architecture) to see how state, Web Workers, and Neon Postgres fit together, or jump straight to [Domain Data Models & DB Schema](/documentation/data-models).",
          },
        ],
      },
    ],
  },
];
