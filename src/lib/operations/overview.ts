import { localInput } from "@/lib/orders/dates";
import { toCents } from "@/lib/orders/money";
import { paymentDetails } from "@/lib/orders/summary";
import { isClosed } from "@/lib/orders/status";
import type { OrderStatus } from "@/lib/supabase/database.types";

export type OperationalOrder = {
  id: string; order_number: number; cake_name: string; pickup_at: string;
  payment_deadline: string | null; status: OrderStatus; total_price: number;
  required_deposit: number; payments: { amount: number }[];
  customer_name: { full_name: string };
};
export type AttentionReason = { kind: "overdue_pickup" | "overdue_deposit" | "today_not_ready"; deadline: string };
export type OperationalItem<T extends OperationalOrder> = { order: T; outstanding: number; remainingDeposit: number };

// Date keys are New York calendar dates; adding days to the key avoids assuming a 24-hour local day.
export function businessDateKey(instant: Date | string): string {
  return localInput(new Date(instant).toISOString()).slice(0, 10);
}
export function addCalendarDays(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
export function activeOrders<T extends OperationalOrder>(orders: readonly T[]): T[] {
  return orders.filter(order => !isClosed(order.status));
}
export function operationalItem<T extends OperationalOrder>(order: T): OperationalItem<T> {
  const { outstanding, remainingDeposit } = paymentDetails(toCents(order.total_price), toCents(order.required_deposit), order.payments.map(p => toCents(p.amount)));
  return { order, outstanding, remainingDeposit };
}
export function attentionReasons<T extends OperationalOrder>(item: OperationalItem<T>, now: Date): AttentionReason[] {
  const { order, remainingDeposit } = item;
  if (isClosed(order.status)) return [];
  const reasons: AttentionReason[] = [];
  if (Date.parse(order.pickup_at) < now.getTime()) reasons.push({ kind: "overdue_pickup", deadline: order.pickup_at });
  if (order.payment_deadline && Date.parse(order.payment_deadline) < now.getTime() && remainingDeposit > 0) reasons.push({ kind: "overdue_deposit", deadline: order.payment_deadline });
  if (businessDateKey(order.pickup_at) === businessDateKey(now) && order.status !== "ready") reasons.push({ kind: "today_not_ready", deadline: order.pickup_at });
  return reasons;
}
export function buildOverview<T extends OperationalOrder>(orders: readonly T[], now: Date) {
  const today = businessDateKey(now);
  const end = addCalendarDays(today, 7);
  const items = activeOrders(orders).map(operationalItem);
  const chronological = (a: OperationalItem<T>, b: OperationalItem<T>) => Date.parse(a.order.pickup_at) - Date.parse(b.order.pickup_at) || a.order.order_number - b.order.order_number;
  const pickups = items.filter(item => businessDateKey(item.order.pickup_at) === today).sort(chronological);
  const upcoming = items.filter(item => { const date = businessDateKey(item.order.pickup_at); return date > today && date <= end; }).sort(chronological);
  const attention = items.map(item => ({ ...item, reasons: attentionReasons(item, now) })).filter(item => item.reasons.length > 0).sort((a, b) => {
    const priority = (reasons: AttentionReason[]) => reasons.some(r => r.kind === "overdue_pickup") ? 0 : reasons.some(r => r.kind === "overdue_deposit") ? 1 : 2;
    const pa = priority(a.reasons), pb = priority(b.reasons);
    return pa - pb || Date.parse(a.reasons[0].deadline) - Date.parse(b.reasons[0].deadline) || chronological(a, b);
  });
  return { today, pickups, upcoming, attention, inProduction: items.filter(i => i.order.status === "in_production").length, ready: items.filter(i => i.order.status === "ready").length, outstanding: items.reduce ( (sum, item) => sum + item.outstanding, 0) };
}
