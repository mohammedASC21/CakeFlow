import { describe, expect, it } from "vitest";
import { canTransition, depositReceived, paymentSummary } from "../src/lib/business/orders";
import { orderSchema, paymentSchema } from "../src/lib/validation/orders";

describe("payments", () => {
  it("sums integer cents and computes the outstanding balance", () => {
    expect(paymentSummary(10000, [1050, 2000])).toEqual({ paid: 3050, outstanding: 6950 });
    expect(paymentSummary(10000, []).outstanding).toBe(10000);
    expect(paymentSummary(10000, [10000]).outstanding).toBe(0);
    expect(() => paymentSummary(100, [-1])).toThrow();
    expect(() => paymentSummary(100, [0.1])).toThrow();
  });
  it("requires the full deposit", () => {
    expect(depositReceived(3000, 2999)).toBe(false);
    expect(depositReceived(3000, 3000)).toBe(true);
  });
});
describe("status transitions", () => {
  it("requires the deposit before confirming from pending or awaiting payment", () => {
    for (const from of ["pending", "awaiting_payment"] as const) {
      expect(canTransition(from, "confirmed", 0, 3000, 10000)).toBe(false);
      expect(canTransition(from, "confirmed", 2999, 3000, 10000)).toBe(false);
      expect(canTransition(from, "confirmed", 3000, 3000, 10000)).toBe(true);
      expect(canTransition(from, "confirmed", 0, 0, 10000)).toBe(true);
    }
  });
  it("requires the deposit to start production", () => {
    expect(canTransition("confirmed", "in_production", 2999, 3000, 10000)).toBe(false);
    expect(canTransition("confirmed", "in_production", 3000, 3000, 10000)).toBe(true);
  });
  it("requires full payment for completion and rejects skipped or terminal transitions", () => {
    expect(canTransition("ready", "completed", 9999, 3000, 10000)).toBe(false);
    expect(canTransition("ready", "completed", 10000, 3000, 10000)).toBe(true);
    expect(canTransition("pending", "ready", 10000, 3000, 10000)).toBe(false);
    expect(canTransition("cancelled", "pending", 0, 0, 10000)).toBe(false);
  });
});
it("validates decimal amounts and deposits", () => {
  const order = { customer_id: "00000000-0000-4000-8000-000000000000", cake_name: "Cake", cake_size: "8 inch", flavor: "Vanilla", order_source: "phone", pickup_at: "2026-12-02T12:00:00-05:00", total_price: "100.00", required_deposit: "100.01" };
  expect(orderSchema.safeParse(order).success).toBe(false);
  expect(orderSchema.safeParse({ ...order, required_deposit: "30.00" }).success).toBe(true);
  expect(paymentSchema.safeParse({ order_id: order.customer_id, amount: "0.00", payment_method: "cash" }).success).toBe(false);
});
