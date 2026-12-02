# CakeFlow architecture

CakeFlow is a staff workspace built with Next.js App Router, React, TypeScript, Tailwind CSS, and Supabase. Overview, Orders, Production, Pickups, and BakeInsights share the authenticated workspace. The sign-in page is public.

## Authentication and request flow

1. Staff sign in with Supabase Auth. The Next.js proxy refreshes cookies and checks the staff allowlist, and the workspace layout verifies access.
2. Server reads and protected mutation handlers verify staff access independently. Mutations use same-origin checks and server-side validation. Clients use the project's publishable key with ordinary user sessions.
3. PostgreSQL row-level security (RLS), constraints, and triggers enforce access and order lifecycle rules. The database also records status changes and checks payment amounts and outstanding balances.

## Database

| Public table | Role |
|---|---|
| `staff` | Connects authorized Supabase Auth users to workspace identities. |
| `customers` | Stores customer and contact details for authorized staff. |
| `orders` | Stores cake specifications, pickup time, pricing, deposit, and current status. |
| `payments` | Records payments staff have already received. Entries are append-only. |
| `status_history` | Records status changes and the responsible staff identity. |
| `order_creation_requests` | Stores restricted request receipts for idempotency and prevents closed requests from creating orders later. |

[Development](./DEVELOPMENT.md#setting-up-a-fresh-database) lists the four migrations in application order. The team reports all four are applied to the existing development database.

Atomic creation uses `create_order_with_customer` to write the order, any new customer, and the request receipt in one transaction. Exact retries return the original order. If a result is uncertain, the browser stores only a scoped request UUID, and the creator can look up the result after refresh. Closing an unresolved request and creating an order share a database lock. Order edits use the loaded `updated_at` value in the update predicate to reject stale changes. Payment recording uses a separate idempotent database function and retains same-tab recovery.

## Operational pages and analytics

- **Overview** summarizes scheduled pickups, work in progress, ready orders, active balances, and alerts.
- **Orders** supports searching, filtering, customer selection or creation, order edits, payment recording, and history.
- **Production** groups active orders by preparation status and displays scheduling and deposit information.
- **Pickups** displays timing, readiness, and balances. Completion requires a fully paid order.
- **BakeInsights** queries orders, payment receipts, and pickup dates separately and aggregates them on the server. Charts receive aggregate values. Reporting uses New York calendar boundaries. Current outcome counts are based on the selected order cohort and recorded receipts describe money tracked inside CakeFlow.

The historical fictional dataset generator prepares and validates sample data offline. It is a separate tool from the application, and database population is deferred. See [Development](./DEVELOPMENT.md#fictional-historical-demonstration-dataset) and [Release review](./RELEASE_REVIEW.md) for operational and performance limits.
