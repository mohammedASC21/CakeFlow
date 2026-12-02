# CakeFlow handoff for Mahdi

CakeFlow is Bainbridge Bakery's internal staff workspace. Mohammed's core foundation, orders, and manually recorded payments are implemented on `feature/core-foundation`. Overview, Production, Pickups, and BakeInsights are implemented on the dashboard branch; see the verification notes below. The project owner reports that manual application checks and all 12 live Supabase integration groups passed; this handoff does not represent another live test run.

## Completed

- Next.js App Router, TypeScript, Tailwind/shadcn configuration, responsive workspace shell, and brown/cream design tokens.
- Email/password staff sign-in, cookie refresh, verified server identity, a `staff` allowlist, and RLS.
- Supabase tables for staff, customers, orders, payments, and status history. Three migrations provide constraints, access policies, status/payment triggers, atomic order creation, and idempotent payment recording.
- Order creation and editing, customer selection/creation, search, filtering, sorting, status transitions, and payment/history displays.
- Manual recording of payments already received, calculated balances and deposits, and status guards. No payment processing occurs.
- Stable request IDs for order and payment retries within their current client flows, unit tests, and a separate interactive live database integration runner.

## Remaining work

- Validate the dashboard, production, pickup, and analytics definitions with the bakery owner.
- Responsive design improvements and verification on desktop, tablet, and phone.
- Deployment to Vercel after the team agrees on environment and security settings.

Confirm business definitions and priorities with the bakery owner before treating proposed metrics or overdue rules as requirements. Do not add online payment processing or customer-facing ordering as part of these pages.

## Development workflow

After `feature/core-foundation` has been reviewed and merged into `main`:

```sh
git clone https://github.com/mohammedASC21/CakeFlow.git
cd CakeFlow
git switch main
git pull --ff-only
git switch -c feature/mahdi-dashboard
npm install
cp .env.example .env.local
```

Fill `.env.local` with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` obtained privately from the project owner. Obtain your own staff account; do not commit credentials, tokens, or local environment files. The existing development database has migrations 1–3 applied. Migration 4 is pending review and application. Do not rerun them or seed that shared database. See [DEVELOPMENT.md](./DEVELOPMENT.md) for provisioning, a fresh database, commands, and the interactive integration suite's persistent-write warning.

Run `npm run dev`, then `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` before opening a pull request against `main`. Create focused feature branches and describe behavior and validation in each PR. Ask the owner before running integration tests or applying migrations against any shared remote project. Never use a service-role/secret key in frontend or server application code.

## Reusable code

- `src/lib/orders/queries.ts`: `getOrders()`, `getOrder(id)`, and `getCustomers()` are server-only reads that independently call `authorizedClient`. `LoadedOrder` includes the customer, payments, and status history. Example in a server page:

  ```ts
  import { getOrders } from "@/lib/orders/queries";
  const orders = await getOrders();
  ```

  `getOrders` fetches all pages and embedded data; for dashboard-sized subsets or large datasets, add appropriately scoped server queries with the same independent authorization rather than filtering an unbounded client payload.
- `src/lib/orders/summary.ts`: `orderPaymentSummary(order)` returns paid and outstanding **cents**; `paymentDetails(totalCents, depositCents, paymentCents)` adds remaining deposit, progress, and status. `src/lib/orders/money.ts` provides `toCents`, `decimal`, and `dollars`.
- `src/lib/orders/dates.ts`: `formatDate`, `localInput`, and `localToInstant` use `America/New_York`. Use the business timezone when calculating the boundaries of “today” and overdue deadlines; a calendar day is not always 24 hours across daylight-saving changes.
- `src/lib/orders/status.ts` provides `statusLabels` and `isClosed`; `src/lib/business/orders.ts` provides `transitions`, `canTransition`, `depositReceived`, and `paymentSummary`. Use these for presentation, while retaining the database as the final authority.
- `src/lib/supabase/database.types.ts` defines `Database`, `OrderStatus`, `PaymentMethod`, and table row types. `src/lib/supabase/server.ts` and `client.ts` supply typed clients. Regenerate/check types when the database schema changes.
- `src/lib/auth/authorization.ts` exposes `getStaffAccess`; `src/lib/orders/access.ts` exposes `authorizedClient`. Verify staff access independently in **each** new server data-access function, route handler, and action; the proxy and layout are additional layers, not substitutes for authorization or RLS.
- `src/lib/validation/order-input.ts`, `payment-input.ts`, and `orders.ts` contain existing Zod schemas. Validate mutations on the server and use the current database constraints.
- `src/components/orders/shared.tsx` provides `Page`, `Section`, `Badge`, and common input/button classes. `src/components/layout/sidebar.tsx` owns navigation. Existing order components demonstrate error/loading states and the current design.
- Existing mutations: `POST /api/orders`, `PATCH /api/orders/[id]`, `PATCH /api/orders/[id]/status`, and `POST /api/orders/[id]/payments`. Read their handlers and the migrations before reusing their payloads; actor IDs come from verified sessions, not forms. There is no public order-list API endpoint.

## Lifecycle and financial rules

Orders begin `pending`. The normal path is `pending` → `awaiting_payment` or `confirmed` → `in_production` → `ready` → `completed`. Pending can also go straight to confirmed. Pending, awaiting payment, confirmed, in-production, and ready can transition to cancelled; ready can also become no-show. Completed, cancelled, and no-show are closed and read-only.

Confirmation and subsequent production states require recorded payments at least equal to the required deposit; zero-deposit orders can be confirmed without a payment. Completion requires the total price to be paid. Recording a payment does not automatically change status. Payments cannot exceed the remaining balance and are calculated from payment records in integer cents. Always apply the same rules to your presentation and defer final enforcement to database triggers. Pickup and deadline instants are stored as `timestamptz` and displayed in New York time; the current input parser rejects nonexistent and ambiguous daylight-saving times.

## Practical acceptance criteria

### Overview

- An authenticated staff member sees clearly labeled, useful daily counts and outstanding amounts based on actual records, with definitions agreed with the owner and New York calendar boundaries.
- Empty, loading, and error states are understandable; links lead to relevant order details. Unauthorized users cannot obtain operational data.
- Overdue payment and pickup indicators use agreed rules and distinguish closed orders; test boundary times, daylight-saving changes, and partial payments.

### Production

- Staff can see relevant active orders grouped by actual production status, with cake details and pickup deadlines; upcoming and overdue work are distinguishable without color alone.
- Any status action uses the existing server authorization and allowed transitions. Orders cannot enter production without the deposit, and closed orders remain read-only.
- The board handles empty groups, failed loads, and narrow screens and reflects status changes after refresh.

### Pickups

- Staff can find upcoming and overdue pickups in New York date/time order, with customer/order identification, readiness, and outstanding balance from actual payment records.
- Completion is unavailable until fully paid and follows the existing lifecycle. Closed orders and no-shows are represented according to the agreed operational rules.
- Empty/loading/error states, keyboard use, and phone/tablet layouts are tested; unauthorized access is denied.

## Known limitations and handoff cautions

- Payment entry is a manual record of money already received. There are no refunds, financial corrections, deletion, online processing, or automated customer notifications.
- An uncertain payment retry is recoverable from `sessionStorage` only in the same browser tab/session. Check payment history before re-entering it elsewhere; stored reference/notes remain in that tab until resolved.
- Order creation can recover an unresolved request in the same browser and staff account. The original form details are kept in memory only. The new recovery migration is required before release.
- The order list currently loads records for client-side search/filtering, so scale and embedded-relation limits need review as data grows. There is no automated browser end-to-end suite.
- The reported integration run created four additional fictional orders and associated records. [DEVELOPMENT.md](./DEVELOPMENT.md) provides a read-only identification query and a separately reviewable cleanup plan; no cleanup has been performed.

## BakeInsights

The `/analytics` staff page reports recorded payment receipts, order cohorts, scheduled pickup workload, product demand, outcomes, payment methods, sources, customers, and deterministic observations. It uses independently authorized, paginated server reads with narrowly selected fields and passes aggregates rather than customer records to local SVG charts. See [DEVELOPMENT.md](./DEVELOPMENT.md#bakeinsights-analytics) for definitions, New York date boundaries, comparison behavior, verification and scaling limitations. CakeFlow records custom cake orders and payments rather than the bakery’s entire financial activity; these figures are not profit or recognized revenue. No new demo data or schema changes are required.

See [RELEASE_REVIEW.md](./RELEASE_REVIEW.md) for the current pre-release findings, verification limits, and deployment checklist.

## Reliability follow-up

Order edits now check the original `updated_at` atomically and report stale versions. Payments alone do not change this version. Durable order-creation recovery after navigation or refresh and database-level payload-conflict detection are implemented locally. See [Durable order creation](./DEVELOPMENT.md#durable-order-creation) for migration 4, browser behavior, and acceptance steps. Disposable PostgreSQL checks passed with simulated auth roles. Deployed Supabase verification and migration application are still pending. See [RELEASE_REVIEW.md](./RELEASE_REVIEW.md) for the payment-storage limitations, proposed permission hardening and manual acceptance checks. No new migration has been applied.
