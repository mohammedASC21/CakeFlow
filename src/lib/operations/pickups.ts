import { canTransition } from "@/lib/business/orders";
import { toCents } from "@/lib/orders/money";
import { paymentDetails } from "@/lib/orders/summary";
import { isClosed } from "@/lib/orders/status";
import { activeOrders, attentionReasons, businessDateKey, operationalItem, type OperationalOrder } from "./overview";

export type PickupOrder = OperationalOrder & { customer_name: { full_name: string; phone: string } };
export type PickupFilter = "today" | "upcoming" | "overdue" | "all" | "completed";
export function pickupPayment(order: OperationalOrder) {
  return paymentDetails(toCents(order.total_price), toCents(order.required_deposit), order.payments.map(payment => toCents(payment.amount)));
}
export function pickupEligibility(order: OperationalOrder, now: Date) {
  const payment = pickupPayment(order);
  const transition = (status: "completed" | "no_show") => canTransition(order.status, status, payment.paid, toCents(order.required_deposit), toCents(order.total_price));
  return { canComplete: transition("completed"), canNoShow: Date.parse(order.pickup_at) < now.getTime() && transition("no_show") };
}
export function pickupAlerts(order: OperationalOrder, now: Date) {
  const reasons = attentionReasons(operationalItem(order), now);
  return { overdue: reasons.some(r => r.kind === "overdue_pickup"), today: !isClosed(order.status) && businessDateKey(order.pickup_at) === businessDateKey(now), notReady: !isClosed(order.status) && order.status !== "ready", overdueDeposit: reasons.some(r => r.kind === "overdue_deposit") };
}
export function pickupMetrics<T extends PickupOrder>(orders: readonly T[], now: Date) {
  const active = activeOrders(orders);
  const ready = active.filter(order => order.status === "ready");
  return { today: active.filter(order => businessDateKey(order.pickup_at) === businessDateKey(now)).length, ready: ready.length, overdue: active.filter(order => Date.parse(order.pickup_at) < now.getTime()).length, readyOutstanding: ready.reduce((sum, order) => sum + pickupPayment(order).outstanding, 0) };
}
export function filterPickups<T extends PickupOrder>(orders: readonly T[], filter: PickupFilter, query: string, now: Date): T[] {
  const term = query.trim().toLocaleLowerCase();
  const digits = term.replace(/\D/g, "");
  return orders.filter(order => {
    if (filter === "completed" ? order.status !== "completed" : isClosed(order.status)) return false;
    if (term && ![order.customer_name.full_name, order.customer_name.phone, order.cake_name, String(order.order_number)].some(value => value.toLocaleLowerCase().includes(term)) && !(/^[+\d\s().-]+$/.test(term) && digits && order.customer_name.phone.replace(/\D/g, "").includes(digits))) return false;
    if (filter === "today") return businessDateKey(order.pickup_at) === businessDateKey(now);
    if (filter === "upcoming") return Date.parse(order.pickup_at) >= now.getTime();
    if (filter === "overdue") return Date.parse(order.pickup_at) < now.getTime();
    return true;
  }).sort((a, b) => Date.parse(a.pickup_at) - Date.parse(b.pickup_at) || a.order_number - b.order_number);
}
export function groupPickups<T extends PickupOrder>(orders: readonly T[]) {
  const groups = new Map<string, T[]>();
  for (const order of orders) { const key = businessDateKey(order.pickup_at); const group = groups.get(key) ?? []; group.push(order); groups.set(key, group); }
  return Array.from(groups, ([date, items]) => ({ date, items }));
}
