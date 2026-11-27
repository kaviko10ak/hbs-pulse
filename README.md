# HBS Pulse — Unified Multi-EHR RCM Command Center

**A high-density, multi-EHR revenue cycle management (RCM) command center engineered to unify claim scrubbing, predictive denial remediation, WISER/NSA prior authorizations, and 48-hour SLA governance across US specialty practices.**

[![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Gemini AI](https://img.shields.io/badge/Gemini_AI-Denial_Remediation-6366F1?style=flat-square&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![Enterprise Healthcare UX](https://img.shields.io/badge/Enterprise_Healthcare_UX-RCM_%2F_Multi--EHR-0F766E?style=flat-square)](#ergonomics--design-system)

---

## The Operational Problem

US medical billing and revenue cycle operations teams—particularly high-throughput offshore coding hubs operating on US EST schedules—routinely manage dozens of independent specialty clinics running disconnected EHR and practice management portals.

Billing specialists lose critical shift hours switching tabs across **Epic**, **athenahealth**, **Kareo**, and **AdvancedMD** while manually cross-checking payer-specific NCCI edits, modifier policies, and timely-filing rules. This fragmented workflow creates three compounding operational risks:

- **Tab-Switching Fatigue & Context Loss:** Reconciling encounter notes, CPT/ICD-10 linkages, and clearinghouse rejections across four disparate UIs slows claim throughput and increases coding errors.
- **48-Hour SLA Exposure:** Without a unified, priority-sorted turnaround queue, high-dollar cardiology, orthopedic, and DME claims slip past contractual 48-hour client SLA windows.
- **Preventable Post-Submission Denials:** Missing modifiers (such as Modifier `25`, `59`, `XS`, `LT`/`RT`, or DME `RR`/`KX`) and unbundled procedures trigger avoidable payer rejections (`CO-16`, `CO-97`, `CO-50`, `PR-204`), pushing denial rates above the 5.0% industry benchmark and inflating 90+ day Aging A/R.

**HBS Pulse** resolves these bottlenecks by normalizing multi-EHR claim feeds, predictive coding intelligence, prior authorization pipelines, and client SLA telemetry into a single, keyboard-first operational surface.

---

## Key Product Modules & UX Architecture

### 1. Unified Multi-EHR Triage Queue
Designed for rapid above-the-fold scannability at 44px row density on enterprise displays (`1440×900+`):
- **Default SLA Priority Sorting:** Active claims automatically sort by 48-hour SLA countdown ascending so the most urgent exposure sits at Row 1, reinforced by 2px coral (`<3h`) and amber (`<4h`) left-edge urgency accents.
- **Live Dynamic KPI Strip:** Tracks *Clean Claim Rate*, *Active Denial Rate*, *At-Risk 48h SLA Claims* (count and USD at stake synced live to unresolved rows), and *Recovered A/R (MTD)*, each paired with a minimal `72×28px` SVG trend sparkline.
- **Multi-EHR & Status Filtering:** Instant filtering across Epic, athenahealth, Kareo, AdvancedMD, and claim lifecycle statuses, alongside live search.
- **Power-User Keyboard Ergonomics:** Full hands-on-keyboard triage via `↑`/`↓` or `J`/`K` row navigation, `Enter` to open the inspector, `Esc` to dismiss drawers/selections, and `⌘K` / `Ctrl+K` to focus global search.
- **Batch Clearinghouse Sync:** Multi-row selection checkboxes reveal an animated floating action bar showing selected claim count, dollar value, and a one-click **Batch Validate & Sync to Clearinghouse** workflow.

### 2. AI Predictive Code & Denial Inspector
A 480px slide-over medical coding copilot drawer built for clinical precision and rapid remediation:
- **Structured Code Diff Comparison Box:** Displays original submitted codes (struck-through muted red pills) against recommended corrected CPT/HCPCS and ICD-10-CM codes (emerald pills), paired with a **Payer Rule Confidence** match badge and denial probability score.
- **Live Gemini-Powered Custom Denial Remediation:** Entering any raw CARC/RARC payer rejection code (`CO-16`, `CO-97`, `CO-50`, `PR-204`) or ERA 835 remark invokes a server-side Gemini API route (`/api/claims/analyze`) to return an updated code diff, a structured **2-Step Corrective Action** plan, and a copy-ready payer reconsideration/appeal letter draft.
- **IST Claim Audit Trail:** Chronological timeline in Indian Standard Time (`Asia/Kolkata`) recording EHR ingestion, automated edit flags, shift assignment, custom denial audits, and clearinghouse sync timestamps.
- **Sticky One-Click EHR Sync:** Prominent footer CTA (**Apply Suggested Fix & Sync to EHR**) writes corrected codes back to the queue, clears the SLA timer, and updates portfolio KPIs in real time.

### 3. Prior Authorization & Compliance Tracker (WISER / NSA)
A 4-stage Kanban board tailored for high-cost specialty procedures and federal price-transparency mandates:
- **Structured Workflow Columns:** `Clinical Review` → `Payer Submission` → `Peer-to-Peer Ready` → `Approved`, supporting both drag-and-drop and one-click stage advancement.
- **Program Segmentation:** Instant toggle between **All Programs**, **WISER High-Cost** authorizations (e.g., TAVR, TLIF, CRT-D, complex rehab DME), and **NSA Good Faith Estimates** under `<24h` turnaround targets.
- **Dynamic Urgent SLA Tracking:** Real-time `<6h` urgent case counter synchronized directly with critical turnaround badges, plus a context-aware `+ New Auth / GFE Case` header action that queues urgent cases directly into *Clinical Review*.

### 4. Client Account & SLA Health
Portfolio-level executive oversight across managed US specialty practices:
- **48-Hour SLA Compliance Monitoring:** Visual compliance bars and percentage thresholds aligned to the `≥ 97.0%` emerald target (`< 97.0%` highlighted in amber).
- **Aging A/R Distribution:** Full USD breakdown across `0–30d`, `31–60d`, `61–90d`, and `90+d` buckets with tiered risk coloring (`7.0%–9.9%` amber caution; `≥ 10.0%` coral breach).
- **Cross-View Clinic Drilldown:** Clicking **Triage ↗** on any clinic row transitions directly to the Triage Queue pre-filtered to that clinic's active claims, paired with a context-aware `Sync EHR Feed` header action.

---

## Ergonomics & Design System

HBS Pulse follows a Linear-meets-modern-health-tech aesthetic prioritizing low visual noise, crisp 1px hairline borders over heavy drop shadows, and sustained legibility across 9-hour billing shifts.

### Night Shift (Dark Mode) & Day Mode Surfaces
Engineered specifically for RCM teams in India working US EST night hours to minimize eye strain without sacrificing hierarchy:

| Surface Role | Day Mode (Light) | Night Shift (Dark) | Purpose |
| :--- | :--- | :--- | :--- |
| **App Shell Canvas** | `#F8FAFC` | `#0B0F19` | Cool low-glare backdrop separating chrome from data |
| **Card & Table Surface** | `#FFFFFF` | `#111827` | Crisp elevated workspace for tables, drawers, and KPIs |
| **Hairline Borders** | `#E2E8F0` | `#1E293B` | Subtle 1px structural dividers with zero visual clutter |
| **Secondary Clinical Text** | `#475569` | `#94A3B8` | High-legibility contrast for ICD-10 codes and specialties |

### Typography & Tabular Alignment
- **UI & Clinical Labels:** `Inter` (`400`–`700`) with tight display tracking for headings, navigation, and structured encounter summaries.
- **Codes, Financials & Timers:** `JetBrains Mono` with `font-variant-numeric: tabular-nums` enforced across all CPT/HCPCS codes, ICD-10-CM diagnoses, Claim IDs, Provider NPIs, USD currency amounts, and live SLA countdown timers so numeric columns align vertically down to the pixel.

### WCAG-Compliant Semantic Status Tokens
| Token | Hex | Operational Meaning |
| :--- | :--- | :--- |
| **Deep Clinical Teal** | `#0F766E` | Primary actions, active navigation, keyboard row focus, EHR sync |
| **Emerald** | `#10B981` | Clean claims, `≥ 97.0%` SLA compliance, recommended code diffs, approvals |
| **Amber** | `#F59E0B` | 48h SLA warnings (`6h–18h`), pre-submission flags, `7%–9.9%` 90+d A/R caution |
| **Coral Red** | `#EF4444` | Critical SLA risk (`<6h`), payer denials, struck-through code errors, `≥ 10%` A/R breaches |
| **Indigo** | `#6366F1` | Predictive coding copilot insights, payer rule confidence, WISER program markers |

---

## Tech Stack & Local Setup

### Stack
- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Motion (`motion/react`), Lucide React
- **Backend & Build:** Express, Vite 8, `tsx` runtime
- **AI Integration:** `@google/genai` SDK via server-side `POST /api/claims/analyze` endpoint

### Prerequisites
- Node.js `v20+` and `npm`
- A Gemini API key for live custom denial remediation inside the Claim Inspector Drawer

### Quick Start

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env` and set your API key:
   ```bash
   cp .env.example .env
   ```
   ```env
   GEMINI_API_KEY=your_api_key_here
   ```
   `.env` / `.env.local` are git-ignored. The key is only read server-side (`server.ts`) and is never bundled into the browser. If no key is set — or the app is deployed as a static site without the Express server — the Claim Inspector falls back to a built-in demo analysis, so the app never breaks for visitors.

3. **Start the development server**
   ```bash
   npm run dev
   ```
   The application runs on `http://localhost:3000`.

4. **Type-check & build for production**
   ```bash
   npm run lint
   npm run build
   ```

---

## Designer & Author Credits

Designed and crafted by **Kaviko** — *Product Designer*

- **Behance:** [behance.net/kaviko](https://behance.net/kaviko)
- **LinkedIn:** [linkedin.com/in/kaviko-ak-designer](https://linkedin.com/in/kaviko-ak-designer)

---

## Disclaimer

HBS Pulse is an independent, speculative UI/UX and product design concept created by Kaviko. All patient, provider, and claim records shown are synthetic placeholder data; this project is not affiliated with or endorsed by Epic Systems, athenahealth, Kareo, AdvancedMD, or any other company.
