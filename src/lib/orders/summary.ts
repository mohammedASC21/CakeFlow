import { paymentSummary } from "../business/orders";
import { toCents } from "./money";
export function orderPaymentSummary(order: { total_price: number; payments: { amount: number }[] }) {
  return paymentSummary(toCents(order.total_price), order.payments.map(payment => toCents(payment.amount)));
}

export function paymentDetails(total: number, deposit: number, payments: number[]) {
  const { paid, outstanding } = paymentSummary(total, payments);
  if (!Number.isSafeInteger(deposit) || deposit < 0 || deposit > total) throw new Error("Invalid deposit");
  return { paid, outstanding, remainingDeposit: Math.max(0, deposit - paid), depositReceived: paid >= deposit,
    status: paid >= total ? "fully_paid" as const : paid === 0 ? "unpaid" as const : "partially_paid" as const,
    progress: total === 0 ? 100 : Math.min(100, Math.round(paid * 100 / total)) };
}
