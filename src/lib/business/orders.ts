import type { OrderStatus } from "@/lib/supabase/database.types";

export const transitions: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["awaiting_payment", "confirmed", "cancelled"],
  awaiting_payment: ["confirmed", "cancelled"],
  confirmed: ["in_production", "cancelled"],
  in_production: ["ready", "cancelled"],
  ready: ["completed", "cancelled", "no_show"],
  completed: [], cancelled: [], no_show: [],
};

// Money is expressed in integer cents to avoid floating-point arithmetic.
function assertCents(value: number) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("Amounts must be nonnegative integer cents");
}
export function paymentSummary(totalCents: number, paymentsCents: readonly number[]) {
  assertCents(totalCents);
  paymentsCents.forEach(assertCents);
  const paid = paymentsCents.reduce((sum, amount) => sum + amount, 0);
  assertCents(paid);
  return { paid, outstanding: Math.max(0, totalCents - paid) };
}
export function depositReceived(requiredCents: number, paidCents: number) {
  assertCents(requiredCents); assertCents(paidCents);
  return paidCents >= requiredCents;
}
export function canTransition(from: OrderStatus, to: OrderStatus, paidCents: number, depositCents: number, totalCents: number) {
  assertCents(totalCents); assertCents(depositCents); assertCents(paidCents);
  if (depositCents > totalCents || !transitions[from].includes(to)) return false;
  if (["confirmed", "in_production", "ready", "completed", "no_show"].includes(to) && !depositReceived(depositCents, paidCents)) return false;
  return to !== "completed" || paidCents >= totalCents;
}
