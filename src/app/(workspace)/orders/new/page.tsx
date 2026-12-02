import Link from "next/link";
import { getCustomersAndStaff } from "@/lib/orders/queries";
import { orderRecoveryScope } from "@/lib/orders/recovery-scope";
import { Page } from "@/components/orders/shared";
import { OrderForm } from "@/components/orders/order-form";
export default async function NewOrderPage() { const { customers, userId } = await getCustomersAndStaff();
  const scope = orderRecoveryScope(userId); return <Page title="New order" description="Enter the details for a new cake order. All times are in New York."><p className="mb-5"><Link className="text-sm font-medium text-[#765944] hover:underline" href="/orders">← Back to Orders</Link></p><OrderForm key={scope} customers={customers} recoveryScope={scope} /></Page>; }
