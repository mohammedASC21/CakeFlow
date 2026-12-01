import Link from "next/link";
import { notFound } from "next/navigation";
import { getCustomers, getOrder } from "@/lib/orders/queries";
import { isClosed } from "@/lib/orders/status";
import { Page } from "@/components/orders/shared";
import { OrderForm } from "@/components/orders/order-form";
export default async function EditOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const order = await getOrder(id);
  if (!order) notFound();
  if (isClosed(order.status)) return <Page title={`Order #${order.order_number}`}><p>This order is closed and cannot be edited. <Link className="underline" href={`/orders/${id}`}>View order</Link></p></Page>;
  const customers = await getCustomers();
  return <Page title={`Edit order #${order.order_number}`} description="Update the order details below."><p className="mb-5"><Link className="text-sm font-medium text-[#765944] hover:underline" href="/orders">← Back to Orders</Link></p><OrderForm customers={customers} order={order} /></Page>;
}
