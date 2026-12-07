# CapaSolve: competitor analysis and go-to-market plan

Prepared 5 December 2026. Status of CapaSolve: free closed beta, see `PRODUCTION_READINESS_NOV_2026.md`.

## How to read this document

- Competitor facts come from public web pages found on 4–5 December 2026. Every claim has a source link.
- Many comparison pages are written by vendors who sell a competing product (User Solutions, Velocity, MRPeasy). They are marked **(vendor source)**. Treat their rankings and claims about rivals as biased.
- Prices change and are often quote-only. Treat every price here as a starting point and confirm it with the vendor before using it in a pitch or a pricing decision.
- Nothing in this document is a measured result for CapaSolve. Claims about CapaSolve describe what the code does today, not customer outcomes.

---

## 1. The market in one picture

Production scheduling software for small and mid-size manufacturers falls into three groups:

| Group | Typical price signal | What you get | Typical buyer |
|---|---|---|---|
| **A. Low-cost cloud ERP/MRP with scheduling** | Per user per month, published | Inventory, BOM, orders, costing, plus basic capacity loading | Small makers replacing spreadsheets, often light manufacturing or e-commerce |
| **B. Specialist finite-capacity schedulers** | One-time licence or quote, tens of thousands | Real constraint-based scheduling on top of an ERP | Job shops and contract manufacturers, roughly 5–100 machines |
| **C. Enterprise APS suites** | Quote only, project-based | Very deep optimisation, multi-plant, full ERP integration | Mid-size and large plants with IT teams |

**The gap CapaSolve can occupy:** real finite-capacity scheduling for job shops (group B quality), self-service and live in a day, sitting on top of the existing ERP, with a published monthly price (closer to group A).

---

## 2. Competitor profiles

### 2.1 MRPeasy (group A)
- **What it is:** cloud MRP/ERP for small manufacturers.
- **Scheduling:** forward and backward scheduling that considers the finite capacity of workstations, workstation groups, and drag-and-drop on calendars and Gantt charts. The vendor says material and capacity conflicts are checked automatically. One third-party review describes the finite scheduling as basic workstation loading rather than a full constraint engine.
- **Other scope:** MPS, rough-cut capacity planning, inventory, purchasing, costing.
- **Pricing:** third-party listings give $49, $69, $99 and $149 per user per month for four tiers. The vendor's own current page should be checked, and which tier includes finite scheduling is unclear.
- **Strengths:** low price, broad ERP scope, large user base, free trial.
- **Weaknesses vs CapaSolve's angle:** it is an ERP to adopt, not a scheduler on top of SAP. Scheduling depth for setups and labour constraints is not clearly documented.
- **Sources:**
  - [MRPeasy production scheduling](https://mrpeasy.com/production-scheduling-software)
  - [MRPeasy pricing](https://mrpeasy.com/pricing/)
  - [Capterra MRPeasy pricing](https://capterra.com/p/134177/MRPEasy/pricing/)
  - [User Solutions comparison (vendor source)](https://usersolutions.com/blog/best-production-scheduling-software)

### 2.2 Katana (group A)
- **What it is:** cloud inventory and manufacturing software, strong with e-commerce makers.
- **Scheduling:** schedules manufacturing orders by priority, reserves materials, and updates deadlines when priorities change. Capacity modelling is not documented in detail. One comparison calls it a priority list with weekly capacity, not true finite scheduling (vendor source).
- **Other scope:** shop floor app, BOM costing, integrations with Shopify, WooCommerce, QuickBooks and Xero.
- **Pricing:** sources disagree. Listings say from $179 or $299 per month, with two plans.
- **Strengths:** easy to use, e-commerce integrations, inventory focus.
- **Weaknesses vs CapaSolve's angle:** not built for machine-constrained job shops or SAP users.
- **Sources:**
  - [Katana production scheduling](https://katanamrp.com/production-scheduling-software/)
  - [Katana manufacturing features](https://katanamrp.com/features/manufacturing/)
  - [Software Advice Katana](https://www.softwareadvice.com/inventory-management/katana-mrp-profile/)
  - [SelectHub Katana](https://www.selecthub.com/p/manufacturing-software/katana-mrp/)
  - [Capterra Katana pricing](https://www.capterra.com/p/172888/Katana-MRP/pricing/)

### 2.3 JobBOSS² by ECi (group A/B, job-shop ERP)
- **What it is:** ERP for job shops and make-to-order manufacturers (quoting, job costing, inventory, scheduling, job tracking).
- **Scheduling:** two views, a drag-and-drop Planning Board and a Whiteboard Scheduler for changing due dates and job order. The results did not describe a finite-capacity or optimisation algorithm. One review describes its scheduling as infinite capacity with overload flags (vendor source).
- **Deployment:** on-premise or cloud.
- **Pricing:** not published. One estimate is about $200 per user per month (vendor source).
- **Strengths:** built for job shops, full quoting-to-shipping scope, established brand.
- **Weaknesses vs CapaSolve's angle:** an ERP replacement decision; scheduling depth unclear.
- **Sources:**
  - [ECi JobBOSS² scheduling](https://www.ecisolutions.com/products/jobboss2/features/scheduling/)
  - [G2 JobBOSS² reviews](https://www.g2.com/products/jobboss2/reviews)
  - [Capterra JobBOSS²](https://capterra.com/p/219273/JobBOSS/reviews/)
  - [Velocity job shop review (vendor source)](https://www.velocityschedulingsystem.com/blog/job-shop-scheduling-software/)

### 2.4 Just Plan It by NETRONIC (group B)
- **What it is:** cloud finite scheduling for job shops and high-mix, low-volume make-to-order shops. NETRONIC is a German company.
- **Scheduling:** Gantt with automatic and manual scheduling, what-if scenarios, bottleneck view, constraint scheduling, job-centric and resource views. Live shop-floor data can feed the schedule.
- **Integrations:** API; listings mention Excel and SAP S/4HANA Cloud.
- **Pricing:** not found; check the vendor.
- **Reviews:** about 4.6/5 on Capterra and 4.7 on Software Advice. Users praise drag-and-drop and support. One reviewer finds the view crowded with many jobs, and one says shop-floor completion feedback was missing.
- **Strengths:** closest direct competitor in concept (cloud, job-shop finite scheduling, what-if).
- **Weaknesses vs CapaSolve's angle:** pricing not public; no information found on setup-technician or labour constraints.
- **Sources:**
  - [Capterra Just Plan It reviews](https://www.capterra.com/p/153137/just-plan-it/reviews)
  - [Software Advice Just Plan It](https://www.softwareadvice.com/manufacturing/just-plan-it-profile/)
  - [SourceForge Just Plan It](https://sourceforge.net/software/product/just-plan-it/)
  - [GetApp Just Plan It](https://www.getapp.co.uk/software/123487/just-plan-it)

### 2.5 User Solutions: RMX, RMDB, EDGEBIC (group B)
- **What it is:** long-running scheduling vendor (since 1991). Resource Manager for Excel (RMX) is an entry-level Excel-based scheduler. RMDB is a database version modelling machines, labour, materials and tooling. EDGEBIC is the current brand.
- **Scheduling:** finite capacity, forward and reverse, machine and labour constraints, basic MRP.
- **Pricing:** sources conflict. A vendor page shows RMDB Full plus EDGEBIC at $9,500. Another vendor page advertises job-shop scheduling from $25,000 one-time.
- **Reviews:** an aggregator says users praise scheduling accuracy for job shops, but organisations wanting always-on cloud or a modern UI may find it dated.
- **Strengths:** deep, proven job-shop scheduling; machine and labour constraints.
- **Weaknesses vs CapaSolve's angle:** desktop-oriented, older UX, one-time licence.
- **Sources:**
  - [User Solutions job shop scheduling (vendor source)](https://usersolutions.com/scheduling-software-for-job-shops)
  - [EDGEBIC product site](https://edgebic-web-description.vercel.app)
  - [Resource Manager for Excel](https://edgebic-web-description.vercel.app/resource-manager-for-excel-2)
  - [rfp.wiki User Solutions review](https://www.rfp.wiki/specialty-industries/manufacturing/advanced-planning-scheduling-software/user-solutions)

### 2.6 DUALIS GANTTPLAN (group B, Germany)
- **What it is:** German detailed-scheduling (Feinplanung) system for discrete manufacturers in metal, wood, plastics and medical technology.
- **Positioning:** explicitly not an ERP replacement; it sits on top of SAP, Microsoft Dynamics and industry ERPs. Target: mid-size metalworkers and machine builders with about 5–50 machines.
- **Editions:** Starter (scheduling, control board, drag-and-drop, ERP link) and Expert (adds MRP and optimisation).
- **Pricing:** on request. One third-party German site puts a typical first rollout at €30,000–120,000 including implementation, master data and training (not confirmed by the vendor).
- **Strengths:** same "on top of SAP" story CapaSolve wants, strong in German-speaking Europe.
- **Weaknesses vs CapaSolve's angle:** project-based rollout and price, not self-service.
- **Sources:**
  - [KI-Syndikat: DUALIS GANTTPLAN](https://www.ki-syndikat.de/tools/dualis-ganttplan/)
  - [Capterra Germany GANTTPLAN alternatives](https://www.capterra.com.de/alternatives/206824/ganttplan-aps)
  - [SoftGuide list of Feinplanung software](https://www.softguide.de/funktion/feinplanung)

### 2.7 PlanetTogether (group C)
- **What it is:** advanced planning and scheduling (APS) suite.
- **Integration:** pre-integrated with SAP ERP, SAP Business One and SAP ByDesign; master and transaction data flow in, schedule updates flow back.
- **Implementation:** vendor advertises live in 30–45 days with fixed scope.
- **Pricing:** quote only; subscription or perpetual; a small-business pricing programme is mentioned without terms. A comparison notes total cost is driven by integration, plant modelling and training more than licence.
- **Strengths:** deep SAP integration, mature product.
- **Weaknesses vs CapaSolve's angle:** sales-led, quote-only, implementation project.
- **Sources:**
  - [PlanetTogether pricing](https://planettogether.com/pricing)
  - [PlanetTogether SAP integration](https://planettogether.com/aps-integrations-sap-all-in-one)
  - [How to buy PlanetTogether](https://planettogether.com/how-to-buy-planettogether-aps-software)
  - [PlanetTogether for small manufacturers](https://www.planettogether.com/aps/manufacturing-software-and-small-manufacturers)
  - [G2 PlanetTogether pricing](https://www.g2.com/products/planettogether/pricing)
  - [rfp.wiki PlanetTogether vs SAP ePPDS](https://www.rfp.wiki/specialty-industries/manufacturing/advanced-planning-scheduling-software/planettogether/sap-eppds)

### 2.8 Asprova (group C)
- **What it is:** Japanese finite-capacity production scheduler for complex, multi-product, multi-process factories.
- **Features:** fast re-planning, Gantt and load graphs, dispatch tables for the shop floor, scheduling of orders and purchasing as well as production, ERP and flat-file integration.
- **Pricing:** on request; no free trial.
- **Positioning:** guides place it in high-complexity scheduling, not small shops. One review calls it very deep but parameter-heavy (vendor source).
- **Sources:**
  - [Software Advice Asprova](https://www.softwareadvice.com/manufacturing/asprova-profile/)
  - [G2 Asprova reviews](https://www.g2.com/products/Asprova/reviews)
  - [Panasonic Asprova page](https://connect.panasonic.com/en/products-services_fa/solutions/mom/asprova)
  - [Guideflow APS overview](https://www.guideflow.com/blog/advanced-planning-and-scheduling-software)

### 2.9 Others to watch
- **JobPack (Herplan):** job-shop finite scheduling, mid-range perpetual licence (vendor source: [User Solutions job shop list](https://usersolutions.com/blog/best-job-shop-scheduling-software)).
- **Global Shop, Epicor Kinetic:** ERPs with scheduling, quote-only. Epicor is described as a six-figure, year-long project (vendor source: [User Solutions comparison](https://usersolutions.com/blog/best-production-scheduling-software)).
- **Siemens Opcenter APS (formerly Preactor), DELMIA Ortems:** enterprise APS. Not researched in this round.
- **SAP's own options (PP/DS, ePPDS, planning board):** what many SAP customers already own. Comparison: [rfp.wiki PlanetTogether vs SAP ePPDS](https://www.rfp.wiki/specialty-industries/manufacturing/advanced-planning-scheduling-software/planettogether/sap-eppds).
- **Lists for finding more:**
  - [ProjectManager list](https://www.projectmanager.com/blog/best-production-scheduling-software)
  - [ToolNavigate small business guide](https://toolnavigate.com/production-scheduling-software-2026/)
  - [PickMySoft APS list](https://pickmysoft.com/blog/best-advanced-planning-and-scheduling-software)
  - [User Solutions HMLV buyer's guide (vendor source)](https://usersolutions.com/blog/high-mix-low-volume-job-shop-scheduling)

---

## 3. Feature comparison

Legend: ✅ documented, ⚠️ partial or unclear, ❌ not offered, ? not found in sources.

| Capability | CapaSolve (today) | MRPeasy | Katana | JobBOSS² | Just Plan It | User Solutions | GANTTPLAN | PlanetTogether |
|---|---|---|---|---|---|---|---|---|
| Finite-capacity scheduling | ✅ | ⚠️ basic per review | ⚠️ priority-based | ⚠️ unclear | ✅ | ✅ | ✅ | ✅ |
| Labour constraints (setup technicians, operators) | ✅ separate setter and operator capacity | ? | ? | ? | ? | ✅ machine + labour | ? | ✅ (APS class) |
| Material-dependent setup times | ✅ setup matrix | ? | ? | ? | ? | ⚠️ tooling | ⚠️ optimisation in Expert | ✅ (APS class) |
| Drag-and-drop Gantt | ✅ | ✅ | ? | ✅ | ✅ | ? | ✅ | ✅ |
| What-if scenarios | ❌ hidden in beta | ? | ? | ? | ✅ | ? | ? | ✅ |
| Shift and holiday calendars in the solver | ❌ (day-level capacity and holidays only) | ✅ | ? | ? | ? | ? | ? | ✅ |
| Live shop-floor feedback | ⚠️ kiosk, local to device | ? | ✅ app | ✅ tracking | ✅ | ? | ✅ control board | ✅ |
| SAP integration | ⚠️ SAP export CSV import + REST API | ❌ (is the ERP) | ❌ | ❌ (is the ERP) | ⚠️ S/4HANA Cloud listed | ⚠️ Excel | ✅ | ✅ pre-built |
| Inventory, purchasing, MRP | ⚠️ material availability check only | ✅ | ✅ | ✅ | ? | ⚠️ basic MRP | ✅ Expert | ✅ |
| German UI | ✅ | ? | ? | ? | ✅ (German vendor) | ? | ✅ | ? |
| Self-service signup, live same day | ✅ | ✅ trial | ✅ | ❌ | ? | ❌ | ❌ | ❌ |
| Published price | ✅ free beta | ✅ | ✅ | ❌ | ❌ | ⚠️ conflicting | ❌ | ❌ |
| References and case studies | ❌ none yet | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Security certifications, SSO | ❌ | ? | ? | ? | ? | ? | ? | ? |

"?" means the sources found did not say. Before using any cell in sales material, confirm it in a demo or the vendor's documentation.

---

## 4. Honest assessment of CapaSolve

**Where it is genuinely strong today**
1. Realistic constraints for job shops: machines, separate setup-technician and operator capacity, routing order, material-dependent setup times.
2. Fast start from data plants already have: SAP COOIS export import with a data-cleaning step and column mapping, plus sample datasets.
3. On top of the ERP, not instead of it.
4. Explains delays: the monthly view derives why a step moved (waiting for the previous step, working hours, machine busy).
5. Bilingual (English and German), modern web UI, REST API, free during beta.

**Where it is behind**
1. Shift calendars are not modelled in the solver (only day-level capacity and holidays).
2. No scheduled or live ERP sync; data comes in by manual CSV upload or the API.
3. One plan per company, saved as one document. Several planners cannot edit at the same time (they get an overwrite prompt).
4. What-if scenarios are hidden until they use real data.
5. Shop-floor kiosk is not live across devices.
6. Scale limits: 2,000 orders and 100 machines per solve, 4 MB per save.
7. No customer references, no security certifications, legal pages awaiting lawyer review.

---

## 5. How we make CapaSolve better than the alternatives

Pick a few things and be clearly best at them, rather than matching every feature.

### 5.1 Positioning statement
For production planners in job shops and contract manufacturers that run SAP or another ERP but plan in Excel, CapaSolve turns the ERP order list into a realistic machine and staff plan in minutes and shows where capacity runs out before the week starts. Unlike ERP scheduling modules it plans with real setup and staffing limits, and unlike APS suites it needs no project and has a published price.

### 5.2 Differentiators to build or sharpen
| # | Differentiator | Why it matters | What to build | Priority |
|---|---|---|---|---|
| D1 | **Bottlenecks in 10 minutes from your SAP export** | Specialist and APS tools need a sales call or project before a plant sees value | A guided first-run flow: upload COOIS → auto-map → one-page bottleneck report (overloaded machines, late orders, setup losses) that can be downloaded and shared | P0 |
| D2 | **Plans that respect setup technicians and operators** | Labour is often the real bottleneck in job shops; low-cost tools document it poorly | Make the setter/operator view prominent; show "blocked by setup technician" in the plan and the delay reasons | P0 |
| D3 | **"Why is this order late?" on every order** | Planners trust plans they understand | Show the delay reason on order rows, the Gantt tooltip and the dashboard; optional AI summary built only from these facts | P1 |
| D4 | **On top of your ERP, both directions** | The GANTTPLAN / PlanetTogether promise without the project | Scheduled import (watched folder, email drop or API pull), and export of planned dates back as CSV for SAP upload | P1 |
| D5 | **Shift calendars** | Table stakes; every competitor has it | Shift patterns per machine group, holidays, overtime days, used by the solver | P0 |
| D6 | **Transparent price** | Most competitors are quote-only | Publish simple bands (per site, by machine count) after the beta | P1 |
| D7 | **Live shop floor** | Closes the plan-versus-reality loop | Kiosk progress saved to the server and visible to planners in real time | P2 |
| D8 | **What-if on real data** | Strong demo moment and real planning value | Bring back the sandbox using the real plan as baseline: rush order, machine down, overtime | P2 |

### 5.3 Trust items that unblock sales
| Item | Why | Priority |
|---|---|---|
| Lawyer review of privacy and terms, DPA template, sub-processor list | European buyers will ask | P0 |
| Effective database row-level security, enforced CSP, security one-pager | IT departments will ask | P1 |
| Uptime monitoring and a status page | Buyers ask "what if it is down?" | P1 |
| Single sign-on (Microsoft, Google) | Larger plants | P2 |
| ISO 27001 or SOC 2 | Only for larger deals; expensive | Later |

---

## 6. Go-to-market plan

### 6.1 Ideal first customer
- **Who:** job shops and contract manufacturers with high-mix, low-volume work.
- **Size:** about 5–100 machines, 20–500 employees.
- **Signals:**
  - A dedicated planner exists.
  - They plan in Excel next to an ERP, often SAP.
  - Frequent setups.
  - Late deliveries or overtime firefighting.
- **People:**
  - Production planner (user, feels the pain).
  - Production or operations manager (owner of the problem, approves).
  - Plant manager or managing director (budget).
  - IT (security and data check).
- **Pick one beachhead first.** Recommendation: SAP-using machining shops in one region, either German-speaking Europe (fits the SAP and German strengths) or the US Midwest (where Digital Biz Tech is based). Do not split the beta across both.

### 6.2 Messages by person
| Person | Pain | Message |
|---|---|---|
| Planner | Hours rebuilding Excel plans, setups collide, no one sees overloads coming | "Upload your order export and see this week's overloaded machines and late orders in 10 minutes." |
| Production manager | Late orders, overtime, constant firefighting | "See capacity problems days ahead, including setup-technician shortages, and know why each order is late." |
| Plant manager / MD | Delivery reliability, cost, no big IT project | "No ERP change, no implementation project, free during the beta." |
| IT | Data security, integration effort | "Runs on top of your ERP export; tenant isolation, EU data protection terms, admin export and deletion." |

### 6.3 The offer
1. **Free capacity check.** The plant sends one order export (it can be anonymised). We return a bottleneck report and walk through it in a 30-minute call. Low risk for them, and it shows value on their data.
2. **Design partner programme (5–10 plants):**
   - **They get:**
     - Free use during the beta.
     - Direct line to the team.
     - Influence over the roadmap.
     - A founding-customer price later.
   - **We get:**
     - A call every two weeks.
     - Honest feedback.
     - Agreed success measures.
     - Permission for a case study if it works.
   - **Agree success measures up front, from their own data:**
     - Planning hours per week.
     - On-time delivery.
     - Setup hours.
     - Overtime hours.

### 6.4 How to reach them
| Channel | How | Notes |
|---|---|---|
| **Warm network** | Existing Digital Biz Tech clients and contacts in manufacturing; ask each for one introduction | Fastest path to the first pilots |
| **LinkedIn, founder-led** | Search titles such as production planner, Fertigungsplaner, Arbeitsvorbereitung, production manager, operations manager, in the chosen region and industry. Send a short personal note with the capacity-check offer. Post short practical content weekly | Personal, small numbers, not mass messaging |
| **ERP and SAP consultants** | Partner with consultants and resellers who serve small and mid-size manufacturers. Offer a referral fee or reseller margin | They meet the exact problem daily |
| **Manufacturing support networks** | US: the NIST MEP network (e.g. Ohio MEP). Germany: Mittelstand-Digital centres, industry associations (e.g. VDMA). Offer a workshop such as "From ERP export to capacity plan" | Credibility and introductions |
| **Trade shows** | Visit rather than exhibit at first (e.g. FABTECH or IMTS in the US; EMO or AMB in Germany). Pre-book meetings with planners | Check current dates |
| **Content and search** | Short how-to articles and videos: "COOIS export to capacity plan", "Why Excel plans break when setups clash", "Setup technician as bottleneck". Target searches such as job shop scheduling, Feinplanung KMU | Slow but compounding |
| **Review sites** | List on Capterra, G2, Software Advice and GetApp once the first customers can leave reviews | Competitors are visible there |
| **Product-led** | A public sample workspace or a 3-minute demo video, and a "book a demo" link on the site | Replaces the removed "Try the demo" |

### 6.5 Sample outreach message
Subject: your capacity plan from one export

> Hi [name], I work on CapaSolve, a scheduling tool for job shops that runs on top of SAP. Planners send us one order export (COOIS works) and we show which machines and setup technicians are overloaded and which orders will be late, in a 30-minute call. It is free while we are in beta, and the data can be anonymised. Would that be useful for [company]?

### 6.6 Discovery questions for the first 20 conversations
1. How do you build the weekly plan today, and how long does it take?
2. Which ERP do you use, and what do you export from it?
3. What breaks the plan most often: setups, staff, materials, rush orders, machine breakdowns?
4. Are setup technicians or operators ever the bottleneck rather than machines?
5. How do you find out an order will be late, and how early?
6. What have you tried before (ERP module, APS tool, Excel macros)? Why did it stop?
7. Who else would need to agree before you used a new tool?
8. What would a good result look like in three months?
9. What would you expect to pay per month for a tool that does this well?
10. Can you share one anonymised export so we can show you the result?

### 6.7 Funnel to track
| Stage | Metric |
|---|---|
| Reach | Conversations held per week |
| Interest | Capacity checks offered → exports received |
| Activation | Pilots where the planner uses the plan for a real week |
| Retention | Pilots still active after 4 and 8 weeks |
| Value | Measured change in the agreed success measures |
| Revenue intent | Partners who name a price they would pay |

No targets are set here; set them after the first 20 conversations, when there is a baseline.

### 6.8 Pricing (hypothesis to test, not a decision)
- **Model:** a monthly subscription per site in bands by machine count, sitting between the per-user ERP tools and one-time specialist licences.
- **How to set it:** use the design partners' measured value and their stated willingness to pay. Do not copy competitor prices.
- **Promise already made in the product:** nothing is charged unless a customer chooses a paid plan, and customers are told in advance.

---

## 7. Priorities and timeline

### Next 2 weeks: ready for the first design partner
- Owner tasks:
  - Commit the current work on a branch and deploy.
  - Run migration 0004.
  - Rotate the database password.
  - Remove `VITE_*` secrets.
  - Confirm the company details and the Neon region.
  - Book the lawyer review.
- Build: Batch J essentials (server errors in Sentry, startup config check, smoke test).
- GTM:
  - Choose the beachhead.
  - List 50 target plants and 10 warm contacts.
  - Prepare the capacity-check report template and the demo video.

### Month 1
- Build: D1 (first-run bottleneck report), D5 (shift calendars), in-app feedback form, onboarding checklist.
- GTM:
  - Run 20 discovery conversations.
  - Do capacity checks for everyone with real pain.
  - Sign 3–5 design partners.

### Month 2
- Build: D2 (setter/operator visibility), D3 (delay reasons everywhere), D4 (scheduled import and export back to ERP).
- GTM:
  - Bi-weekly partner calls.
  - Measure success metrics.
  - Contact 3–5 ERP consultants.
  - Publish 4 how-to pieces.

### Month 3
- Build: security items (RLS, CSP), status page, D7 or D8 depending on partner feedback.
- GTM:
  - First 2 case studies with measured results.
  - Decide pricing.
  - List on review sites.
  - Open public signups.

---

## 8. Risks
| Risk | Mitigation |
|---|---|
| ERP vendors' built-in scheduling is "good enough" for buyers | Lead with what modules handle poorly: setup technicians, setup sequences, delay explanations, speed of setup |
| Planners distrust automatic plans | Show reasons, allow manual overrides (already supported), start with a "check" use rather than "replace your plan" |
| Data preparation effort kills pilots | Capacity-check service does the first import for them; improve the data-cleaning step from what we learn |
| Small vendor, no references | Design partners, case studies, legal and security basics, a named support contact |
| Splitting focus across regions or segments | One beachhead until 5 active partners |
| Competitor features or prices here are wrong or outdated | Confirm in demos before using in sales material; refresh this document every quarter |

---

## 9. All sources
**Comparison and list pages**
- [ProjectManager: 10 best production scheduling software (2026)](https://www.projectmanager.com/blog/best-production-scheduling-software)
- [User Solutions: 15 best production scheduling software (2026) (vendor source)](https://usersolutions.com/blog/best-production-scheduling-software)
- [User Solutions: 8 best job shop scheduling tools (2026) (vendor source)](https://usersolutions.com/blog/best-job-shop-scheduling-software)
- [User Solutions: HMLV job shop scheduling buyer's guide (vendor source)](https://usersolutions.com/blog/high-mix-low-volume-job-shop-scheduling)
- [User Solutions: job shop scheduling software from $25,000 (vendor source)](https://usersolutions.com/scheduling-software-for-job-shops)
- [Velocity: job shop scheduling software, 6 ERPs reviewed (vendor source)](https://www.velocityschedulingsystem.com/blog/job-shop-scheduling-software/)
- [ToolNavigate: production scheduling software 2026](https://toolnavigate.com/production-scheduling-software-2026/)
- [PickMySoft: best APS software 2026](https://pickmysoft.com/blog/best-advanced-planning-and-scheduling-software)
- [Guideflow: APS software overview](https://www.guideflow.com/blog/advanced-planning-and-scheduling-software)
- [SoftGuide: Feinplanung software list](https://www.softguide.de/funktion/feinplanung)

**MRPeasy**
- [Production scheduling](https://mrpeasy.com/production-scheduling-software)
- [Pricing](https://mrpeasy.com/pricing/)
- [Capterra pricing](https://capterra.com/p/134177/MRPEasy/pricing/)
- [MRPeasy vs Katana (vendor source)](https://www.mrpeasy.com/mrpeasy-vs-katana)

**Katana**
- [Production scheduling](https://katanamrp.com/production-scheduling-software/)
- [Manufacturing features](https://katanamrp.com/features/manufacturing/)
- [Software Advice](https://www.softwareadvice.com/inventory-management/katana-mrp-profile/)
- [SelectHub](https://www.selecthub.com/p/manufacturing-software/katana-mrp/)
- [Capterra pricing](https://www.capterra.com/p/172888/Katana-MRP/pricing/)

**JobBOSS²**
- [ECi scheduling](https://www.ecisolutions.com/products/jobboss2/features/scheduling/)
- [G2 reviews](https://www.g2.com/products/jobboss2/reviews)
- [Capterra reviews](https://capterra.com/p/219273/JobBOSS/reviews/)

**Just Plan It**
- [Capterra reviews](https://www.capterra.com/p/153137/just-plan-it/reviews)
- [Software Advice](https://www.softwareadvice.com/manufacturing/just-plan-it-profile/)
- [SourceForge](https://sourceforge.net/software/product/just-plan-it/)
- [GetApp](https://www.getapp.co.uk/software/123487/just-plan-it)

**User Solutions / EDGEBIC**
- [EDGEBIC site](https://edgebic-web-description.vercel.app)
- [Resource Manager for Excel](https://edgebic-web-description.vercel.app/resource-manager-for-excel-2)
- [rfp.wiki review](https://www.rfp.wiki/specialty-industries/manufacturing/advanced-planning-scheduling-software/user-solutions)

**GANTTPLAN**
- [KI-Syndikat profile](https://www.ki-syndikat.de/tools/dualis-ganttplan/)
- [Capterra Germany alternatives](https://www.capterra.com.de/alternatives/206824/ganttplan-aps)

**PlanetTogether**
- [Pricing](https://planettogether.com/pricing)
- [SAP integration](https://planettogether.com/aps-integrations-sap-all-in-one)
- [How to buy](https://planettogether.com/how-to-buy-planettogether-aps-software)
- [Small manufacturers](https://www.planettogether.com/aps/manufacturing-software-and-small-manufacturers)
- [G2 pricing](https://www.g2.com/products/planettogether/pricing)
- [rfp.wiki vs SAP ePPDS](https://www.rfp.wiki/specialty-industries/manufacturing/advanced-planning-scheduling-software/planettogether/sap-eppds)

**Asprova**
- [Software Advice](https://www.softwareadvice.com/manufacturing/asprova-profile/)
- [G2 reviews](https://www.g2.com/products/Asprova/reviews)
- [Panasonic Asprova](https://connect.panasonic.com/en/products-services_fa/solutions/mom/asprova)
