# CakeFlow development

## Local setup

1. Install Node.js 20.9 or newer and npm. From the repository root run `npm install`.
2. Copy `.env.example` to `.env.local` and fill in the following for the intended Supabase project:
   - `NEXT_PUBLIC_SUPABASE_URL`: project URL.
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: project publishable key (or legacy anon key).
3. Run `npm run dev`, then open http://localhost:3000 and sign in with a provisioned staff account. Restart the development server after changing environment variables or if a stale layout survives a code update.

The publishable key is intended for client use; it is not a substitute for authentication or RLS. Obtain the project URL, key, and your own account access through an approved private channel. `.env.local` and other local environment files are ignored by Git. Never place passwords, access tokens, secret keys, or service-role keys in source code, Git, or browser code.

## Connecting to the existing development database

All three migrations below have already been applied to the existing development project, according to the project owner. Obtain the existing project's URL and publishable key and a separately provisioned staff account; do **not** rerun migrations or the seed against that project. The owner reports that manual application testing and all 12 live Supabase integration test groups passed with zero failures. Those results were reported by the owner; this handoff review did not rerun live integration tests.

## Setting up a fresh database

Use a dedicated development project. An administrator with SQL Editor access should review and execute these migrations **once, in order**, checking each result before continuing:

1. `supabase/migrations/20261201000000_database_foundation.sql` — tables, RLS, grants, lifecycle/payment triggers, and audit history.
2. `supabase/migrations/20261202000000_create_order_atomically.sql` — staff-checked atomic customer/order creation and request-ID retry protection.
3. `supabase/migrations/20261203000000_record_payment_idempotently.sql` — staff-checked payment recording with retry protection.

Track applied migrations and add a new migration for future schema changes; never edit or rerun migrations already applied to a shared project. SQL Editor uses administrative privileges and bypasses ordinary RLS; restrict access and obtain approval before making changes to a remote project.

### Provision staff and optional demo data

Create a user in Supabase Authentication using the project's approved secure process. An administrator then adds that user's UUID to the `public.staff` allowlist, for example:

```sql
insert into public.staff (user_id, display_name)
values ('USER_UUID_HERE'::uuid, 'Demo staff');
```

Application users cannot manage staff membership. Supply the person with their own credentials securely; there is no public registration UI. Do not put real credentials in the repository.

For a fresh **development-only** project, `supabase/seed.sql` can create fictional records. Follow its instructions to supply a provisioned demo staff UUID in the same SQL Editor execution. It is not idempotent: each run adds another set. Do not seed the existing shared development database again or seed production.

## Commands and reported verification

- `npm run dev` — local development server.
- `npm run lint` — ESLint.
- `npm run typecheck` — TypeScript.
- `npm test` — 21 current Vitest unit tests; database-dependent handlers are mocked where applicable.
- `npm run build` — production build.
- `npm run test:integration` — interactive, live Supabase database suite. **This creates persistent records**; see below before running.

The owner reports successful staff and non-staff authentication checks, order creation/editing/search/filtering, partial and full payment recording, status transitions, and completion, followed by 12 integration groups passing. Unit tests do not establish live RLS or database concurrency behavior. Do not interpret that reported run as a new run during handoff.

## Structure and security

- `src/app/(workspace)/` contains protected workspace pages; `/login` is public and does not render the sidebar.
- `src/app/api/orders/` contains order, status, and payment mutation handlers.
- `src/components/orders/` contains forms, status actions, list and shared UI; `src/components/layout/` contains the shell.
- `src/lib/orders/` contains authorized reads, status labels, date and money utilities, and payment summaries. `src/lib/business/orders.ts` contains status and payment rules.
- `src/lib/auth/`, `src/lib/supabase/`, and `src/proxy.ts` handle verified identity, typed clients, and cookie refresh. `src/lib/validation/` contains Zod schemas.
- `supabase/migrations/` and `supabase/seed.sql` define database setup; `tests/` contains unit tests and `scripts/integration-supabase.mjs` runs the separate live suite.

The proxy checks staff access and refreshes cookies; workspace layout and data access perform their own checks. Every future protected route handler or server action must independently call `authorizedClient` or `getStaffAccess` and handle denial. Keep Supabase RLS and database constraints enabled as the authoritative boundary; never trust a client-supplied actor ID or use a service-role key in the app.

## Order and payment rules

| From | Allowed next statuses |
| --- | --- |
| pending | awaiting_payment, confirmed, cancelled |
| awaiting_payment | confirmed, cancelled |
| confirmed | in_production, cancelled |
| in_production | ready, cancelled |
| ready | completed, cancelled, no_show |
| completed, cancelled, no_show | none |

New orders start pending. Recorded payments must cover the required deposit before confirmation and while an order is confirmed, in production, ready, completed, or no-show; a zero deposit needs no payment. Completion requires the entire price to be paid. Cancelled, completed, and no-show orders cannot be edited or receive new payments. Status changes, including the initial status, are recorded automatically. Payment records are append-only, manually verified before entry, and cannot exceed the outstanding balance. The app does not process payments, refund, correct, or delete them. Balances are calculated from payment records, not stored on orders.

PostgreSQL stores money as `numeric(10,2)` and instants as `timestamptz`. Use integer cents for calculations and `America/New_York` for business date display and input. The current local-time parser rejects both nonexistent spring-forward times and ambiguous fall-back times; editing an existing ambiguous time requires choosing an unambiguous time.

## Live integration tests and test-data management

The separate integration runner calls the actual Supabase API using a publishable key and two distinct test accounts, one staff and one non-staff. It prompts for hidden passwords and requires typing the exact displayed `RUN <host>` confirmation before making requests. It never needs a service-role key. Run in an interactive terminal only:

```sh
npm run test:integration
```

**Use a disposable development project. Every run creates persistent fictional customers, orders, payments, and status history, including if it fails or is interrupted.** It does not automatically clean up. It prints a unique `CakeFlow integration <UUID>` run marker and created order IDs; it does not use existing demo records as mutation targets. The owner reports the successful run created four additional fictional orders and associated records. The runner checks access, atomic creation, lifecycle and payment rules, retries, concurrency, history, and append-only restrictions; it does not test the UI, proxy, or route handlers, and one race cannot prove every possible schedule. A failure exits nonzero; dependent checks may be skipped after setup failures.

### Reviewable cleanup plan — do not execute as part of normal testing

1. Obtain the exact run marker from the test output and explicit authorization from the project owner. Verify the target is the intended development project, obtain a recoverable backup, and use read-only queries first. Do not match a broad prefix alone, use customer phone numbers as sole identifiers, or include seed/demo data.
2. In SQL Editor, replace the placeholder below with the **exact** marker, review the returned customer and linked order IDs and compare them with the run output. This query only reads data:

   ```sql
   select c.id as customer_id, c.full_name, o.id as order_id, o.cake_name,
          (select count(*) from public.payments p where p.order_id = o.id) as payment_count,
          (select count(*) from public.status_history h where h.order_id = o.id) as history_count
   from public.customers c
   left join public.orders o on o.customer_id = c.id
   where c.full_name = 'CakeFlow integration <EXACT_RUN_UUID>'
   order by c.id, o.id;
   ```

3. Verify every linked order belongs to that run (the runner's cake name is the exact marker plus ` cake`) and check all related payments/history and any other references. Do not delete a customer shared with a non-test order. An interrupted or failed run may have extra marked records, including records not printed as successful; investigate discrepancies before proceeding.
4. Separately prepare and review a narrowly scoped cleanup transaction for the exact verified IDs. A privileged administrator would need to handle dependent payment and history rows before orders and only then unshared customers, respecting foreign keys and audit-retention needs. Deleting financial and audit records is irreversible without a tested backup. Obtain explicit approval for that concrete plan; do not disable RLS, triggers, or policies, and do not use broad deletes or cascades. After any approved cleanup, verify only the intended IDs were removed. No cleanup has been performed by this handoff.

## Known limitations

- Deployment and additional responsive and live-data verification remain.
- Payments are manual records; no processing, refunds, corrections, or payment deletion are implemented.
- An uncertain payment request is recoverable using `sessionStorage` only in the same browser tab/session. If storage is cleared or the device/tab changes, inspect payment history before retrying. References and notes may be present in that tab's session storage until resolution.
- Order creation retains its request UUID in the open form for a retry but not across a reload. The database returns an existing order for the same creator and ID without comparing changed payloads; check order history before re-entering an uncertain submission.
- Orders and customers are paged from Supabase but loaded into the app for client-side filtering; large datasets need server-side filtering/pagination and a review of embedded relation limits.
- There is no automated browser end-to-end suite; the integration runner needs live credentials, writes persistent data, and does not replace application testing.
- The `class-variance-authority` dependency is currently unused by application code but retained for the configured shadcn/ui component workflow. The browser Supabase client is prepared for future client-side needs; current protected reads use server clients.

## Overview dashboard verification

The Overview uses the authorized order reader and calculates active balances from recorded payments. Its overdue pickup, overdue deposit, and today-not-ready alerts are proposed MVP rules awaiting bakery confirmation. A deadline is overdue only after its exact instant; closed orders are excluded. The seven-day window starts tomorrow and ends at the end of the seventh New York calendar day. Figures are a server-rendered snapshot; refresh to recalculate them.

Before release, sign in with a staff account and verify the dashboard against known orders and payments, including partial deposits, closed orders, overdue deadlines, and pickup dates around New York midnight. Check links, loading/error/empty states, keyboard navigation, and desktop, tablet, and phone layouts. Confirm non-staff access is denied through the normal sign-in flow. Do not create or change shared records just for this check without authorization. The existing order reader loads all orders and embedded records; a scoped, paginated dashboard query and embedded payment limits should be reviewed as data grows.

## Production board verification

The Production page groups confirmed, in-production, and ready orders by pickup time. Counts cover all eligible orders before filters. Pending and awaiting-payment orders appear separately, with remaining required deposits; staff must confirm them from their order details. Search and pickup filters affect the three board columns only. “Due today” covers the entire current New York calendar day, including overdue times; “next seven days” runs from the current instant through the end of the seventh New York calendar day after today; “overdue” means strictly before the current instant. These operational labels are proposed MVP rules awaiting bakery validation. The page is a server-rendered time snapshot and should be refreshed to update deadlines and records.

Before release, manually verify with authorized staff and appropriate existing records: check card details and special instructions, search and each filter around New York midnight and daylight-saving changes, and verify counts and empty states at desktop, tablet, and phone widths. Use keyboard navigation and test both allowed production transitions, a missing deposit, a stale status changed in another session, and a failed request; verify the order and status history after any uncertain response. Check that non-staff cannot access the page. Do not create or modify shared records for testing without authorization. The board uses the existing all-orders reader, so data volume and embedded payment limits remain a scaling consideration.

## Pickup management verification

The Pickups page uses the authorized order reader. Summary cards count all active orders before filters; completed orders appear only in separate history, and cancelled/no-show orders are excluded. Today covers the entire current New York calendar day; Upcoming includes pickup instants at or after the snapshot time, with no upper limit; Overdue means strictly before that time. Dates in history are scheduled pickup dates, not completion dates. The page is a server-rendered snapshot; refresh to update deadlines and records. Alerts and the overdue-ready no-show affordance are proposed MVP rules awaiting bakery validation and do not change status automatically.

Payment recording links to the existing order-detail form, which provides cash, card, Zelle and other methods and a full-balance shortcut. Its session-storage retry and payment-history cautions still apply. Completion and no-show use the existing status endpoint and database guards; no-show does not collect or refund the remaining balance.

Before release, manually check staff-only access, phone and name search, each filter and New York midnight/DST boundaries, empty states, and keyboard and phone/tablet/desktop layouts. With authorized test records, verify a partial and full payment using the order-detail form, completion only after ready and paid, overdue-ready no-show confirmation, status history, and stale or failed requests. Check history before retrying an uncertain payment. Do not create or modify shared records for testing without authorization. The existing all-orders reader and embedded payment limits remain a scaling consideration.

## BakeInsights analytics

BakeInsights is a staff-only, read-only report covering CakeFlow custom cake orders and manually recorded payments, not the bakery’s complete finances. It does not calculate profit or recognized accounting revenue. The authorized server reader queries narrow order, payment and scheduled-pickup fields separately, pages each query, and sends only aggregates to the client. Customer IDs are used server-side for counts; names, contact information and individual histories are not sent to the dashboard. RLS and existing staff checks remain in force. Concurrent changes while pages are being read can affect a snapshot; very large datasets will eventually need database-side aggregation or snapshot pagination.

All periods use New York calendar days. Last 7/30/90 include today through the server’s current instant; custom dates are inclusive and cannot end in the future. Preceding comparisons cover the same number of complete calendar days immediately before the selected range. The current day can be partial, so comparisons may not be like-for-like. All time has no comparison. Payments use receipt dates independent of order creation; orders, product demand, outcomes, customer and source counts use creation dates. Pickup workload uses scheduled pickup dates independently and excludes cancelled/no-show orders; it is not actual pickups. Current outcomes are not status-transition counts.

Average order value, flavor, size, and customer metrics exclude cancelled/no-show orders. Repeat customers placed at least two eligible orders within the selected period, not necessarily returning lifetime customers. Outcome rates use all orders created in the period. Percent changes with a zero or missing prior denominator are unavailable; rates compare percentage points. Charts use local SVG and accessible text/values without a charting dependency, and trends include zero-filled daily, Monday-based weekly, or monthly intervals based on the period length. Flavors and sizes merge case and whitespace variations only. Dates beyond now are excluded, including future scheduled pickups. Analytics data can change when order statuses, prices, or payment records change.

Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. Before release, verify staff and non-staff access, period controls and invalid dates, DST boundaries, chart tooltips and data tables, keyboard and responsive layouts, and selected totals against authorized existing records. Do not change shared records to test without approval. A larger fictional demo dataset could span several months with varied weekdays, sizes, flavors, payment methods, partial payments and final outcomes; prepare and review it in a disposable database before any separately authorized insertion. No demo data is inserted by this feature.

Suggested future demo plan (not executed): in a disposable project, prepare roughly 150–250 fictional orders across six months, with varied pickup weekdays, at least five flavors and four sizes, all four payment methods, repeat customers, partial and split payments, and a mix of active, completed, cancelled and no-show outcomes. Use synthetic names and contact details, keep payments within each order total and deposits consistent with lifecycle rules, and review the dataset and insertion method before seeking separate authorization.

## Fictional historical demonstration dataset

`scripts/historical-demo.mjs` is an offline generator, separate from `supabase/seed.sql`. It creates a deterministic, explicitly fictional dataset of 120 synthetic customers, 250 orders and approximately 350–450 recorded payments, across roughly six months of history and a small set of today/upcoming orders. It uses reserved 555-01xx telephone numbers and `example.com` addresses. Its seeded variation biases bookings toward Friday and weekends and varies seasons, sizes, flavors, occasions, prices, sources and payment methods. These patterns are invented and are **not** findings about Bainbridge Bakery. The reference date anchors the dataset at noon in `America/New_York`; select the intended demonstration date so upcoming and overdue examples remain relevant.

Preview requires no credentials, network, or database access. It validates the generated lifecycle, relationships, integer-cent finances and chronology, then prints a summary calculated from those records:

```sh
node scripts/historical-demo.mjs --reference 2026-12-02 --preview
```

To prepare—not execute—a reviewable SQL file, choose an unused output path (the generator refuses to overwrite an existing file):

```sh
node scripts/historical-demo.mjs --reference 2026-12-02 --sql /private/tmp/cakeflow-historical-demo.sql
```

Use a **dedicated disposable development project** first. An administrator should review the generated SQL and summary, confirm the project and a provisioned staff UUID, and separately authorize the exact insertion. In the SQL Editor, paste the entire generated SQL. Immediately **after its `begin;` line**, insert the following two statements, replacing the placeholder with that staff UUID. Run the whole script as one execution; `true` makes both settings transaction-local:

```sql
select set_config('cakeflow.demo_staff_id', 'REPLACE-WITH-PROVISIONED-STAFF-UUID', true);
select set_config('cakeflow.demo_authorized', 'I authorize this fictional dataset', true);
```

The reference instant may not be in the future at execution; when using today, wait until after noon New York time. The SQL checks the staff allowlist and explicit authorization, takes a dataset advisory lock and phone locks compatible with the order-creation function, checks the dataset marker, fictional phone numbers, and deterministic customer/order/payment IDs, and aborts rather than silently duplicating records. The phone locks coordinate with the application’s order-creation function, but cannot prevent a concurrent privileged writer that ignores those locks. All row inserts and permitted transitions occur in one transaction; an error rolls them back. PostgreSQL sequences are not transactional: a failure after order insertion may leave gaps in the order-number sequence even though rows roll back. It does not disable triggers, change policies, delete data, or attempt cleanup. The SQL must run as a database administrator because the ordinary authenticated role lacks grants for the historical IDs and timestamps; the administrator session sets a validated staff identity for audit attribution. The SQL Editor’s privileged role may bypass RLS, so this is an administrative seed, not a test of application RLS. UUIDs are stable across reference dates, so only one version of this dataset can be inserted into a project; do not alter identifiers to bypass duplicate protection. The dataset is identifiable through customer emails beginning `cakeflow-historical-v1-c`, order design notes beginning `cakeflow-historical-v1:`, and the linked payment notes. Review the read-only [verification query](../supabase/demo/verify-historical.sql) and run it against the intended project after any separately approved insertion. A modified or removed marker can make marker-based verification incomplete; compare IDs and records before taking any action.

Payments are inserted before order status transitions, so existing triggers enforce deposits, full payment for completion, and valid paths. Payment receipt and order creation dates are synthetic historical instants; **status-history and payment creation timestamps are generated by the database at insertion time**, not backdated. In particular, all status transitions in the transaction can share the transaction timestamp. Consequently this dataset cannot demonstrate historical status-transition timing, and its historical dates should not be interpreted as real audit events. Order numbers are database-generated and depend on prior records; preview counts and amounts describe only this dataset, while application dashboards also include any pre-existing data. The generator and SQL structure are tested offline; execution, RLS behavior, triggers and duplicate handling must still be tested on a disposable database before use on any shared project. No automatic cleanup is provided.
