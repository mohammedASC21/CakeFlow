import { describe, expect, it } from "vitest";
import { selectRange, inPeriod, intervalKey } from "@/lib/analytics/dates";
import { buildAnalytics, metrics, percentChange, rank } from "@/lib/analytics/aggregate";
import { businessInsights } from "@/lib/analytics/insights";
import type { AnalyticsOrder, AnalyticsPayment, AnalyticsPickup } from "@/lib/analytics/types";
const now = new Date("2026-03-08T16:00:00.000Z");
const range = selectRange({ range: "custom", start: "2026-03-07", end: "2026-03-08" }, now);
function order(id: string, overrides: Partial<AnalyticsOrder> = {}): AnalyticsOrder { return { id, customer_id: "customer-1", created_at: "2026-03-07T18:00:00+00:00", total_price: 100.10, status: "completed", flavor: " Chocolate ", cake_size: "8 inch", order_source: "phone", ...overrides }; }
function payment(id: string, overrides: Partial<AnalyticsPayment> = {}): AnalyticsPayment { return { id, received_at: "2026-03-08T10:00:00+00:00", amount: 10.10, payment_method: "cash", ...overrides }; }
const orders = [order("1"), order("2", { flavor: "chocolate", total_price: 50.20, status: "ready", order_source: "walk_in" }), order("3", { customer_id: "customer-2", status: "cancelled" }), order("4", { customer_id: "customer-3", status: "no_show" }), order("old", { created_at: "2026-02-01T12:00:00Z" })];
const payments = [payment("1"), payment("2", { amount: 20.25, payment_method: "card" }), payment("3", { amount: 5.50, payment_method: "zelle" }), payment("old", { received_at: "2026-03-06T12:00:00Z" })];
const pickups: AnalyticsPickup[] = [{ id: "a", pickup_at: "2026-03-08T15:00:00Z", status: "ready" }, { id: "b", pickup_at: "2026-03-08T14:00:00Z", status: "cancelled" }, { id: "c", pickup_at: "2026-03-09T15:00:00Z", status: "ready" }];
describe("analytics dates", () => {
  it("uses calendar boundaries across daylight saving and a full prior period", () => {
    expect(range.current.start).toBe("2026-03-07T05:00:00.000Z"); expect(range.current.end).toBe("2026-03-08T16:00:00.001Z");
    expect(range.previous?.start).toBe("2026-03-05T05:00:00.000Z"); expect(range.previous?.end).toBe("2026-03-07T05:00:00.000Z");
    const fall = selectRange({ range: "custom", start: "2026-11-01", end: "2026-11-01" }, new Date("2026-11-02T18:00:00Z"));
    expect(fall.current.start).toBe("2026-11-01T04:00:00.000Z"); expect(fall.current.end).toBe("2026-11-02T05:00:00.000Z");
    expect(inPeriod("2026-03-07T05:00:00+00:00", range.current)).toBe(true);
    expect(inPeriod("2026-03-07T04:59:59Z", range.current)).toBe(false);
    expect(selectRange({ range: "all" }, now).previous).toBeNull();
    expect(() => selectRange({ range: "custom", start: "2026-02-30", end: "2026-03-08" }, now)).toThrow();
    expect(() => selectRange({ range: "custom", start: "2026-03-08", end: "2026-03-07" }, now)).toThrow();
    expect(() => selectRange({ range: "custom", start: "2026-03-08", end: "2026-03-09" }, now)).toThrow();
    expect(intervalKey("2026-03-08", "week")).toBe("2026-03-02");
  });
});
describe("analytics aggregation", () => {
  it("separates payment receipts from order creation and counts multiple receipts", () => {
    const report = buildAnalytics(orders, payments, pickups, range.current);
    expect(report.metrics).toEqual({ collected: 3585, total: 4, average: 7515, completed: 1, cancellation: 25, noShow: 25 });
    expect(report.outcomes.map(x => x.value)).toEqual([1, 1, 1, 1]);
    expect(report.methods.map(x => x.value)).toEqual([1010, 2025, 550, 0]);
    expect(report.sources.map(x => x.value)).toEqual([3, 1]);
    expect(report.trend.map(x => x.orders)).toEqual([4, 0]); expect(report.trend.map(x => x.payments)).toEqual([0, 3585]);
    expect(report.pickupWeekdays.find(x => x.label === "Sunday")?.value).toBe(1);
    expect(report.orderWeekdays.find(x => x.label === "Saturday")?.value).toBe(4);
    expect(report.flavors).toEqual([{ label: "Chocolate", value: 2 }]);
    expect(report.sizes[0].value).toBe(2);
    expect(report.customers).toEqual({ unique: 1, repeat: 1, rate: 100, average: 2 });
  });
  it("handles no data, zero denominators, and undefined changes", () => {
    const report = buildAnalytics([], [], [], range.current);
    expect(report.metrics).toEqual({ collected: 0, total: 0, average: null, completed: 0, cancellation: null, noShow: null });
    expect(report.trend.map(p => p.orders)).toEqual([0, 0]);
    expect(report.customers.rate).toBeNull(); expect(percentChange(2, 0)).toBeNull(); expect(percentChange(2, 1)).toBe(100);
    expect(businessInsights(report, null)).toEqual([]);
    expect(metrics([], [], range.current).average).toBeNull();
  });
  it("identifies ties and generates insights from the actual results", () => {
    expect(rank([" Vanilla ", "vanilla", "Chocolate", "chocolate"])).toEqual([{ label: "Chocolate", value: 2 }, { label: "Vanilla", value: 2 }]);
    const insights = businessInsights(buildAnalytics(orders, payments, pickups, range.current), 1000).map(i => `${i.finding} ${i.explanation}`).join(" ");
    expect(insights).toContain("Chocolate"); expect(insights).toContain("258.5%"); expect(insights).toContain("100.0%");
  });
});
it("formats singular leaders and tied insights without inventing comparisons", () => {
  const report = buildAnalytics([order("1")], [payment("1")], [], range.current);
  const result = businessInsights(report, null);
  expect(result.find(item => item.kind === "flavor")?.explanation).toContain("1 time");
  expect(result.find(item => item.kind === "method")?.explanation).not.toContain("each");
  expect(result.some(item => item.kind === "payments")).toBe(false);
  const tied = buildAnalytics([order("1"), order("2", { flavor: "Vanilla" })], [], [], range.current);
  expect(businessInsights(tied, null).find(item => item.kind === "flavor")?.explanation).toContain("1 time each");
});
