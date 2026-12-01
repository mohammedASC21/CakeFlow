# Development

## Setup

1. Install a supported Node.js version (Next.js requires Node.js 20.9 or newer) and npm.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to your Supabase project's URL and publishable key. Never commit local environment files or secret keys.
4. Run `npm run dev` and open http://localhost:3000.

The app can be built without Supabase credentials, but accessing the workspace and signing in require a configured project. The database migration must be applied separately.

## Checks

- `npm run lint` checks ESLint.
- `npm run typecheck` checks TypeScript.
- `npm run build` creates a production build.
- `npm test` runs Vitest unit tests.

## Structure

- `src/app/` contains the App Router layout, routes, and global design tokens. Add route handlers here when needed.
- `src/components/layout/` contains the shared shell and placeholder UI; `src/components/ui/` is reserved for shadcn/ui components.
- `src/lib/supabase/` contains browser and server database client factories.
- `src/lib/validation/` is for shared Zod schemas; `src/lib/business/` is for domain rules.
- `src/lib/utils.ts` contains shared UI helpers; `tests/` is for tests.
- `components.json` configures shadcn/ui and `@/*` maps to `src/*`.

## Database setup (development project)

The SQL in `supabase/migrations/20261201000000_database_foundation.sql` has not been applied automatically. Use a dedicated Supabase development project; do not put demonstration records into a production database. In the Supabase dashboard:

1. Open **SQL Editor**, paste the entire migration, and run it once. Check the output for errors. For later changes, add a new migration instead of rerunning this one. The SQL Editor runs with administrative privileges, so restrict who can use it.
2. Under **Authentication → Users**, provision a staff user using your normal secure Supabase workflow. Copy that user's UUID. In SQL Editor, replace the placeholders and run the following as an administrator:

   ```sql
   insert into public.staff (user_id, display_name)
   values ('USER_UUID_HERE'::uuid, 'Demo staff');
   ```

   The `staff` table is the allowlist. Application users cannot add or change staff membership; only an administrator with privileged database access can provision or remove staff. A staff member referenced by records cannot be deleted until those references are handled.
3. For fictional demonstration data, open `supabase/seed.sql`. In one SQL Editor execution, uncomment its `set_config` line and replace the placeholder with the provisioned demo staff UUID, then run the whole file. It creates nine fictional customers and thirteen orders with relative dates, statuses and payments. It is **not idempotent**: each run adds another set. Never use real credentials or real customer data in this file.
4. Set the two values in `.env.local` as described above. Verify the project URL and publishable key in Supabase project settings. Sign in at `/login` using the provisioned staff account. A publishable key alone is not a staff session; follow the verification procedure below to test sample data access. Do not use a service-role/secret key in application code.

The SQL stores instants as `timestamptz`; convert local pickup input using `America/New_York` (including daylight-saving rules), and display dates in that timezone. Payment amounts are exact PostgreSQL `numeric(10,2)` values; use integer cents or decimal strings for application calculations rather than floating-point arithmetic. The generated-style TypeScript types represent PostgREST numeric values as numbers; regenerate types after migration changes and avoid arithmetic on those values without conversion.

## Order and payment rules

New orders start in `pending`. Allowed transitions are:

| From | To |
| --- | --- |
| pending | awaiting_payment, confirmed, cancelled |
| awaiting_payment | confirmed, cancelled |
| confirmed | in_production, cancelled |
| in_production | ready, cancelled |
| ready | completed, cancelled, no_show |
| completed, cancelled, no_show | none |

Confirmation requires recorded payments at least equal to the required deposit; a zero deposit can be confirmed without payment. The same requirement applies while the order is confirmed, in production, ready, completed, or no-show, including when its deposit changes. Completion additionally requires the full price. Payments are manually verified by staff before entry; the system does not process payments. Payment records are append-only and cannot exceed the outstanding balance; correcting a mistaken payment or reopening a closed order requires a future audited correction workflow. The order validation trigger rejects all edits to closed orders, including edits attempted by administrators through ordinary SQL. Do not modify these records directly in production. Changes to price or deposit are checked against existing payments and the current status. All payment inserts and order updates serialize on the order row; status changes and the initial status are recorded automatically. Customer and order deletes are not granted to the application. There is no cached balance: sum payment records for the paid amount.

## Reproducible security and rule verification

Run these checks only in a disposable development project, after applying the migration and seed. Use two actual test Auth users: one in `staff` and another absent from it. Test through the Supabase Data API with the publishable key and each user's own signed-in JWT (and once without a JWT), not the SQL Editor's administrator identity or a service-role key. Use a REST client or a temporary local script; never commit JWTs. Check HTTP response status **and** returned rows, as RLS may filter reads to an empty array.

1. For anonymous and non-staff sessions, attempt SELECT and INSERT on `customers`, `orders`, `payments`, `status_history`, and `staff`. Confirm no rows are visible and no write succeeds. For a staff session, confirm SELECT returns demo rows, and a customer insert succeeds. Attempt to insert/update/delete `staff` as staff and confirm denial.
2. With staff credentials, create a new `pending` order with total 100.00 and required deposit 30.00, setting `created_by` to the current user's UUID. Attempt an insert with a different creator, an explicit non-pending status, or an explicit order number; each must fail. Save its ID. Attempt `confirmed` with no payment; it must fail with no history entry. Move to `awaiting_payment`, record a manually verified payment of 29.99, and retry confirmation; it must still fail. Add 0.01 and confirm successfully. Separately create an order with a zero required deposit and confirm it with no payment. Attempt to skip directly from `pending` to `ready`; it must fail.
3. For the 100.00 order, move from `confirmed` to `in_production`, then `ready`. Attempt `completed`; it must fail. Add 70.00 and complete; it must succeed. Query `status_history` and confirm one initial entry and one entry per successful transition, with the staff UUID; direct history insertion and payment update/delete must fail. Attempt a payment with another `recorded_by` and an overpayment on another open order; both must fail.
4. On another partially paid order, try reducing `total_price` below its paid amount and, after confirmation, increasing `required_deposit` above the paid amount. Both must fail. For each of `completed`, `cancelled`, and `no_show`, attempt to change a non-status field such as `cake_name`, and attempt a status change; all must fail without changing the order or adding history. Verify an open order's permitted fields can still be edited. Confirm a non-staff JWT cannot mutate any of these records.
5. To exercise concurrency, use two separate staff sessions to submit payments simultaneously against an open order with 10.00 outstanding, each for 10.00. At most one must succeed; the sum must not exceed the total. In another run, race a payment against a status or price update and confirm the committed result satisfies the same deposit and balance rules. These are integration checks and should be repeated after database changes.

SQL Editor administrators bypass RLS, so running ordinary SELECTs there does not demonstrate API isolation. Privileged administrators can also bypass application grants; keep their access tightly controlled.

## Authentication and access verification

The Next.js proxy refreshes Supabase cookies and checks server-verified identity and staff membership on workspace and API requests. The workspace layout repeats the check. `getStaffAccess` in `src/lib/auth/authorization.ts` is reusable for route handlers and server actions: call it with the server client and handle unauthenticated, forbidden, and unavailable results before accessing data. Do this inside every future API handler and server action as defense in depth; do not trust proxy checks alone or use a service-role key. RLS remains the data-layer boundary. The proxy excludes Next.js static/image resources and the favicon; do not add protected handlers under excluded paths. Login is the only public application route.

In a local development project with the existing provisioned staff account and a separate Auth user who is not in `staff`:

1. Run `npm run dev`. In a private browser window visit `/orders`, `/production`, and `/pickups` directly while signed out; each should redirect to `/login` with no sidebar or workspace data.
2. Submit blank fields, an invalid email, and incorrect credentials; verify clear errors. Check that the password toggle works and the submit button indicates loading. Sign in as staff and confirm the Overview page and staff display name appear. Reload the page and open another workspace route to check session persistence.
3. Sign out, then revisit a protected URL; confirm it redirects to login. Sign in as the non-staff user and confirm access is denied. Also test an already authenticated non-staff session by visiting a protected URL directly.
4. To verify sample orders, in a temporary local script using `@supabase/supabase-js`, create a client with the project URL and **publishable** key from your local environment. Sign in with the staff test account using `auth.signInWithPassword`, then call `.from("orders").select("id, cake_name, status").limit(5)` and confirm fictional rows are returned without errors. Sign out, sign in as the non-staff test user, and repeat: RLS should return no rows or deny access. Repeat while signed out. Never print, commit, or share passwords, tokens, or environment values; delete the temporary script afterward. Do not use the SQL Editor administrator session or a service-role key for this test.

A direct API request to a protected `/api/...` route should return 401 when signed out and 403 for a non-staff session; implement a disposable local route that calls `getStaffAccess` if testing this before an API exists, then remove it. A Supabase outage or failed staff lookup must deny access rather than grant it.

## Order management setup and checks

The initial migration has already been applied in the existing development project. Before creating orders with the new interface, an administrator must review and apply **only** `supabase/migrations/20261202000000_create_order_atomically.sql` in the Supabase SQL Editor. This change has not been applied by the application. It installs a staff-checked database function that creates the customer and order together, serializes matching phone-number checks, and accepts a client-generated order UUID so a retry after an uncertain response returns the original order. It uses the signed-in user as creator. Existing customer selection does not change the customer's contact information. The function prevents duplicates among concurrent creations through this function; direct customer inserts outside it do not share its lock. Review any existing duplicates before use.

The orders list reads records with the signed-in staff client and calculates balances from payment rows. Its outstanding summary covers active orders; closed orders remain visible in the list and retain their individual balances. Mutations use authenticated route handlers and RLS; the database triggers remain authoritative for status, closed-order and payment rules. Staff can record payments already received; the app does not process or transfer money. Monetary calculations use cents. Pickup and deadline fields use `America/New_York`; nonexistent spring-forward and ambiguous fall-back local times are rejected with a prompt to choose another time. Existing order dates within a repeated hour must be changed to an unambiguous time to save an edit.

After applying the migration in a disposable development project, sign in as staff and manually verify:

1. Load `/orders` and compare sample order counts, balances, customer names and New York pickup times with the database. Try name, phone, cake, and order-number search, each status filter, each sort, clear filters, and empty results. Check desktop and mobile widths.
2. Create an order for an existing customer and then one with a fictional new customer. Verify each starts pending, links to the correct customer, and records the signed-in staff creator. Try the same new customer's phone again; select the existing customer instead. Simulate an interrupted response and retry the same form; only one order and customer should result. Confirm an invalid order does not leave a customer behind.
3. Open an order, check payment totals and status history against database records, edit its fields and customer, and reload to verify persistence. Check invalid UUIDs and nonexistent IDs. Test a New York spring DST gap and fall overlap; both should be rejected, while valid winter and summer times should round-trip.
4. Check confirmation below and at the required deposit, including a zero deposit; check completion before and after full payment using pre-existing test payment records. Try direct API calls that bypass the disabled UI and confirm the database rejects invalid transitions, edits to closed orders, and invalid price/deposit changes. Confirm a status changed concurrently produces a refresh error rather than overwriting it.
5. With signed-out and non-staff sessions, attempt reads and POST/PATCH mutations including direct API calls; confirm no order data or mutations are available. Verify staff access with the normal publishable key and JWT, never an administrator or service-role key.

No live integration test is implied by the automated unit tests. Apply no migration to a remote project without the project owner's approval.

## Recording payments

The existing project has the earlier migrations applied. Before using **Record payment**, an administrator must review and apply `supabase/migrations/20261203000000_record_payment_idempotently.sql` in the Supabase SQL Editor. Do not rerun the earlier migrations. The new staff-checked function uses a payment UUID as the idempotency key, verifies that retries have identical details and the same staff actor, and invokes the existing payment trigger for order locking, closed-order checks, and overpayment prevention. It does not change order status. The original application-level payment insert grant and database policies remain unchanged.

The browser keeps an unresolved payment request in session storage for that order. After a network failure or an uncertain server response, retry the same request in the same tab, including after a reload. Do not clear browser storage, switch tabs or devices, or create a new payment until the payment history has been checked: those actions cannot recover that tab's request ID. If a request cannot be recovered, ask an administrator to inspect the payment history before submitting again. The server rejects an idempotency key reused with different details; the database remains authoritative if the balance or status changed concurrently.

To verify in a disposable development project with fictional orders, after applying the new migration:

1. As staff, open an unpaid pending order with a nonzero deposit. Confirm the deposit remainder, unpaid status, progress bar and disabled confirmation. Record a partial payment with a method, a New York received time, and fictional reference and notes; verify the history and summary update without a browser refresh and status does not change automatically.
2. Use **Remaining deposit** and record it. Confirm that confirmation is enabled but still requires staff to select it. On another zero-deposit order, confirm the action is already enabled. Use **Full balance** and verify the fully paid summary; completion becomes available only once the order reaches ready. Confirm the terminal-action dialog can be cancelled and accepted.
3. Try zero, negative, invalid and excessive amounts. Confirm the form or database rejects them. Test a closed order and direct authenticated API requests against it; no new payment should be recorded. Test anonymous and non-staff requests and cross-origin requests; all must be denied.
4. In browser developer tools, interrupt a payment response after submission. Reload the same tab, retry the saved request, and confirm there is exactly one payment row. Repeat the same ID and payload concurrently from a test client; both successful responses must refer to the same row. Reuse the ID with changed data or a different staff actor and verify rejection. Race two distinct IDs against the same remaining balance and verify that committed payments never exceed the order total. Use only fictional data and avoid printing credentials.

The automated tests mock the API and do not execute the SQL function or establish live RLS, locking, retry, or concurrency behavior; those checks require the disposable database procedure above.

## Supabase integration test runner

Run this only against a **disposable development project** with all three migrations applied. The runner performs real writes and creates **persistent fictional customers, orders, payments, and status history**; it does not clean up after itself. Existing demo records are not used as mutation targets. The output includes a unique run marker and created order IDs so an administrator can identify the records for later cleanup. Even an interrupted or failed run can leave records behind. Deleting records may require privileged administrative access and careful handling of foreign keys and append-only history; never run cleanup against production or unrelated records.

1. Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the existing `.env.local`. Only a publishable key or legacy `anon` JWT is accepted; do not use a secret or service-role key.
2. Have two distinct provisioned test accounts ready: one listed in `public.staff` and one absent from that table. The script verifies these conditions with the staff session. It does not create accounts or alter membership. Use an interactive terminal, not a CI log, shell command argument, or piped input for credentials.
3. From the repository root run exactly:

   ```sh
   npm run test:integration
   ```

4. Check the displayed project origin carefully. To authorize **real writes**, type the exact confirmation requested, `RUN <host>` (including the displayed port if any), then enter each account email and password. Password input is hidden and is not written to files; access tokens are not printed or stored by the runner. A mismatched confirmation exits before any network requests. The prompt is required for local and remote projects alike.
5. Review the PASS/FAIL summary and nonzero exit status on failure. Security checks use the publishable key with anonymous, non-staff and staff clients. The runner tests RLS read access and forbidden mutations/RPCs, rollback and retry behavior, deposit and completion rules, overpayments, concurrent payments, status history, and append-only restrictions. Database error checks distinguish expected rule and permission rejections from unrelated failures. Some lifecycle checks depend on earlier setup; if setup fails, later dependent checks stop and are not reported as passing.

The tests exercise the database API and RPCs directly, not the Next.js UI, proxy, or route handlers. Authentication requests use the project's actual Auth service and can be subject to rate limits. Concurrency testing makes a real simultaneous pair of requests, but one run cannot prove every possible schedule or isolation level. The runner does not create passwords or test accounts and does not apply migrations. Never assume a run passed unless its summary shows zero failures and it exits successfully.
