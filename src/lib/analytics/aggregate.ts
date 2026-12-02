import { toCents } from "@/lib/orders/money";
import { businessDateKey } from "@/lib/operations/overview";
import { inPeriod, intervalKey, intervalKind, nextInterval } from "./dates";
import type { AnalyticsOrder, AnalyticsPayment, AnalyticsPickup, NamedValue, Period } from "./types";
const eligible = (status: string) => status !== "cancelled" && status !== "no_show";
export function percentChange(current: number, previous: number | null): number | null { return previous == null || previous === 0 ? null : (current - previous) / previous * 100; }
export function rank(values: string[]): NamedValue[] {
  const counts = new Map<string, { label: string; value: number }>();
  for (const raw of values) { const label = raw.trim().replace(/\s+/g, " "); if (!label) continue; const key = label.toLocaleLowerCase("en-US"); const existing = counts.get(key); if (existing) existing.value++; else counts.set(key, { label, value: 1 }); }
  return [...counts.values()].sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
}
const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export function byWeekday(instants: string[]): NamedValue[] {
  const counts = weekdays.map(label => ({ label, value: 0 }));
  for (const value of instants) { const day = new Date(`${businessDateKey(value)}T00:00:00Z`).getUTCDay(); counts[(day + 6) % 7].value++; }
  return counts;
}
export function metrics(orders: AnalyticsOrder[], payments: AnalyticsPayment[], period: Period) {
  const cohort = orders.filter(o => inPeriod(o.created_at, period)); const paid = payments.filter(p => inPeriod(p.received_at, period)); const valid = cohort.filter(o => eligible(o.status));
  const completed = cohort.filter(o => o.status === "completed").length, cancelled = cohort.filter(o => o.status === "cancelled").length, noShow = cohort.filter(o => o.status === "no_show").length;
  return { collected: paid.reduce((sum, p) => sum + toCents(p.amount), 0), total: cohort.length, average: valid.length ? Math.round(valid.reduce((sum, o) => sum + toCents(o.total_price), 0) / valid.length) : null, completed, cancellation: cohort.length ? cancelled / cohort.length * 100 : null, noShow: cohort.length ? noShow / cohort.length * 100 : null };
}
export function buildAnalytics(orders: AnalyticsOrder[], payments: AnalyticsPayment[], pickups: AnalyticsPickup[], period: Period) {
  const cohort = orders.filter(o => inPeriod(o.created_at, period)); const paid = payments.filter(p => inPeriod(p.received_at, period)); const valid = cohort.filter(o => eligible(o.status)); const scheduled = pickups.filter(p => inPeriod(p.pickup_at, period) && eligible(p.status));
  const outcomes = [{ label: "Completed", value: cohort.filter(o => o.status === "completed").length }, { label: "Active", value: cohort.filter(o => !["completed", "cancelled", "no_show"].includes(o.status)).length }, { label: "Cancelled", value: cohort.filter(o => o.status === "cancelled").length }, { label: "No-show", value: cohort.filter(o => o.status === "no_show").length }];
  const methods = (["cash", "card", "zelle", "other"] as const).map(method => ({ label: method === "zelle" ? "Zelle" : method[0].toUpperCase() + method.slice(1), value: paid.filter(p => p.payment_method === method).reduce((sum, p) => sum + toCents(p.amount), 0) }));
  const sources = [{ label: "Phone", value: cohort.filter(o => o.order_source === "phone").length }, { label: "Walk-in", value: cohort.filter(o => o.order_source === "walk_in").length }];
  const customerCounts = new Map<string, number>(); valid.forEach(o => customerCounts.set(o.customer_id, (customerCounts.get(o.customer_id) ?? 0) + 1));
  const unique = customerCounts.size, repeat = [...customerCounts.values()].filter(n => n >= 2).length;
  const earliest = [...cohort.map(o => businessDateKey(o.created_at)), ...paid.map(p => businessDateKey(p.received_at))].sort()[0];
  const start = period.startDate ?? earliest; const days = start ? Math.round((Date.parse(`${period.endDate}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86400000) + 1 : 0;
  const interval = intervalKind(days); const points = new Map<string, { label: string; orders: number; payments: number }>();
  if (start) for (let key = intervalKey(start, interval); key <= period.endDate; key = nextInterval(key, interval)) points.set(key, { label: key, orders: 0, payments: 0 });
  for (const o of cohort) { const point = points.get(intervalKey(businessDateKey(o.created_at), interval)); if (point) point.orders++; }
  for (const p of paid) { const point = points.get(intervalKey(businessDateKey(p.received_at), interval)); if (point) point.payments += toCents(p.amount); }
  return { metrics: metrics(orders, payments, period), flavors: rank(valid.map(o => o.flavor)), sizes: rank(valid.map(o => o.cake_size)), orderWeekdays: byWeekday(cohort.map(o => o.created_at)), pickupWeekdays: byWeekday(scheduled.map(o => o.pickup_at)), outcomes, methods, sources, customers: { unique, repeat, rate: unique ? repeat / unique * 100 : null, average: unique ? valid.length / unique : null }, interval, trend: [...points.values()], eligibleCount: valid.length, scheduledCount: scheduled.length };
}
