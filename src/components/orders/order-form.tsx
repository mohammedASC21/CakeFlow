"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { LoadedOrder } from "@/lib/orders/queries";
import { localInput } from "@/lib/orders/dates";
import { decimal, toCents } from "@/lib/orders/money";
import { buttonClass, inputClass, Section } from "./shared";

type Customer = { id: string; full_name: string; phone: string; email: string | null };
export function OrderForm({ customers, order }: { customers: Customer[]; order?: LoadedOrder }) {
  const router = useRouter(); const requestId = useRef<string | null>(null);
  const [mode, setMode] = useState<"existing" | "new">(order || customers.length ? "existing" : "new");
  const [query, setQuery] = useState(""); const [customerId, setCustomerId] = useState(order?.customer_id ?? "");
  const [pending, setPending] = useState(false); const [error, setError] = useState("");
  const matches = customers.filter(c => `${c.full_name} ${c.phone}`.toLowerCase().includes(query.toLowerCase()) || c.id === customerId);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setPending(true);
    const fields = new FormData(event.currentTarget); const value = (key: string) => String(fields.get(key) ?? "");
    const details = { customer_id: customerId || undefined, cake_name: value("cake_name"), cake_size: value("cake_size"), servings: value("servings"), flavor: value("flavor"), frosting: value("frosting"), cake_message: value("cake_message"), design_notes: value("design_notes"), special_instructions: value("special_instructions"), order_source: value("order_source"), pickup_at: value("pickup_at"), total_price: value("total_price"), required_deposit: value("required_deposit"), payment_deadline: value("payment_deadline") };
    const customer = mode === "existing" ? { mode, id: customerId } : { mode, full_name: value("full_name"), phone: value("phone"), email: value("email") };
    requestId.current ??= crypto.randomUUID();
    try {
      const response = await fetch(order ? `/api/orders/${order.id}` : "/api/orders", { method: order ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(order ? details : { requestId: requestId.current, customer, order: details }) });
      const result = await response.json();
      if (!response.ok) { setError(result.error ?? "Unable to save this order."); return; }
      router.push(`/orders/${result.id}`); router.refresh();
    } catch { setError("Could not reach the server. Your entry is still here; please retry."); }
    finally { setPending(false); }
  }
  const field = (label: string, name: keyof LoadedOrder | "full_name" | "phone" | "email", opts: { type?: string; required?: boolean; value?: string; placeholder?: string } = {}) => <label className="block text-sm font-medium text-[#594b3f]">{label}{opts.required && <span className="text-[#a53e32]"> *</span>}<input name={name} type={opts.type ?? "text"} required={opts.required} defaultValue={opts.value ?? ""} placeholder={opts.placeholder} className={`${inputClass} mt-2`} /></label>;
  const note = (label: string, name: "cake_message" | "design_notes" | "special_instructions") => <label className="block text-sm font-medium text-[#594b3f]">{label}<textarea name={name} rows={2} defaultValue={order?.[name] ?? ""} className={`${inputClass} mt-2`} /></label>;
  return <form onSubmit={submit} className="space-y-5">
    {error && <div role="alert" className="rounded-lg border border-[#e9cdc4] bg-[#fcf1ed] p-4 text-sm text-[#8e4136]">{error}</div>}
    <Section title="Customer information"><div className="space-y-4">{!order && <div className="flex flex-wrap gap-4 text-sm"><label><input type="radio" name="customer_mode" checked={mode === "existing"} onChange={() => setMode("existing")} /> Existing customer</label><label><input type="radio" name="customer_mode" checked={mode === "new"} onChange={() => setMode("new")} /> New customer</label></div>}
      {mode === "existing" ? <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium text-[#594b3f]">Search customers<input value={query} onChange={event => setQuery(event.target.value)} placeholder="Name or phone" className={`${inputClass} mt-2`} /></label><label className="text-sm font-medium text-[#594b3f]">Select customer <span className="text-[#a53e32]">*</span><select required value={customerId} onChange={event => setCustomerId(event.target.value)} className={`${inputClass} mt-2`}><option value="">Choose a customer</option>{matches.map(customer => <option key={customer.id} value={customer.id}>{customer.full_name} · {customer.phone}</option>)}</select></label></div> : <div className="grid gap-4 sm:grid-cols-2">{field("Full name", "full_name", { required: true })}{field("Phone", "phone", { type: "tel", required: true })}{field("Email (optional)", "email", { type: "email" })}<p className="self-end pb-2 text-xs leading-5 text-muted-foreground">Search existing customers first to avoid duplicates.</p></div>}
    </div></Section>
    <Section title="Cake specifications"><div className="grid gap-4 sm:grid-cols-2">{field("Cake name", "cake_name", { required: true, value: order?.cake_name })}{field("Cake size", "cake_size", { required: true, value: order?.cake_size, placeholder: "e.g. 8 inch" })}{field("Servings (optional)", "servings", { type: "number", value: order?.servings?.toString() })}{field("Flavor", "flavor", { required: true, value: order?.flavor })}{field("Frosting (optional)", "frosting", { value: order?.frosting ?? "" })}{note("Cake message (optional)", "cake_message")}{note("Design notes (optional)", "design_notes")}{note("Special instructions (optional)", "special_instructions")}</div></Section>
    <Section title="Order information"><div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium text-[#594b3f]">Order source <span className="text-[#a53e32]">*</span><select name="order_source" defaultValue={order?.order_source ?? "phone"} className={`${inputClass} mt-2`}><option value="phone">Phone</option><option value="walk_in">Walk-in</option></select></label>{field("Pickup date and time (New York)", "pickup_at", { type: "datetime-local", required: true, value: order ? localInput(order.pickup_at) : "" })}</div></Section>
    <Section title="Pricing"><div className="grid gap-4 sm:grid-cols-3">{field("Total price ($)", "total_price", { required: true, value: order ? decimal(toCents(order.total_price)) : "", placeholder: "0.00" })}{field("Required deposit ($)", "required_deposit", { required: true, value: order ? decimal(toCents(order.required_deposit)) : "0.00" })}{field("Payment deadline (New York)", "payment_deadline", { type: "datetime-local", value: order?.payment_deadline ? localInput(order.payment_deadline) : "" })}</div></Section>
    <div className="flex flex-wrap items-center gap-4"><button disabled={pending} className={buttonClass}>{pending ? "Saving…" : order ? "Save changes" : "Create order"}</button><Link href={order ? `/orders/${order.id}` : "/orders"} className="text-sm font-medium text-[#765944] hover:underline">Cancel</Link></div>
  </form>;
}
