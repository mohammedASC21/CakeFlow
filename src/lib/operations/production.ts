import { canTransition } from "@/lib/business/orders";
import { toCents } from "@/lib/orders/money";
import { orderPaymentSummary } from "@/lib/orders/summary";
import { addCalendarDays, attentionReasons, businessDateKey, operationalItem, type OperationalOrder } from "./overview";
import type { OrderStatus } from "@/lib/supabase/database.types";

export type ProductionOrder = OperationalOrder & { cake_size: string; flavor: string; frosting: string | null; servings: number | null; cake_message: string | null; design_notes: string | null; special_instructions: string | null };
export type ProductionFilter = "all" | "today" | "next_seven" | "overdue";
export type ProductionStatus = "confirmed" | "in_production" | "ready";
export const productionStatuses: ProductionStatus[] = ["confirmed", "in_production", "ready"];
export function productionNextStatus(order: OperationalOrder): OrderStatus | null {
  const next = order.status === "confirmed" ? "in_production" : order.status === "in_production" ? "ready" : null;
  if (!next) return null;
  const { remainingDeposit } = operationalItem(order);
  // Use the shared transition rules with the actual recorded payments.
  const { paid } = orderPaymentSummary(order);
  return remainingDeposit === 0 && canTransition(order.status, next, paid, toCents(order.required_deposit), toCents(order.total_price)) ? next : null;
}
export function pickupIndicators(order: OperationalOrder, now: Date) {
  const reasons = attentionReasons(operationalItem(order), now);
  const overdue = reasons.some(reason => reason.kind === "overdue_pickup");
  const today = businessDateKey(order.pickup_at) === businessDateKey(now);
  return { overdue, today, notReadyToday: reasons.some(reason => reason.kind === "today_not_ready"), upcoming: !overdue && !today };
}
export function filterProduction<T extends ProductionOrder>(orders: readonly T[], query: string, filter: ProductionFilter, now: Date): T[] {
  const today = businessDateKey(now), end = addCalendarDays(today, 7), term = query.trim().toLocaleLowerCase();
  return orders.filter(order => {
    if (!productionStatuses.includes(order.status as ProductionStatus)) return false;
    if (term && ![order.cake_name, order.customer_name.full_name, String(order.order_number)].some(value => value.toLocaleLowerCase().includes(term))) return false;
    const date = businessDateKey(order.pickup_at), overdue = Date.parse(order.pickup_at) < now.getTime();
    return filter === "all" || (filter === "today" && date === today) || (filter === "overdue" && overdue) || (filter === "next_seven" && !overdue && date >= today && date <= end);
  });
}
export function groupProduction<T extends ProductionOrder>(orders: readonly T[]) {
  const groups: Record<ProductionStatus, T[]> = { confirmed: [], in_production: [], ready: [] };
  for (const order of orders) if (productionStatuses.includes(order.status as ProductionStatus)) groups[order.status as ProductionStatus].push(order);
  for (const group of Object.values(groups)) group.sort((a, b) => Date.parse(a.pickup_at) - Date.parse(b.pickup_at) || a.order_number - b.order_number);
  return groups;
}
export function waitingForProduction<T extends ProductionOrder>(orders: readonly T[]) {
  return orders.filter(order => order.status === "pending" || order.status === "awaiting_payment").map(operationalItem).sort((a, b) => Date.parse(a.order.pickup_at) - Date.parse(b.order.pickup_at) || a.order.order_number - b.order.order_number);
}
