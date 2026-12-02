# CakeFlow pre-release review

The original December 2, 2026 review covered code and limited browser checks on `feature/mahdi-dashboard`. The academic cleanup reflects the subsequently merged application and the team’s migration status report. The [test evidence](./TESTING.md) documents both reviews and the earlier live integration run.

## Executive summary and recommendation

The MVP workflows are implemented and the project has meaningful unit and mocked route coverage. **Do not treat this review as production approval.** Before release, validate staff/non-staff access and RLS against a disposable project, run a full end-to-end acceptance exercise with the bakery, agree on operational rules and recovery procedures, and verify the actual Vercel/Supabase configuration. The local reliability fixes address order recovery and concurrent editing. The team reports that recovery migration 4 was applied successfully to the development database. Full lost-response and multi-session acceptance remain outstanding for production. The historical demo generator has not been executed against a database.

## Original requirements coverage

| Requirement | Assessment and evidence |
| --- | --- |
| Record, edit, search and track cake orders and customers | Implemented: `orders` pages, form, API handlers and atomic creation RPC. Order-creation and editing need real-browser failure and concurrent-edit acceptance testing. |
| Manually track deposits, payments and balances | Implemented with integer-cent calculations, payment records, RPC and database guards. No real payment processing, refunds or correction workflow. Verify partial, full, uncertain and concurrent payments in a disposable database. |
| Production and pickups | Implemented with lifecycle status actions, deposit and completion checks, and schedules. No-show and overdue rules remain proposed and require owner approval. |
| Overview with daily operations, balances and overdue alerts | Mostly implemented: today's pickups, production and ready counts, active balances, attention list and upcoming pickups. The README also mentions daily orders; Overview does not count orders created today. Confirm the intended definition with the owner before changing it. |
| Staff login and protected workspace | Implemented in code using Supabase Auth, staff allowlist, proxy, layout and independently authorized data access. Live production configuration and non-staff denial were not retested in this review. |
| Sales/order analytics | BakeInsights is implemented as an extension to the original MVP. It describes recorded payments rather than profit or complete bakery revenue; confirm metric definitions with the owner. |
| Automated reminders and online requests | Later features, intentionally not implemented. Online payment processing, delivery, inventory and AI cake customization remain outside scope. |
| Responsive web access and deployment | Pages render responsively, but comprehensive assistive-technology and physical-device testing remains; Vercel deployment has not been performed or verified. |
| Academic deliverables | The README retains all 12 Product 2 sections and evidence from partner discovery. An actual demo capture and feedback on the completed MVP are outstanding. Hosting is deferred. |

## Confirmed findings

### Critical

No critical vulnerability was confirmed by this review. This is not proof that none exists.

### High

**Order creation previously lost its retry ID on reload or navigation.** The local fix adds browser recovery for the original staff account and a database receipt that rejects conflicting payloads. Migration 4 was reported applied to the existing development database. Lost-response and multi-session verification remain production acceptance items.

### Medium

**Concurrent edits previously used last-write-wins.** The local follow-up adds an atomic `updated_at` predicate to `src/app/api/orders/[id]/route.ts`; a stale edit returns 409. This needs disposable-database concurrency testing before release. Payment inserts do not update the order version; database financial guards remain authoritative.

**Database grants allow authenticated staff to call tables/RPCs outside the app.** The foundation migration grants staff direct insert/update on customers and selected order/payment columns. A staff token can therefore bypass application Zod validation, the normalized-phone check in the creation RPC, or the payment RPC's retry protocol by using direct table operations. This is not an anonymous/non-staff authorization bypass; RLS and lifecycle/payment triggers still apply. Review whether this trust model is acceptable and, if not, design a separate, reviewed migration with reduced grants and adequate server-side validation. No existing migration was changed here.

**Operational reads load all orders and embedded records.** `src/lib/orders/queries.ts` pages top-level orders but retrieves customers, payments and status history for all records; overview, orders, production and pickups use it. The Orders list and edit form no longer send unnecessary payment and history details to the browser after this review, but server reads remain broad. Embedded relations are not independently paginated; project-level response limits or unusually large histories could affect correctness. Verify actual Supabase row limits and realistic volumes; use scoped reads and explicit relation pagination when needed. Offset-based paging is not a consistent snapshot during concurrent writes.

**Order-list and edit forms previously received unrelated private fields.** The pre-review implementation passed full customer email, payment notes/references and status history to the Orders list and edit form. Fixed locally by projecting only used fields; existing customer search also no longer reads all customer email addresses. Actual order detail pages still intentionally show the relevant contact and payment information to authorized staff.

### Low

- The academic cleanup removed the unreferenced placeholder component, browser Supabase client, unused customer schema export, and unused `class-variance-authority` dependency. The shadcn configuration and Next.js TypeScript declaration file are retained.
- Orders uses a wide, horizontally scrollable table on small screens. Focus styling and labels are present in code, but full keyboard, screen-reader and device verification remains.
- Large JSX components use long lines and repeat some presentation patterns. Refactor only with focused tests when modifying those areas.

## Fixes and regression coverage in this review

- The open form retains the exact request body for retry. The request UUID now survives refresh and navigation, and staff can check the original order or safely close a request. See [development instructions](./DEVELOPMENT.md#durable-order-creation) for migration and verification.
- The Orders list and edit form receive narrow projections, and customer-selection queries omit unused email fields.
- Added mocked route tests for creation failure classification, retry payload preservation, anonymous/non-staff denial and cross-origin denial on edit/status handlers, plus projection privacy tests. These tests do not prove live RLS, database locking, or browser behavior.

## Security and integrity review

- The workspace layout and proxy call `getStaffAccess`; the latter uses Supabase `getUser()` and an RLS-protected staff lookup. Each order mutation calls `authorizedClient` and checks request origin. Server Actions use the framework's request handling; production host/origin behavior still needs deployment testing.
- Migrations enable RLS; non-staff/anonymous access is denied by the stated policies. Sensitive security-definer functions use fixed search paths and check staff access. Payment insertion locks the order row, rejects overpayment/closed orders, and idempotent RPC retries compare request details. These conclusions are from source review, not this session's live test.
- Server routes validate inputs and avoid returning raw unknown database errors. Direct authenticated database access has the limitation described above. The app has no service-role key reference; `.env*` files are ignored except `.env.example`, and the tracked-file check found no environment files or private-key files. This is not a full secret-history or infrastructure scan.
- `npm audit` against the npm advisory registry reported **0 known vulnerabilities** for the current lockfile on the review date. An initial sandboxed attempt failed DNS; the network-enabled retry succeeded. This does not establish that all dependencies or deployment configurations are safe.
- Confirm HTTPS, cookie behavior and refresh, rate limits, staff provisioning/revocation, backup/restore, and access to financial/customer data in the actual deployment. No production credentials or settings were inspected.

## Business logic and analytics

The application and migrations consistently model pending → confirmed → production → ready → completed, with allowed alternatives, deposit checks, full payment for completion, closed-order restrictions, and append-only payment/status history. Manual payments are not processed online. The order/payment retry caveats above and the same-tab payment recovery limit require operational training. No-show can be selected from order details for a ready order regardless of deadline; the Pickups page offers it only after the scheduled time. Decide with the bakery whether that difference is intended before enforcing a new policy.

BakeInsights uses separate paged order-created, payment-received and scheduled-pickup queries, avoiding a payment join that duplicates order counts. It uses New York dates, integer cents, explicitly labeled current outcomes and partial-current-day comparisons, and excludes cancelled/no-show orders for its stated eligible metrics. Zero denominators and empty datasets are covered by unit tests. Results are snapshots, not profit or recognized revenue; current prices/statuses can change historical cohort metrics. Confirm cutoff rules, previous-period comparison, overdue definitions, and whether scheduled workload should include future dates with the bakery. The reporting queries have the pagination and concurrent-snapshot limits above.

## Performance considerations

For a small bakery, the current design can be serviceable at low volume, but total history is transferred repeatedly for operational pages and client-side search. Analytics pages all selected records and performs server-side in-memory aggregation; each request also repeats authorization lookups. Monitor query counts, record sizes, latency and server memory with representative data before release. Existing migrations index order status/pickup and payment order ID; assess actual query plans before adding indexes for reporting dates. Do not infer a needed index from this review alone.

## Verification performed

- `npm run lint`, `npm run typecheck`, and `npm test` passed locally; the initial review run reported 69 tests in 19 files. Later runs are listed in the [test evidence](./TESTING.md).
- Default `npm run build` failed in this sandbox when Turbopack attempted to bind a port (`Operation not permitted`). `npm run build -- --webpack` passed after the fixes. A typecheck run concurrent with the build failed because Next.js was regenerating `.next` types; the sequential rerun passed.
- `npm audit --json`: zero reported vulnerabilities after a network-enabled registry request.
- Read-only browser checks in an existing staff session: Overview, Orders, Production, Pickups and Analytics navigation rendered; login page and new-order form were inspected without submitting. Analytics was checked for page-level horizontal overflow at phone/tablet viewport overrides. Prior user testing reported working status changes; this review did not repeat write operations. Full responsive/keyboard/screen-reader coverage, error states, and live non-staff tests were not completed.
- The owner's earlier report of 12 live integration groups is historical, not a test run by this review. No persistent integration suite, SQL seed, historical dataset insertion, remote SQL, or remote write was run.

## Deployment prerequisites

1. Confirm owner sign-off on workflows, daily-order metric, overdue/deposit/no-show rules, and recovery from uncertain writes; address the high and medium findings appropriate to actual staff use.
2. Provision an isolated production Supabase project, apply reviewed migrations through the authorized deployment process, provision individual staff accounts, verify RLS and RPC privileges with staff and non-staff accounts, and test backups and restore. Do not run the demo generator against production.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the appropriate Vercel environments; use no service-role/secret key in application code. Confirm a compatible runtime such as Node.js 24 and the intended production build on the deployment platform.
4. Verify deployed HTTPS, allowed auth redirect URLs, cookies/session refresh, sign-in/sign-out, rate limiting, error monitoring, and the same-origin checks using the real host. Arrange secure account offboarding and an incident/recovery process.
5. Run current lint, typecheck, tests, audit, production build and a separately authorized disposable-project integration suite. Obtain explicit approval before deployment.

## Manual end-to-end acceptance checklist

- [ ] In a disposable project, verify anonymous and non-staff page/API/RLS denial and staff access, including expired sessions and sign-out.
- [ ] Create an order with both an existing and a new fictional customer; search, edit, and verify validation and long text at phone/tablet/desktop widths.
- [ ] Follow the [durable order creation acceptance cases](./DEVELOPMENT.md#durable-order-creation) and test two staff editing the same order.
- [ ] Record partial/full payments, retry the same request, test overpayment, closed-order and concurrent-payment protection; inspect history and actor IDs.
- [ ] Exercise allowed/blocked production, ready, completion, cancellation and no-show transitions, including deposit and balance guards and confirmations.
- [ ] Compare overview, pickup and analytics values with known records around New York midnight and both DST changes; validate selected and prior periods with the owner.
- [ ] Verify keyboard-only navigation, visible focus, labels, zoom, screen reader announcements, empty/loading/error states and recovery from failed requests.
- [ ] Test the historical demo SQL and duplicate guard only in a disposable database if demo data is later approved; no automatic cleanup is provided.

## Reliability follow-up

Order editing now submits the exact `updated_at` obtained when the form was loaded; the API validates it and includes it in the same atomic update predicate. A nonmatching or missing row returns 409 and the form links to the latest order. The existing order-update trigger changes this value for order and status updates. Payment inserts do not change `orders.updated_at`: a concurrent payment alone does not trigger an edit conflict, but database payment/order constraints remain authoritative. No live database concurrency test was run.

**Durable creation recovery is implemented locally.** The original order can be found after refresh or navigation. Only its UUID persists in origin-, project-, and account-scoped storage. A missing lookup keeps the request unresolved. Explicit closure uses the creation lock to find the order or prevent a late submission from creating it. The additive migration rejects a different payload for a recorded ID and leaves legacy orders discoverable by their creator. The team reports successful application in the existing development database. Simulated PostgreSQL checks are recorded below. Live recovery under a lost response and concurrent sessions remains unverified. Payment recovery is still confined to same-tab session storage, which can contain payment reference and notes.

### Database permission hardening proposal

The foundation migration grants authenticated staff insert/update on customers, selected order columns, and insert on selected payment columns. Those operations can bypass application Zod validation. Direct customer insertion bypasses normalized-phone deduplication in `create_order_with_customer`; direct payment insertion bypasses `record_payment_once` retry checking. RLS still restricts these grants to staff, payments require `recorded_by = auth.uid()`, and database checks/triggers enforce positive amounts, balance, deposit, closed-status and transition rules. Staff direct order updates currently underpin edit and status APIs. A separately reviewed additive migration could move customer/order/payment mutations behind staff-checked RPCs with validated arguments, durable request fingerprints and conflict checks, then narrow direct grants; it must first replace and test each existing direct mutation path, and must not use a service-role key. The existing business table grants are unchanged. Migration 4 grants staff-checked execution of the closure RPC and restricts access to its receipt table.

A proposed daily-orders metric could count `orders.created_at` from the start of today's New York calendar day through the current instant, independently of pickup time. The owner must approve the definition and closed-order treatment before it is introduced.

Manual follow-up: in a disposable project, open the same order in two staff sessions; save in one and verify the other gets 409 and can review the latest record. Repeat with a status change, then with a payment: confirm the different version behavior and all payment guards. Separately test uncertain creation and payment recovery, sign-out/account changes and storage failure; do not treat the mocked route tests as database verification.

Follow-up verification: lint and typecheck passed; 72 unit/mocked-route tests passed, including the version predicate, stale response, missing version and closed-order rejection. `npm audit` reported zero vulnerabilities. The default Turbopack build was blocked by the sandbox's port-binding restriction; the Webpack production build passed. No browser, live database or persistent integration test was performed for this follow-up. The `updated_at` timestamp is not a dedicated monotonic version counter, so ordering/collision behavior and production concurrency need database testing.

The existing authenticated grants are: `SELECT` on `staff`, `customers`, `orders`, `payments`, and `status_history`; `INSERT, UPDATE` on all customer columns; order `INSERT` on `customer_id, cake_name, cake_size, servings, flavor, frosting, cake_message, design_notes, special_instructions, order_source, pickup_at, total_price, required_deposit, payment_deadline, created_by`; order `UPDATE` on the same fields except `created_by`, plus `status`; and payment `INSERT` on `order_id, amount, payment_method, reference, notes, received_at, recorded_by`. The application relies on direct order UPDATE for edit and status actions; creation uses `create_order_with_customer` and payments use `record_payment_once`. Narrowing order/payment/customer grants without replacing the edit/status paths and accounting for existing clients would break functionality; changes require a separately reviewed migration and integration test.

### Durable recovery verification

Lint, typecheck, all 81 tests, and the webpack production build passed. The default Turbopack build hit the sandbox's port-binding restriction. The npm dependency audit found zero vulnerabilities. The unit and mocked route tests cover scoped reservations, reload reads, unavailable or malformed storage, authorization, canonical retries, and conflict responses. Chrome verified ordinary form rendering, refresh, and reopening without submitting. A temporary PGlite PostgreSQL instance applied all migrations and checked identical replay, payload conflict, legacy recovery, request closure, atomic rollback, and role/receipt access using a simulated Supabase auth schema. Full browser lost-response acceptance, live Supabase behavior, and concurrent transactions across separate database sessions still need testing.
