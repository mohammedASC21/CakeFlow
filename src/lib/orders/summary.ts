import { paymentSummary } from "../business/orders";
import { toCents } from "./money";
export function orderPaymentSummary(order: { total_price: number; payments: { amount: number }[] }) {
  return paymentSummary(toCents(order.total_price), order.payments.map(payment => toCents(payment.amount)));
}
