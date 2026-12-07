# CapaSolve — Industrial Production Scheduling and Capacity Planning SaaS

[![CI](https://github.com/rajeetcodeN/CapaSolve/actions/workflows/ci.yml/badge.svg)](https://github.com/rajeetcodeN/CapaSolve/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-blue.svg?style=flat-square&logo=typescript)
![React](https://img.shields.io/badge/React-19-61dafb.svg?style=flat-square&logo=react)
![TanStack Start](https://img.shields.io/badge/TanStack_Start-1.168-ff4154.svg?style=flat-square)
![Neon](https://img.shields.io/badge/Neon-Postgres_%26_Auth-00E599.svg?style=flat-square&logo=postgresql)

CapaSolve is a finite-capacity scheduling and shop-floor execution SaaS for discrete manufacturers,
machine shops and CNC centres. It ingests ERP work orders, cleans messy production data, simulates
bottleneck scenarios, optimises machine schedules and dispatches shop-floor operations.

> **Status:** `0.1.0-beta`. Production-readiness work is tracked in
> [`docs/PRODUCTION_READINESS_NOV_2026.md`](docs/PRODUCTION_READINESS_NOV_2026.md).

---

## Documentation map

| Document | What it covers |
|---|---|
| [`capasolve/README.md`](capasolve/README.md) | Developer guide: setup, scripts, project layout, conventions |
| [`docs/code_architecture.md`](docs/code_architecture.md) | Scheduler engine, store, Gantt and capacity internals |
| [`docs/DATABASE.md`](docs/DATABASE.md) | Schema, tenancy model, migrations |
| [`docs/openapi.yaml`](docs/openapi.yaml) | REST API (`/api/v1`) specification |
| [`docs/OPERATIONS_RUNBOOK.md`](docs/OPERATIONS_RUNBOOK.md) | Environment variables, deploy, rollback, backups, monitoring, incidents |
| [`docs/TESTING.md`](docs/TESTING.md) | Unit, integration and end-to-end testing |
| [`docs/DATA_PROTECTION.md`](docs/DATA_PROTECTION.md) | Personal data, retention, deletion, sub-processors (GDPR) |
| [`SECURITY.md`](SECURITY.md) | Security model and vulnerability reporting |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) · [`CHANGELOG.md`](CHANGELOG.md) | How to contribute · release history |

---

## Key capabilities

1. **Finite-capacity scheduling engine.** Full, pre-scheduling and workstation modes. Setters and operators are modelled as separate resources, with SOP deadline handling, strict operation sequencing (10 → 20 → 30) and parallel lines.
2. **AI assistant and what-if simulations.** Bottleneck diagnostics with Mistral AI (server-side, quota-limited per org), falling back to an offline heuristic analyser. Scenarios: breakdowns, staffing shortages, rush orders, overtime.
3. **Interactive Gantt.** Drag-and-drop dispatching with collision detection; year, week, day and hour zoom; capacity heatmaps.
4. **ERP data-cleaning hub.** CSV and Excel import with automatic column mapping (SAP, ProAlpha, JobBOSS, Infor, custom; English and German headers) and validation.
5. **Setup changeover matrix.** Sequence-dependent changeover rules by material and tooling.
6. **Shop-floor execution and OEE.** Completed and scrap quantities, actual setup and run times.
7. **Teams and API.** Roles (Admin / Developer / Guest), email invitations, and scoped REST API keys for ERP integration.

---

## Architecture

```mermaid
graph TD
    User(["Planner / Operator"]) -->|HTTPS| Web["TanStack Start SSR app (React 19)"]
    Web -->|Web Worker| LocalSolver["Client-side solver"]
    Web -->|"Server functions (session token verified)"| Server["Nitro server (Vercel)"]
    Web -->|"/api/auth proxy (first-party cookies)"| NeonAuth["Neon Auth"]
    ERP["External ERP / MES"] -->|"/api/v1 + X-API-Key"| Server
    Server -->|"parameterised SQL"| DB[("Neon Postgres")]
    Server -->|S3| Storage["Neon object storage (backups)"]
    Server -->|HTTPS| Mistral["Mistral AI"]
```

**Trust boundary:** the browser never talks to the database. Every server function and REST call
resolves the caller's organization from a verified Neon Auth session or a hashed API key, and
scopes all queries to that organization. See [`SECURITY.md`](SECURITY.md).

| Layer | Technologies |
|---|---|
| Frontend | React 19, TanStack Start / Router / Query, Tailwind CSS 4, Radix UI, Zustand |
| Server | Nitro (Vercel preset), TanStack server functions, zod validation |
| Data | Neon Postgres (serverless driver), Neon Auth (Better Auth), Neon object storage |
| AI | Mistral AI (server-side only) |
| Quality | Vitest, Playwright, ESLint and Prettier, GitHub Actions, Dependabot |

---

## Quick start

```bash
git clone <repo-url> && cd CapaSolve/capasolve
npm ci
cp .env.example .env          # fill in server-side values; see docs/OPERATIONS_RUNBOOK.md §1
npm run db:migrate            # baseline schema + versioned migrations
npm run dev                   # http://localhost:5173
```

> ⚠️ Never put database, storage or AI credentials in `VITE_*` variables. Anything prefixed
> `VITE_` is compiled into the public JavaScript bundle. CI fails the build if a connection string
> appears in the client bundle.

Full setup, scripts and conventions: [`capasolve/README.md`](capasolve/README.md).

---

## REST API (summary)

Authenticate with `X-API-Key: cap_live_…` (create keys in **Settings → API Keys**). Rate limit:
100 requests/minute/key.

| Method | Path | Scope |
|---|---|---|
| `POST` | `/api/v1/schedule/solve` | solve |
| `GET` / `POST` | `/api/v1/orders` | read / write |
| `DELETE` | `/api/v1/orders/:id` | write |
| `GET` / `POST` | `/api/v1/machines` | read / write |
| `GET` | `/api/v1/capacity` | read |
| `POST` | `/api/v1/capacity/overrides` | write |

Full specification: [`docs/openapi.yaml`](docs/openapi.yaml). It is also shown in-app at `/api-reference`.

---

## Deployment

Vercel, with **Root Directory** set to `capasolve`. Always run `npm run db:migrate` against the
target database **before** deploying code that depends on new schema. Step-by-step instructions
and rollback: [`docs/OPERATIONS_RUNBOOK.md`](docs/OPERATIONS_RUNBOOK.md).

---

## License

Proprietary. All rights reserved. © Digital Biz Tech.
