import { getOrders } from "@/lib/orders/queries";
import { ProductionBoard } from "@/components/production/production-board";
import type { ProductionOrder } from "@/lib/operations/production";

export default async function ProductionPage() {
  const orders = await getOrders();
  const now = new Date().toISOString();
  // Only send the fields needed by the board to the browser.
  const productionOrders: ProductionOrder[] = orders.filter(o => ["pending", "awaiting_payment", "confirmed", "in_production", "ready"].includes(o.status)).map(o => ({
    id: o.id, order_number: o.order_number, cake_name: o.cake_name, customer_name: { full_name: o.customer_name.full_name },
    cake_size: o.cake_size, flavor: o.flavor, frosting: o.frosting, servings: o.servings, cake_message: o.cake_message,
    design_notes: o.design_notes, special_instructions: o.special_instructions, pickup_at: o.pickup_at,
    payment_deadline: o.payment_deadline, status: o.status, total_price: o.total_price, required_deposit: o.required_deposit,
    payments: o.payments.map(p => ({ amount: p.amount })),
  }));
  return <ProductionBoard orders={productionOrders} now={now} />;
}
