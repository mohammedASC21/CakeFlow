import { describe, expect, it } from "vitest";
import { orderInputSchema, editOrderInput, createOrderInput } from "../src/lib/validation/order-input";
import { localInput, localToInstant } from "../src/lib/orders/dates";
import { decimal, toCents } from "../src/lib/orders/money";
import { isClosed } from "../src/lib/orders/status";
const valid = { cake_name: "Cake", cake_size: "8 inch", servings: "12", flavor: "Vanilla", frosting: "", cake_message: "", design_notes: "", special_instructions: "", order_source: "phone", pickup_at: "2026-06-01T14:00", total_price: "100.00", required_deposit: "30.00", payment_deadline: "" };
const id = "00000000-0000-4000-8000-000000000000";
describe("order inputs", () => {
  it("validates creation, deposit limits, and customer requirements", () => {
    expect(createOrderInput.safeParse({ requestId: id, customer: { mode: "new", full_name: "Ada", phone: "202-555-0101", email: "" }, order: valid }).success).toBe(true);
    expect(orderInputSchema.safeParse({ ...valid, required_deposit: "100.01" }).success).toBe(false);
    expect(orderInputSchema.safeParse({ ...valid, total_price: "bad" }).success).toBe(false);
    expect(createOrderInput.safeParse({ requestId: id, customer: { mode: "existing", id: "" }, order: valid }).success).toBe(false);
    expect(editOrderInput.safeParse(valid).success).toBe(false);
    expect(editOrderInput.safeParse({ ...valid, customer_id: id, expected_updated_at: "2026-06-01T18:00:00Z" }).success).toBe(true);
  });
  it("identifies closed statuses", () => { expect(isClosed("completed")).toBe(true); expect(isClosed("cancelled")).toBe(true); expect(isClosed("no_show")).toBe(true); expect(isClosed("ready")).toBe(false); });
});
describe("money and New York time", () => {
  it("converts decimal amounts exactly", () => { expect(toCents("123.04")).toBe(12304); expect(decimal(12304)).toBe("123.04"); expect(() => toCents("1.001")).toThrow(); });
  it("handles daylight-saving offsets and rejects gaps and repeated times", () => {
    expect(localToInstant("2026-01-15T14:00")).toBe("2026-01-15T19:00:00.000Z");
    expect(localToInstant("2026-06-15T14:00")).toBe("2026-06-15T18:00:00.000Z");
    expect(localInput("2026-06-15T18:00:00.000Z")).toBe("2026-06-15T14:00");
    expect(() => localToInstant("2026-03-08T02:30")).toThrow();
    expect(() => localToInstant("2026-11-01T01:30")).toThrow();
  });
});
