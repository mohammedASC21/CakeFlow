import { describe, expect, it } from "vitest";
import { filterProduction, groupProduction, pickupIndicators, productionNextStatus, waitingForProduction, type ProductionOrder } from "@/lib/operations/production";

const now = new Date("2026-03-08T15:00:00Z");
function order(overrides: Partial<ProductionOrder> = {}): ProductionOrder {
  return { id: "1", order_number: 101, cake_name: "Chocolate cake", customer_name: { full_name: "Sample Customer" }, cake_size: "8 inch", flavor: "Chocolate", frosting: null, servings: null, cake_message: null, design_notes: null, special_instructions: null, pickup_at: "2026-03-08T16:00:00Z", payment_deadline: null, status: "confirmed", total_price: 100, required_deposit: 40, payments: [{ amount: 40 }], ...overrides };
}
describe("production board", () => {
  it("groups eligible statuses, excludes unconfirmed and closed orders, and sorts by pickup instant", () => {
    const groups = groupProduction([order({ id: "late", pickup_at: "2026-03-09T12:00:00Z" }), order({ id: "early", pickup_at: "2026-03-07T12:00:00Z" }), ...(["pending", "awaiting_payment", "completed", "cancelled", "no_show", "in_production", "ready"] as const).map(status => order({ id: status, status }))]);
    expect(groups.confirmed.map(o => o.id)).toEqual(["early", "late"]);
    expect(groups.in_production.map(o => o.id)).toEqual(["in_production"]);
    expect(groups.ready.map(o => o.id)).toEqual(["ready"]);
    expect(groupProduction([])).toEqual({ confirmed: [], in_production: [], ready: [] });
  });
  it("detects overdue and today independently and marks today not ready", () => {
    expect(pickupIndicators(order({ pickup_at: "2026-03-08T14:00:00Z" }), now)).toEqual({ overdue: true, today: true, notReadyToday: true, upcoming: false });
    expect(pickupIndicators(order({ status: "ready", pickup_at: now.toISOString() }), now)).toEqual({ overdue: false, today: true, notReadyToday: false, upcoming: false });
    expect(pickupIndicators(order({ pickup_at: "2026-03-09T04:00:00Z" }), now).upcoming).toBe(true);
  });
  it("filters by New York calendar days and excludes overdue from the next-seven window", () => {
    const orders = [order({ id: "yesterday", pickup_at: "2026-03-08T04:59:59Z" }), order({ id: "overdue-today", pickup_at: "2026-03-08T14:00:00Z" }), order({ id: "today", pickup_at: "2026-03-09T03:59:59Z" }), order({ id: "seventh", pickup_at: "2026-03-16T03:59:59Z" }), order({ id: "eighth", pickup_at: "2026-03-16T04:00:00Z" })];
    expect(filterProduction(orders, "", "today", now).map(o => o.id)).toEqual(["overdue-today", "today"]);
    expect(filterProduction(orders, "", "overdue", now).map(o => o.id)).toEqual(["yesterday", "overdue-today"]);
    expect(filterProduction(orders, "", "next_seven", now).map(o => o.id)).toEqual(["today", "seventh"]);
    const fall = [order({ id: "last", pickup_at: "2026-11-09T04:59:59Z" }), order({ id: "out", pickup_at: "2026-11-09T05:00:00Z" })];
    expect(filterProduction(fall, "", "next_seven", new Date("2026-11-01T16:00:00Z")).map(o => o.id)).toEqual(["last"]);
  });
  it("searches cake, customer, and order number without case sensitivity", () => {
    const orders = [order(), order({ id: "2", order_number: 202, cake_name: "Vanilla", customer_name: { full_name: "Another Person" } })];
    expect(filterProduction(orders, "  CHOCOLATE ", "all", now).map(o => o.id)).toEqual(["1"]);
    expect(filterProduction(orders, "person", "all", now).map(o => o.id)).toEqual(["2"]);
    expect(filterProduction(orders, "202", "all", now).map(o => o.id)).toEqual(["2"]);
  });
  it("only offers allowed production transitions when the deposit is met", () => {
    expect(productionNextStatus(order())).toBe("in_production");
    expect(productionNextStatus(order({ status: "in_production" }))).toBe("ready");
    for (const status of ["pending", "awaiting_payment", "ready", "completed", "cancelled", "no_show"] as const) expect(productionNextStatus(order({ status }))).toBeNull();
    expect(productionNextStatus(order({ payments: [{ amount: 39.99 }] }))).toBeNull();
    expect(productionNextStatus(order({ required_deposit: 0, payments: [] }))).toBe("in_production");
  });
  it("lists only unconfirmed orders with remaining deposits", () => {
    const waiting = waitingForProduction([order({ status: "pending", payments: [{ amount: 10 }] }), order({ id: "2", status: "awaiting_payment", required_deposit: 0, payments: [] }), order({ id: "3", status: "confirmed" })]);
    expect(waiting.map(i => i.remainingDeposit)).toEqual([3000, 0]);
  });
});
