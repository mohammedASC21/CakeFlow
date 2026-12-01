import { describe, expect, it } from "vitest";
import { paymentDetails } from "../src/lib/orders/summary";
import { paymentInputSchema } from "../src/lib/validation/payment-input";
import { canTransition } from "../src/lib/business/orders";

const id = "00000000-0000-4000-8000-000000000001";
const input = { requestId: id, order_id: id, amount: "30.00", payment_method: "cash", received_at: "2026-06-01T14:00", reference: "", notes: "" };
describe("payment summary", () => {
  it("calculates unpaid, partial and full balances and deposits in cents", () => {
    expect(paymentDetails(10000, 3000, [])).toMatchObject({ status: "unpaid", paid: 0, remainingDeposit: 3000, outstanding: 10000, depositReceived: false, progress: 0 });
    expect(paymentDetails(10000, 3000, [1000, 2000])).toMatchObject({ status: "partially_paid", paid: 3000, remainingDeposit: 0, outstanding: 7000, depositReceived: true, progress: 30 });
    expect(paymentDetails(10000, 3000, [3000, 7000])).toMatchObject({ status: "fully_paid", outstanding: 0, progress: 100 });
    expect(paymentDetails(0, 0, [])).toMatchObject({ status: "fully_paid", depositReceived: true, progress: 100 });
  });
  it("enables transitions only after the correct payments and never reopens closed orders", () => {
    expect(canTransition("pending", "confirmed", 2999, 3000, 10000)).toBe(false);
    expect(canTransition("pending", "confirmed", 3000, 3000, 10000)).toBe(true);
    expect(canTransition("pending", "confirmed", 0, 0, 10000)).toBe(true);
    expect(canTransition("ready", "completed", 9999, 3000, 10000)).toBe(false);
    expect(canTransition("ready", "completed", 10000, 3000, 10000)).toBe(true);
    for (const status of ["cancelled", "completed", "no_show"] as const) expect(canTransition(status, "confirmed", 10000, 3000, 10000)).toBe(false);
  });
});
describe("payment input", () => {
  it("validates amount, method, id and New York date", () => {
    expect(paymentInputSchema.safeParse(input).success).toBe(true);
    for (const amount of ["0", "-1", "1.001", "abc", "100000000.00"]) expect(paymentInputSchema.safeParse({ ...input, amount }).success).toBe(false);
    expect(paymentInputSchema.safeParse({ ...input, requestId: "bad" }).success).toBe(false);
    expect(paymentInputSchema.safeParse({ ...input, payment_method: "bitcoin" }).success).toBe(false);
    expect(paymentInputSchema.safeParse({ ...input, received_at: "2026-03-08T02:30" }).success).toBe(false);
  });
});
