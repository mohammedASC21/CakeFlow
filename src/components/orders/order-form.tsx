"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { EditableOrder } from "@/lib/orders/list-view";
import { localInput } from "@/lib/orders/dates";
import { decimal, toCents } from "@/lib/orders/money";
import { createRequestBody } from "@/lib/orders/create-retry";
import { useOrderRecovery } from "./use-order-recovery";
import { buttonClass, inputClass, Section } from "./shared";

type Customer = { id: string; full_name: string; phone: string };
export function OrderForm({ customers, order, recoveryScope }: { customers: Customer[]; order?: EditableOrder; recoveryScope?: string }) {
  const router = useRouter();
  const recovery = useOrderRecovery(recoveryScope);
  const [mode, setMode] = useState<"existing" | "new">(order || customers.length ? "existing" : "new");
  const [query, setQuery] = useState(""); const [customerId, setCustomerId] = useState(order?.customer_id ?? "");
  const [pending, setPending] = useState(false); const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [createdId, setCreatedId] = useState<string | null>(null);
  const inFlight = useRef(false);
  const matches = customers.filter(c => `${c.full_name} ${c.phone}`.toLowerCase().includes(query.toLowerCase()) || c.id === customerId);

  async function run(work: () => Promise<void>, failure: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError("");
    setNotice("");
    try { await work(); }
    catch { setError(failure); }
    finally { inFlight.current = false; setPending(false); }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (createdId || (!order && (!recovery.ready || recovery.storageError))) return;

    const fields = new FormData(event.currentTarget);
    const value = (key: string) => String(fields.get(key) ?? "");
    const details = { customer_id: customerId || undefined, cake_name: value("cake_name"), cake_size: value("cake_size"), servings: value("servings"), flavor: value("flavor"), frosting: value("frosting"), cake_message: value("cake_message"), design_notes: value("design_notes"), special_instructions: value("special_instructions"), order_source: value("order_source"), pickup_at: value("pickup_at"), total_price: value("total_price"), required_deposit: value("required_deposit"), payment_deadline: value("payment_deadline") };
    const customer = mode === "existing" ? { mode, id: customerId } : { mode, full_name: value("full_name"), phone: value("phone"), email: value("email") };
    await run(async () => {
      let requestId = recovery.requestId;
      let firstAttempt = false;
      if (!order && !requestId) {
        const reservation = await recovery.reserve();
        if (!reservation || !reservation.reserved) return;
        requestId = reservation.requestId;
        firstAttempt = true;
      }
      if (!order && !firstAttempt && !recovery.originalBody.current) return;

      const body = order
        ? JSON.stringify({ ...details, expected_updated_at: order.updated_at })
        : createRequestBody(recovery.originalBody.current, { requestId, recoveryScope, customer, order: details });
      if (!order) recovery.originalBody.current = body;
      const response = await fetch(order ? `/api/orders/${order.id}` : "/api/orders", {
        method: order ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body,
      });
      const result = await response.json();
      if (!response.ok) {
        if (!order && requestId && (result.closed === true || (firstAttempt && result.safeToEdit === true))) {
          await recovery.resolve(requestId);
        }
        setError(result.error ?? "Unable to save this order.");
        return;
      }
      if (typeof result.id !== "string" || (!order && result.id !== requestId)) throw new Error("Invalid order response");
      if (!order && requestId) {
        setCreatedId(result.id);
        await recovery.resolve(requestId);
      }
      router.push(`/orders/${result.id}`);
      router.refresh();
    }, order ? "Could not reach the server. Your entry is still here; please retry." : "Could not confirm whether the order was created. Check for the original order before submitting again.");
  }

  async function checkOrder(close: boolean) {
    const requestId = recovery.requestId;
    if (inFlight.current || !requestId || !recoveryScope) return;
    if (close && !window.confirm("If the order exists, you can open it. Otherwise, this closes the request so it cannot create an order later. Continue?")) return;
    await run(async () => {
      const response = close
        ? await fetch("/api/orders/recovery", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requestId, scope: recoveryScope }) })
        : await fetch(`/api/orders/recovery?${new URLSearchParams({ requestId, scope: recoveryScope })}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "Could not check the order request.");
        return;
      }
      if (result.id === requestId) {
        setCreatedId(requestId);
      } else if (result.id !== null) {
        throw new Error("Invalid recovery response");
      } else if (close) {
        await recovery.resolve(requestId);
        setNotice("The unresolved request is closed. You can start a new order. If you reopened this form, re-enter the details.");
      } else {
        setNotice("No order is visible yet. The original request may still be processing. Check again or close the unresolved request before starting a new order.");
      }
    }, "Could not confirm the result. The recovery ID has been kept. Try checking again.");
  }

  const recovering = !order && !!recovery.requestId;
  const canSubmit = !!order || (recovery.ready && !recovery.storageError && (!recovering || !!recovery.originalBody.current));
  const field = (label: string, name: keyof EditableOrder | "full_name" | "phone" | "email", opts: { type?: string; required?: boolean; value?: string; placeholder?: string } = {}) => <label className="block text-sm font-medium text-[#594b3f]">{label}{opts.required && <span className="text-[#a53e32]"> *</span>}<input name={name} type={opts.type ?? "text"} required={opts.required} defaultValue={opts.value ?? ""} placeholder={opts.placeholder} className={`${inputClass} mt-2`} /></label>;
  const note = (label: string, name: "cake_message" | "design_notes" | "special_instructions") => <label className="block text-sm font-medium text-[#594b3f]">{label}<textarea name={name} rows={2} defaultValue={order?.[name] ?? ""} className={`${inputClass} mt-2`} /></label>;
  return <form onSubmit={submit} className="space-y-5">
    {error && <div role="alert" className="rounded-lg border border-[#e9cdc4] bg-[#fcf1ed] p-4 text-sm text-[#8e4136]">{error}</div>}
    {order && error && <p className="text-sm"><Link href={`/orders/${order.id}`} className="font-semibold underline">Review the latest order</Link> before trying again.</p>}
    {!order && recovery.storageError && <p role="alert" className="text-sm text-[#8e4136]">{recovery.storageError}</p>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {createdId && <div className="flex flex-wrap items-center gap-3">
      <p role="status">Order confirmed.</p>
      <button type="button" disabled={pending} className={buttonClass} onClick={() => void run(async () => {
        await recovery.resolve(createdId);
        router.push(`/orders/${createdId}`);
      }, "Could not open the order. Try again.")}>Open the original order</button>
    </div>}
    {recovering && !createdId && <div className="space-y-3 rounded-lg border bg-[#faf5eb] p-4 text-sm leading-6">
      <p>An earlier submission is unresolved. Check for the original order. {recovery.originalBody.current ? "This tab can retry the original details." : "Order details were not saved in this browser. If the request is closed without an order, re-enter the details to start again."}</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={pending} onClick={() => void checkOrder(false)} className={buttonClass}>Check for order</button>
        <button type="button" disabled={pending} onClick={() => void checkOrder(true)} className="rounded-lg border px-3 py-2 font-medium hover:bg-muted disabled:opacity-50">Close unresolved request</button>
      </div>
    </div>}
    <fieldset disabled={recovering || pending || !!createdId || (!order && (!recovery.ready || !!recovery.storageError))} className="space-y-5"><Section title="Customer information"><div className="space-y-4">{!order && <div className="flex flex-wrap gap-4 text-sm"><label><input type="radio" name="customer_mode" checked={mode === "existing"} onChange={() => setMode("existing")} /> Existing customer</label><label><input type="radio" name="customer_mode" checked={mode === "new"} onChange={() => setMode("new")} /> New customer</label></div>}
      {mode === "existing" ? <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium text-[#594b3f]">Search customers<input value={query} onChange={event => setQuery(event.target.value)} placeholder="Name or phone" className={`${inputClass} mt-2`} /></label><label className="text-sm font-medium text-[#594b3f]">Select customer <span className="text-[#a53e32]">*</span><select required value={customerId} onChange={event => setCustomerId(event.target.value)} className={`${inputClass} mt-2`}><option value="">Choose a customer</option>{matches.map(customer => <option key={customer.id} value={customer.id}>{customer.full_name} · {customer.phone}</option>)}</select></label></div> : <div className="grid gap-4 sm:grid-cols-2">{field("Full name", "full_name", { required: true })}{field("Phone", "phone", { type: "tel", required: true })}{field("Email (optional)", "email", { type: "email" })}<p className="self-end pb-2 text-xs leading-5 text-muted-foreground">Search existing customers first to avoid duplicates.</p></div>}
    </div></Section>
    <Section title="Cake specifications"><div className="grid gap-4 sm:grid-cols-2">{field("Cake name", "cake_name", { required: true, value: order?.cake_name })}{field("Cake size", "cake_size", { required: true, value: order?.cake_size, placeholder: "e.g. 8 inch" })}{field("Servings (optional)", "servings", { type: "number", value: order?.servings?.toString() })}{field("Flavor", "flavor", { required: true, value: order?.flavor })}{field("Frosting (optional)", "frosting", { value: order?.frosting ?? "" })}{note("Cake message (optional)", "cake_message")}{note("Design notes (optional)", "design_notes")}{note("Special instructions (optional)", "special_instructions")}</div></Section>
    <Section title="Order information"><div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium text-[#594b3f]">Order source <span className="text-[#a53e32]">*</span><select name="order_source" defaultValue={order?.order_source ?? "phone"} className={`${inputClass} mt-2`}><option value="phone">Phone</option><option value="walk_in">Walk-in</option></select></label>{field("Pickup date and time (New York)", "pickup_at", { type: "datetime-local", required: true, value: order ? localInput(order.pickup_at) : "" })}</div></Section>
    <Section title="Pricing"><div className="grid gap-4 sm:grid-cols-3">{field("Total price ($)", "total_price", { required: true, value: order ? decimal(toCents(order.total_price)) : "", placeholder: "0.00" })}{field("Required deposit ($)", "required_deposit", { required: true, value: order ? decimal(toCents(order.required_deposit)) : "0.00" })}{field("Payment deadline (New York)", "payment_deadline", { type: "datetime-local", value: order?.payment_deadline ? localInput(order.payment_deadline) : "" })}</div></Section>
    </fieldset><div className="flex flex-wrap items-center gap-4"><button disabled={pending || !canSubmit || !!createdId} className={buttonClass}>{pending ? "Working…" : order ? "Save changes" : recovering ? "Retry original order" : "Create order"}</button><Link href={order ? `/orders/${order.id}` : "/orders"} className="text-sm font-medium text-[#765944] hover:underline">Cancel</Link></div>
  </form>;
}
