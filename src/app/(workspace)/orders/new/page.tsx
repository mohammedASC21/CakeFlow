import { getCustomers } from "@/lib/orders/queries";
import { Page } from "@/components/orders/shared";
import { OrderForm } from "@/components/orders/order-form";
export default async function NewOrderPage() { const customers = await getCustomers(); return <Page title="New order" description="Enter the details for a new cake order. All times are in New York."><OrderForm customers={customers} /></Page>; }
