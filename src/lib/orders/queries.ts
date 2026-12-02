import { authorizedClient } from "./access";
import { z } from "zod";

const selection = "*, customer_name:customers(id, full_name, phone, email), payments(id, amount, payment_method, reference, notes, received_at, recorded_by, order_id, created_at), status_history(id, order_id, previous_status, new_status, changed_by, changed_at)" as const;
export async function getOrders() {
  const { supabase } = await authorizedClient();
  const all: LoadedOrder[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await supabase.from("orders").select(selection).order("id").range(from, from + 499);
    if (error) throw new Error("Could not load orders. Please try again.");
    all.push(...data);
    if (data.length < 500) break;
  }
  return all;
}
export type OrderRecord = Awaited<ReturnType<typeof getOrder>>;
export async function getOrder(id: string) {
  const { supabase } = await authorizedClient();
  if (!z.uuid().safeParse(id).success) return null;
  const { data, error } = await supabase.from("orders").select(selection).eq("id", id).maybeSingle();
  if (error) throw new Error("Could not load this order. Please try again.");
  return data;
}
export async function getCustomersAndStaff() {
  const { supabase, userId } = await authorizedClient();
  const all: { id: string; full_name: string; phone: string }[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await supabase.from("customers").select("id, full_name, phone").order("id").range(from, from + 499);
    if (error) throw new Error("Could not load customers. Please try again.");
    all.push(...data);
    if (data.length < 500) break;
  }
  return { customers: all.sort((a, b) => a.full_name.localeCompare(b.full_name)), userId };
}
export async function getCustomers() {
  return (await getCustomersAndStaff()).customers;
}
export type LoadedOrder = NonNullable<OrderRecord>;
