# CakeFlow staff guide

Sign in with an individually provisioned staff account. For local setup, see [Development](./DEVELOPMENT.md#local-setup). Pickup times, payment deadlines, and reporting periods use New York time.

| Page | Typical use |
|---|---|
| Overview | Check pickups due today, work in progress, ready orders, outstanding balances, and alerts. |
| Orders | Search for an order or create one using an existing or new customer. Open order details to edit or record a payment. |
| Production | Review confirmed cakes to prepare, then mark work in production or ready as appropriate. |
| Pickups | Find upcoming or overdue pickups and review the customer's remaining balance. |
| Analytics | Choose a period and review recorded payments, order outcomes, product demand, and pickup workload. |

## Handle an order

1. Select **New order** and look for an existing customer before adding a new one. Enter the cake details, pickup time, price, and required deposit.
2. Record a payment only after it has been received. CakeFlow keeps a record of the payment. Use the order's payment history and outstanding balance to reconcile it.
3. Confirm the order once the deposit requirement is met. Start production and mark the cake ready when preparation is complete.
4. At collection, check the balance and record any remaining payment. Mark the order completed once it is ready and fully paid. Closed orders are read-only.

## Handle an uncertain response

- **New order:** Reopen **New order** in the same browser and staff account, then select **Check for order**. If it is found, open the original order. If it is missing, the request may still be processing. Check again or use **Close unresolved request** before creating a replacement. If the request closes without creating an order, enter the details again.
- **Order edit:** If another change was saved first, open the latest order and review it before editing again.
- **Payment:** Retry the original payment from the same tab. If the tab's recovery information is unavailable, inspect the payment history before recording the payment again.

See [Release review](./RELEASE_REVIEW.md) for the remaining operational assumptions and acceptance checks.
