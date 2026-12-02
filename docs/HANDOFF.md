# CakeFlow handoff to Mohammed

Mohammed Chowdhury is resuming work after Mahdi Chowdhury’s development phase. Both development branches have been merged into `main`. Mohammed built the foundation, database migrations 1–3, staff access, orders, customer selection, payment recording, and the live integration runner. Mahdi built Overview, Production, Pickups, BakeInsights, the historical fictional dataset generator, and the reliability follow-up, including migration 4, durable order creation, and stale-edit detection. See the [README team section](../README.md#11-team) and [Testing](./TESTING.md).

## Completed

- Next.js App Router, TypeScript, Tailwind/shadcn configuration, responsive workspace shell, and brown/cream design tokens.
- Email/password staff sign-in, cookie refresh, verified server identity, a `staff` allowlist, and RLS.
- Four migrations define six public tables for staff, customers, orders, payments, status history, and the restricted order-creation receipts. They install constraints, access policies, triggers, atomic creation, and retry protection.
- Order creation and editing, customer selection/creation, search, filtering, sorting, status transitions, and payment/history displays.
- Manual recording of payments already received, calculated balances and deposits, and status guards. No payment processing occurs.
- Overview, production and pickup workspaces, BakeInsights analytics, and an offline generator for a historical fictional dataset.
- Durable order creation, optimistic concurrency for edits, same-tab payment retry, automated tests, and a separate live integration runner.

## Remaining work

- Validate the dashboard, production, pickup, and analytics definitions with the bakery owner.
- Responsive design improvements and verification on desktop, tablet, and phone.
- Academic demo capture and feedback on the completed MVP. Deployment and historical dataset population are deferred.

Confirm business definitions and priorities with the bakery owner before treating proposed metrics or overdue rules as requirements. Do not add online payment processing or customer-facing ordering as part of these pages.

## Development workflow

The merged application is on `main`. For a fresh local checkout:

```sh
git clone https://github.com/mohammedASC21/CakeFlow.git
cd CakeFlow
npm ci
cp .env.example .env.local
```

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` privately, and use an individually provisioned staff account. The team reports that migrations 1–4 are applied to the existing development database. See [Development](./DEVELOPMENT.md) for fresh setup and the persistent-write warning for live integration tests. Run the checks in [Testing](./TESTING.md) before submitting changes for review.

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
- `src/lib/supabase/database.types.ts` defines `Database`, `OrderStatus`, `PaymentMethod`, and table row types. `src/lib/supabase/server.ts` supplies the typed server client. Regenerate/check types when the database schema changes.
- `src/lib/auth/authorization.ts` exposes `getStaffAccess`; `src/lib/orders/access.ts` exposes `authorizedClient`. Verify staff access independently in **each** new server data-access function, route handler, and action; the proxy and layout are additional layers, not substitutes for authorization or RLS.
- `src/lib/validation/order-input.ts`, `payment-input.ts`, and `orders.ts` contain existing Zod schemas. Validate mutations on the server and use the current database constraints.
- `src/components/orders/shared.tsx` provides `Page`, `Section`, `Badge`, and common input/button classes. `src/components/layout/sidebar.tsx` owns navigation. Existing order components demonstrate error/loading states and the current design.
- Existing mutations: `POST /api/orders`, `PATCH /api/orders/[id]`, `PATCH /api/orders/[id]/status`, `POST /api/orders/[id]/payments`, and `POST /api/orders/recovery` for closing unresolved creation requests. `GET /api/orders/recovery` checks for the original order. Read their handlers and the migrations before reusing their payloads; actor IDs come from verified sessions, not forms. There is no public order-list API endpoint.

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
- Order creation can recover an unresolved request in the same browser and staff account. The original form details are kept in memory only. Recovery requires the same browser origin, project, and staff account.
- The order list currently loads records for client-side search/filtering, so scale and embedded-relation limits need review as data grows. There is no automated browser end-to-end suite.
- The reported integration run created four additional fictional orders and associated records. [DEVELOPMENT.md](./DEVELOPMENT.md) provides a read-only identification query and a separately reviewable cleanup plan; no cleanup has been performed.

## BakeInsights

The `/analytics` staff page reports recorded payment receipts, order cohorts, scheduled pickup workload, product demand, outcomes, payment methods, sources, customers, and deterministic observations. It uses independently authorized, paginated server reads with narrowly selected fields and passes aggregates rather than customer records to local SVG charts. See [DEVELOPMENT.md](./DEVELOPMENT.md#bakeinsights-analytics) for definitions, New York date boundaries, comparison behavior, verification and scaling limitations. CakeFlow records custom cake orders and payments rather than the bakery’s entire financial activity; these figures are not profit or recognized revenue. No new demo data or schema changes are required.

See [RELEASE_REVIEW.md](./RELEASE_REVIEW.md) for the current pre-release findings, verification limits, and deployment checklist.

## Reliability follow-up

Order edits now check the original `updated_at` atomically and report stale versions. Payments alone do not change this version. Durable order-creation recovery after navigation or refresh and database-level payload-conflict detection are implemented locally. See [Durable order creation](./DEVELOPMENT.md#durable-order-creation) for migration 4, browser behavior, and acceptance steps. Disposable PostgreSQL checks passed with simulated auth roles. The team reports migration 4 was also applied to the existing development database. Detailed live lost-response and multi-session concurrency checks remain unverified. See [RELEASE_REVIEW.md](./RELEASE_REVIEW.md) for the payment-storage limitations, proposed permission hardening and manual acceptance checks.
