import { getOrders } from "@/lib/orders/queries";
import { PickupSchedule } from "@/components/pickups/pickup-schedule";
import type { PickupOrder } from "@/lib/operations/pickups";

export default async function PickupsPage() {
  const orders = await getOrders();
  const now = new Date().toISOString();
  const pickups: PickupOrder[] = orders.filter(order => order.status !== "cancelled" && order.status !== "no_show").map(order => ({ id: order.id, order_number: order.order_number, cake_name: order.cake_name, customer_name: { full_name: order.customer_name.full_name, phone: order.customer_name.phone }, pickup_at: order.pickup_at, payment_deadline: order.payment_deadline, status: order.status, total_price: order.total_price, required_deposit: order.required_deposit, payments: order.payments.map(payment => ({ amount: payment.amount })) }));
  return <PickupSchedule orders={pickups} now={now} />;
}
