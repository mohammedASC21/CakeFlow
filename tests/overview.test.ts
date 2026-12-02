import { describe, expect, it } from "vitest";
import { activeOrders, attentionReasons, buildOverview, businessDateKey, operationalItem, type OperationalOrder } from "@/lib/operations/overview";

function order(overrides: Partial<OperationalOrder> = {}): OperationalOrder {
  return { id: "1", order_number: 1, cake_name: "Cake", customer_name: { full_name: "Example" }, pickup_at: "2026-03-08T16:00:00Z", payment_deadline: null, status: "pending", total_price: 100, required_deposit: 40, payments: [], ...overrides };
}
const now = new Date("2026-03-08T15:00:00Z");
describe("operational overview", () => {
  it("handles empty data and excludes every closed status from active metrics", () => {
    expect(buildOverview([], now)).toMatchObject({ pickups: [], upcoming: [], attention: [], outstanding: 0, ready: 0, inProduction: 0 });
    const closed = (["completed", "cancelled", "no_show"] as const).map((status, i) => order({ id: String(i), status }));
    expect(activeOrders(closed)).toHaveLength(0);
    expect(buildOverview(closed, now)).toMatchObject({ pickups: [], attention: [], outstanding: 0 });
  });
  it("counts New York today's active pickups, production and ready, and sums partial balances in cents", () => {
    const result = buildOverview([order({ payments: [{ amount: 25.25 }] }), order({ id: "2", status: "in_production", pickup_at: "2026-03-09T03:59:00Z", payments: [{ amount: 100 }] }), order({ id: "3", status: "ready", pickup_at: "2026-03-09T04:00:00Z" })], now);
    expect(result.pickups).toHaveLength(2);
    expect(result.inProduction).toBe(1); expect(result.ready).toBe(1); expect(result.outstanding).toBe(17475);
  });
  it("detects overdue pickup and unpaid deposit strictly after deadlines, combining reasons once", () => {
    const item = order({ pickup_at: "2026-03-08T14:00:00Z", payment_deadline: "2026-03-08T14:30:00Z", payments: [{ amount: 15 }] });
    const result = buildOverview([item], now);
    expect(result.attention).toHaveLength(1);
    expect(result.attention[0].remainingDeposit).toBe(2500);
    expect(result.attention[0].reasons.map(r => r.kind)).toEqual(["overdue_pickup", "overdue_deposit", "today_not_ready"]);
    expect(attentionReasons(operationalItem(order({ pickup_at: now.toISOString(), payment_deadline: now.toISOString(), payments: [{ amount: 40 }] })), now).map(r => r.kind)).toEqual(["today_not_ready"]);
    expect(attentionReasons(operationalItem(order({ status: "cancelled", pickup_at: "2026-03-07T12:00:00Z" })), now)).toEqual([]);
  });
  it("prioritizes overdue pickups, then overdue deposits, then today's unready orders", () => {
    const result = buildOverview([order({ id: "today" }), order({ id: "deposit", pickup_at: "2026-03-10T12:00:00Z", payment_deadline: "2026-03-08T14:00:00Z" }), order({ id: "pickup", pickup_at: "2026-03-07T12:00:00Z" })], now);
    expect(result.attention.map(i => i.order.id)).toEqual(["pickup", "deposit", "today"]);
  });
  it("includes tomorrow through the seventh calendar day, excluding today and day eight across spring DST", () => {
    const result = buildOverview([order({ id: "today", pickup_at: "2026-03-09T03:59:59Z" }), order({ id: "tomorrow", pickup_at: "2026-03-09T04:00:00Z" }), order({ id: "seventh", pickup_at: "2026-03-16T03:59:59Z" }), order({ id: "eighth", pickup_at: "2026-03-16T04:00:00Z" })], now);
    expect(result.upcoming.map(i => i.order.id)).toEqual(["tomorrow", "seventh"]);
  });
  it("uses New York dates across both daylight-saving changes", () => {
    expect(businessDateKey("2026-03-08T04:59:59Z")).toBe("2026-03-07");
    expect(businessDateKey("2026-03-08T05:00:00Z")).toBe("2026-03-08");
    expect(businessDateKey("2026-11-02T04:59:59Z")).toBe("2026-11-01");
    expect(businessDateKey("2026-11-02T05:00:00Z")).toBe("2026-11-02");
    const result = buildOverview([order({ pickup_at: "2026-11-09T04:59:59Z" }), order({ id: "outside", pickup_at: "2026-11-09T05:00:00Z" })], new Date("2026-11-01T16:00:00Z"));
    expect(result.upcoming.map(i => i.order.id)).toEqual(["1"]);
  });
});
