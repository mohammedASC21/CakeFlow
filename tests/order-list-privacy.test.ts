import { expect, it } from "vitest";
import type { LoadedOrder } from "../src/lib/orders/queries";
import { toOrderListItem } from "../src/lib/orders/list-view";
it("sends only fields needed by the order list to the browser", () => {
  const order = { id: "order", order_number: 7, cake_name: "Cake", pickup_at: "2026-01-01T00:00:00Z", created_at: "2025-01-01T00:00:00Z", status: "pending", total_price: 100, customer_name: { full_name: "Sample", phone: "212-555-0100", email: "private@example.com" }, payments: [{ amount: 25, notes: "private payment note", reference: "private reference" }], status_history: [{ new_status: "pending" }], special_instructions: "private instructions" } as unknown as LoadedOrder;
  const result = toOrderListItem(order);
  expect(result.customer_name).toEqual({ full_name: "Sample", phone: "212-555-0100" });
  expect(result.payments).toEqual([{ amount: 25 }]);
  expect(result).not.toHaveProperty("status_history"); expect(result).not.toHaveProperty("special_instructions");
});

it("does not send payment history or customer contact data into the edit form", async () => {
  const { toEditableOrder } = await import("../src/lib/orders/list-view");
  const result = toEditableOrder({ id: "order", customer_id: "customer", cake_name: "Cake", customer_name: { email: "private@example.com" }, payments: [{ reference: "private" }], status_history: [{}] } as unknown as LoadedOrder);
  expect(result).not.toHaveProperty("customer_name"); expect(result).not.toHaveProperty("payments"); expect(result).not.toHaveProperty("status_history");
});
