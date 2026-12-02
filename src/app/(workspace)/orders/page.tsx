import Link from "next/link";
import { Plus } from "lucide-react";
import { getOrders } from "@/lib/orders/queries";
import { toOrderListItem } from "@/lib/orders/list-view";
import { OrdersList } from "@/components/orders/orders-list";
import { Page, buttonClass } from "@/components/orders/shared";

export default async function OrdersPage() {
  const orders = await getOrders();
  return <Page title="Orders" description="Keep every cake order organized in one place." action={<Link href="/orders/new" className={buttonClass}><Plus size={17} /> New order</Link>}><OrdersList orders={orders.map(toOrderListItem)} /></Page>;
}
