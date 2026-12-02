import type { LoadedOrder } from "./queries";

// Only fields used by the interactive order list cross the server/client boundary.
export type OrderListItem = Pick<LoadedOrder, "id" | "order_number" | "cake_name" | "pickup_at" | "created_at" | "status" | "total_price"> & {
  customer_name: { full_name: string; phone: string };
  payments: { amount: number }[];
};
export function toOrderListItem(order: LoadedOrder): OrderListItem {
  return { id: order.id, order_number: order.order_number, cake_name: order.cake_name, pickup_at: order.pickup_at, created_at: order.created_at, status: order.status, total_price: order.total_price, customer_name: { full_name: order.customer_name.full_name, phone: order.customer_name.phone }, payments: order.payments.map(payment => ({ amount: payment.amount })) };
}

export type EditableOrder = Pick<LoadedOrder, "id" | "updated_at" | "customer_id" | "cake_name" | "cake_size" | "servings" | "flavor" | "frosting" | "cake_message" | "design_notes" | "special_instructions" | "order_source" | "pickup_at" | "total_price" | "required_deposit" | "payment_deadline">;
export function toEditableOrder(order: LoadedOrder): EditableOrder {
  const { id, updated_at, customer_id, cake_name, cake_size, servings, flavor, frosting, cake_message, design_notes, special_instructions, order_source, pickup_at, total_price, required_deposit, payment_deadline } = order;
  return { id, updated_at, customer_id, cake_name, cake_size, servings, flavor, frosting, cake_message, design_notes, special_instructions, order_source, pickup_at, total_price, required_deposit, payment_deadline };
}
