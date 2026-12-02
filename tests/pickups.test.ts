import { describe, expect, it } from "vitest";
import { filterPickups, groupPickups, pickupAlerts, pickupEligibility, pickupMetrics, pickupPayment, type PickupOrder } from "@/lib/operations/pickups";

const now = new Date("2026-03-08T15:00:00Z");
function order(overrides: Partial<PickupOrder> = {}): PickupOrder {
  return { id: "1", order_number: 101, cake_name: "Chocolate cake", customer_name: { full_name: "Sample Customer", phone: "(212) 555-0100" }, pickup_at: "2026-03-08T16:00:00Z", payment_deadline: null, status: "ready", total_price: 100, required_deposit: 40, payments: [{ amount: 40 }] , ...overrides };
}
describe("pickup management", () => {
  it("computes active global counts and ready balances in cents, excluding closed orders", () => {
    const orders = [order(), order({ id: "2", status: "confirmed", pickup_at: "2026-03-08T14:00:00Z" }), ...(["completed", "cancelled", "no_show"] as const).map(status => order({ id: status, status, pickup_at: "2026-03-08T14:00:00Z" }))];
    expect(pickupMetrics(orders, now)).toEqual({ today: 2, ready: 1, overdue: 1, readyOutstanding: 6000 });
    expect(pickupMetrics([], now)).toEqual({ today: 0, ready: 0, overdue: 0, readyOutstanding: 0 });
    expect(pickupPayment(order({ payments: [{ amount: 20.25 }, { amount: 10.1 }] })).outstanding).toBe(6965);
  });
  it("filters today, future, overdue and completed with exact New York boundaries", () => {
    const orders = [order({ id: "previous", pickup_at: "2026-03-08T04:59:59Z" }), order({ id: "start", pickup_at: "2026-03-08T05:00:00Z" }), order({ id: "exact", pickup_at: now.toISOString() }), order({ id: "end", pickup_at: "2026-03-09T03:59:59Z" }), order({ id: "tomorrow", pickup_at: "2026-03-09T04:00:00Z" }), order({ id: "done", status: "completed" }), order({ id: "cancelled", status: "cancelled" }), order({ id: "no-show", status: "no_show" })];
    expect(filterPickups(orders, "today", "", now).map(o => o.id)).toEqual(["start", "exact", "end"]);
    expect(filterPickups(orders, "upcoming", "", now).map(o => o.id)).toEqual(["exact", "end", "tomorrow"]);
    expect(filterPickups(orders, "overdue", "", now).map(o => o.id)).toEqual(["previous", "start"]);
    expect(filterPickups(orders, "completed", "", now).map(o => o.id)).toEqual(["done"]);
    expect(filterPickups(orders, "all", "", now)).toHaveLength(5);
    const fall = [order({ id: "today", pickup_at: "2026-11-02T04:59:59Z" }), order({ id: "tomorrow", pickup_at: "2026-11-02T05:00:00Z" })];
    expect(filterPickups(fall, "today", "", new Date("2026-11-01T16:00:00Z")).map(o => o.id)).toEqual(["today"]);
  });
  it("sorts and groups by New York calendar date and searches names, phone, cake and number", () => {
    const list = [order({ id: "2", order_number: 202, cake_name: "Vanilla", customer_name: { full_name: "Another Person", phone: "718-555-0102" }, pickup_at: "2026-03-09T05:00:00Z" }), order()];
    expect(groupPickups(filterPickups(list, "all", "", now)).map(g => [g.date, g.items[0].id])).toEqual([["2026-03-08", "1"], ["2026-03-09", "2"]]);
    for (const search of [" SAMPLE ", "2125550100", "chocolate", "101"]) expect(filterPickups(list, "all", search, now).map(o => o.id)).toEqual(["1"]);
    expect(groupPickups([])).toEqual([]);
  });
  it("enforces readiness, paid balances and overdue no-show eligibility", () => {
    expect(pickupEligibility(order({ payments: [{ amount: 100 }] }), now)).toEqual({ canComplete: true, canNoShow: false });
    expect(pickupEligibility(order({ pickup_at: "2026-03-08T14:00:00Z" }), now)).toEqual({ canComplete: false, canNoShow: true });
    expect(pickupEligibility(order({ pickup_at: now.toISOString() }), now).canNoShow).toBe(false);
    expect(pickupEligibility(order({ status: "confirmed", payments: [{ amount: 100 }] }), now)).toEqual({ canComplete: false, canNoShow: false });
    expect(pickupEligibility(order({ pickup_at: "2026-03-08T14:00:00Z", payments: [{ amount: 10 }] }), now).canNoShow).toBe(false);
    expect(pickupEligibility(order({ status: "completed", payments: [{ amount: 100 }] }), now).canComplete).toBe(false);
  });
  it("reports proposed alerts without flagging completed orders", () => {
    expect(pickupAlerts(order({ status: "pending", pickup_at: "2026-03-08T14:00:00Z", payment_deadline: "2026-03-08T14:00:00Z", payments: [] }), now)).toEqual({ overdue: true, today: true, notReady: true, overdueDeposit: true });
    expect(pickupAlerts(order({ status: "completed" }), now)).toEqual({ overdue: false, today: false, notReady: false, overdueDeposit: false });
  });
});
