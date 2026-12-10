# CakeFlow

> A full-stack, staff-only bakery operations workspace for managing custom cake orders, production, payments, and pickups in one place.

**Partner:** Bainbridge Bakery, Bronx, NY · **Partner's role:** Owner

**Team:** [Mohammed Chowdhury](https://github.com/mohammedASC21) and [Mahdi Chowdhury](https://github.com/mahdiCodes111) · **Course:** CMP 464/343 Product 2

**Last updated:** December 2, 2026

**Demo:** [Watch the demo recording](docs/demo/cakeflow-demo.mp4). See [Demo](#9-demo).

## 1. About the Partner

Bainbridge Bakery is a family-run neighborhood bakery in the Bronx, New York, specializing in custom cakes, pastries, and other baked goods. It primarily serves local residents and families purchasing cakes for birthdays, celebrations, and special occasions. Its existing website showcases cake designs and products but, according to our discovery notes, does not provide online ordering.

CakeFlow is intended to simplify the bakery's internal work without changing its personalized phone and walk-in ordering process.

## 2. Discovery Log

### Conversation #1 · November 18, 2026 · In person · Owner

- **Goals:** Keep custom cake orders organized, ensure cakes are ready on time, and maintain personalized service without complicating operations.
- **Current workflow:** Customers order by phone or in person. Staff collect details, price, and pickup date on paper, then transfer them to Excel later in the day.
- **Pain points:** Tracking multiple orders, changes, and customer requirements is difficult, particularly on busy days. Frequency and cost were not formally measured.
- **Current tools:** Excel, phone calls, and a notebook.
- **Desired improvement:** One place for customer and order information.
- **Recorded quote:** “I kind of need something to keep track of everything in an easier way.”

### Conversation #2 · November 30, 2026 · Phone · Owner

- **Purpose:** Follow up on the proposed CakeFlow solution.
- **Discussion:** A central workspace for custom cake orders, production, payment status, and pickups; staff would enter and update orders directly instead of switching between paper and Excel.
- **Feedback:** The owner liked the proposed idea and felt that having everything in one place would help keep operations organized.
- **Next steps:** Build a simple, user-friendly system based on the proposed features.

## 3. Workflow Map (today)

```mermaid
flowchart TD
    A[Customer orders by phone or in person] --> B[Staff writes details in notebook]
    B --> C[Transfer details to Excel 🔴 🔁]
    C --> D[Review upcoming orders and pickups 🔴]
    D --> E[Prepare cakes from order details ❌]
    E --> F[Check payment and pickup details 🔁 ❌]
    F --> G[Customer picks up cake]
    G --> H[Record completion 🕳️]
```

🔴 Slow · 🔁 Repetitive · ❌ Error-prone · 🕳️ May fall through the cracks

## 4. Problem Statement

**When** multiple custom cake orders arrive, especially on busy days, **Bainbridge Bakery struggles to** keep order details, production schedules, payments, and pickup dates organized, **which costs them** extra administrative time and creates confusion. The original project specification estimated 20–30 minutes per day of duplicated entry, checks, and changes; this is an estimate, not a measured baseline. **This happens because** information is spread between handwritten notes and Excel. **Right now they** record orders in a notebook and transfer them later, **but** tracking changes, payment status, and pickups across records is difficult.

**They'll know this is solved when:** Staff can enter an order once, find it when needed, identify cakes to prepare, and check payment and pickup status without consulting multiple records. Actual time savings remain to be measured with the partner.

## 5. Existing vs Desired Solutions

| Area | Today | Desired | Gap |
|---|---|---|---|
| Orders | Notebook and Excel | One searchable order record | Duplicate entry and scattered information |
| Production | Manually reviewing upcoming orders | Clear preparation priorities | Difficult to prioritize work |
| Pickups | Manual date and time checks | Organized pickup schedule | Risk of overlooking pickups |
| Payments | Manual records and checks | Visible deposits and balances | Extra reconciliation effort |

**Solution type:** Custom web application with basic workflow automation. It fits the partner because staff can retain their current ordering and customer communication channels while consolidating internal records.

## 6. Features & Benefits

| Feature | Partner benefit | Scope |
|---|---|---|
| Order management and manually recorded payments | Select or create customers, then enter, edit, search, and track their orders, deposits, and balances | Implemented MVP |
| Production and pickups | Group preparation work, check readiness, record completion and handle no-shows | Implemented MVP |
| Overview dashboard | View today's pickups, production/ready counts, active balances, upcoming pickups and priority alerts | Implemented MVP |
| Staff authentication and access control | Restrict operational records to authorized staff | Implemented foundation |
| BakeInsights analytics | Review recorded receipts, order trends, product demand, pickup workload and customer patterns | Implemented extension, originally planned for later |
| Order reliability | Recover an uncertain creation in the same browser and detect stale edits from another staff session | Implemented |
| Fictional historical dataset generator | Preview or prepare reproducible demonstration records offline | Implemented tool, database population deferred |
| Automated customer reminders | Reduce manual follow-up | Later |
| Online cake request form | Let customers submit requests remotely | Later |

**MVP:** Order/payment management, production/pickup management, and centralized operational overview. BakeInsights was added as an extension.

**Remaining scope clarification:** A separate count of orders created today was in the original proposal but is not implemented on Overview. Confirm its definition and priority with the owner. Overdue, deposit and no-show rules also need owner validation.

**Not doing:** Online payment processing, delivery, inventory management, or AI-powered cake customization. Refunds and payment corrections are not implemented.

## 7. Tech Stack & Architecture

### Surface

- **Surface:** Staff-only web application.
- **Why:** Staff can work from a browser without installing a dedicated application. The academic MVP runs locally; deployment and comprehensive device/accessibility testing are deferred.

| Piece | Choice | Why |
|---|---|---|
| Front end | Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui configuration | Typed, responsive workspace |
| Back end | Next.js server components, route handlers and Zod | Authorized reads and validated mutations |
| Data | Supabase PostgreSQL | Relational records, constraints, transactions and RLS |
| Identity | Supabase Auth | Email/password sign-in and staff allowlist |
| Testing | Vitest, separate live Supabase integration runner | Unit, route and database verification |
| Hosting | Local Next.js server; Vercel considered for later | Controlled academic demonstration |

```mermaid
flowchart LR
    S[Authorized bakery staff] --> U[Next.js workspace]
    U --> R[Server reads and route handlers]
    R --> A[Verified identity and staff check]
    A <--> I[Supabase Auth]
    R --> V[Validation and business logic]
    V --> D[(PostgreSQL: RLS, RPCs, triggers)]
    D --> R
    R --> U
```

The six public tables defined by the four migrations are `staff`, `customers`, `orders`, `payments`, `status_history`, and the restricted `order_creation_requests` receipt table.

See [Architecture](docs/ARCHITECTURE.md) for the schema, request flows, security and analytics boundaries.

## 8. Solution Brief (for your partner)

**The problem we heard:** You take cake orders over the phone and in person, then keep track of them in a notebook and Excel. During busy periods it can be hard to find the latest details, see which cakes need preparing, and check what customers still owe.

**What we built:** CakeFlow gives staff one workspace to record orders, organize cake preparation, track money already received, and manage pickups. It also gives the owner a summary of order and payment patterns.

**How it will help:** Staff can enter information once, see upcoming work, and identify unpaid balances without searching through several records. This is designed to save time and reduce mistakes; these benefits have not yet been measured in bakery use.

**What you'll need to do:** Sign in, enter each order, record payments only after receiving them, update preparation status, and mark paid orders complete when customers collect their cakes.

**What it won't do yet:** Take online customer orders, collect money, issue refunds, send automated reminders, or manage stock. This version is a local demonstration using fictional records, not a live operational rollout.

## 9. Demo

[Watch the CakeFlow demo recording](docs/demo/cakeflow-demo.mp4)

[Download the video](https://github.com/mohammedASC21/CakeFlow/raw/refs/heads/main/docs/demo/cakeflow-demo.mp4) to watch locally. The [Demo guide](docs/DEMO.md) contains the walkthrough and local demonstration setup.

**Demonstration workflow:** Sign in → create a fictional order → record a deposit → confirm → start production → mark ready → record the remaining payment → complete pickup → inspect Overview and BakeInsights.

## 10. Partner Feedback

In the November 30 phone follow-up, the owner said that keeping orders, production, payments, and pickups in one place would help organize daily operations. In follow-up feedback after one week, the partner reported early improvements of approximately 5–10% across different areas.

The following category ranges are preliminary team estimates based on that feedback. They describe perceived improvements compared with the previous notebook-and-Excel workflow; they have not been verified through timed tasks or a formal before-and-after study.

| Category | Estimated improvement after one week | Area of improvement |
|---|---|---|
| Order entry and organization | 8–10% | Less effort entering, finding, and updating order details |
| Production planning | 5–7% | Easier identification of cakes to prepare and preparation priorities |
| Pickup coordination | 6–8% | Easier review of upcoming pickups and readiness |
| Payment tracking | 7–9% | Faster checks of deposits, outstanding balances, and payment status |
| Daily overview and staff coordination | 8–10% | Less effort checking order progress and sharing the current status |

**Next steps:** Validate these early estimates with the partner using comparable task times and operational records over a longer period.

## 11. Team

| Teammate | Contributions |
|---|---|
| [Mohammed Chowdhury](https://github.com/mohammedASC21) | Project specification, application foundation, database migrations 1–3, authentication and staff authorization, order/customer management, payment recording, integration tests, initial development guide and handoff. |
| [Mahdi Chowdhury](https://github.com/mahdiCodes111) | Overview, Production, Pickups, BakeInsights, deterministic historical demo generator, pre-release review and reliability improvements including migration 4, order recovery and concurrent-edit protection; associated tests and documentation. |

## 12. What We Learned

- Database constraints and authorization are essential even when the interface already validates inputs. Payment and lifecycle rules must hold at the database boundary.
- An uncertain network response does not mean the write failed. Stable request IDs, durable recovery and transaction coordination reduce accidental duplicates. Stale edits also need explicit conflict detection.
- New York calendar boundaries and integer-cent calculations matter for trustworthy operational reports. Recorded receipts are not profit or recognized revenue.
- AI-assisted development helped generate and review code, tests and documentation, but required human verification. Examples included a chart hydration issue, initially non-durable order retries and stale documentation. We used automated tests, browser checks and code review rather than accepting generated results without inspection.
- Next time we would set individual Git identities before work begins, agree on business metric definitions earlier, and plan browser failure tests and representative data tests from the start.

## Local setup

Use Node.js 24 LTS and npm. Local sign-in requires an approved Supabase development project and an individually provisioned staff account.

```bash
git clone https://github.com/mohammedASC21/CakeFlow.git
cd CakeFlow
npm ci
cp .env.example .env.local
```

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` privately in `.env.local`. Never commit credentials or use a service-role key. The existing development database has migrations 1–4 applied according to the team; do not rerun migrations or seed it. For a fresh database, follow [DEVELOPMENT.md](docs/DEVELOPMENT.md) instead.

```bash
npm run dev
```

Open <http://localhost:3000> and sign in with an authorized staff account.

## Testing & project documentation

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm audit
```

The final documentation cleanup passed lint, typecheck and **81 tests across 21 files**. The webpack production build passed after the sandbox blocked Turbopack from binding a port, and `npm audit` reported zero vulnerabilities. The team previously reported 12 passing live Supabase integration groups and separately reported applying migration 4 to the development database. Live lost-response and concurrent-order recovery checks remain outstanding. See [Testing](docs/TESTING.md) for the full record.

| Document | Purpose |
|---|---|
| [Development](docs/DEVELOPMENT.md) | Setup, migrations, commands and detailed behavior |
| [Architecture](docs/ARCHITECTURE.md) | Request flow, relational model and technical decisions |
| [User guide](docs/USER_GUIDE.md) | Staff operating instructions |
| [Testing](docs/TESTING.md) | Verification evidence and remaining acceptance checks |
| [Demo guide](docs/DEMO.md) | Presentation workflow and capture plan |
| [Handoff](docs/HANDOFF.md) | Existing technical handoff notes |
| [Release review](docs/RELEASE_REVIEW.md) | Historical review findings and production cautions |
