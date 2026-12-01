"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { localInput } from "@/lib/orders/dates";
import { decimal, dollars, toCents } from "@/lib/orders/money";
import { paymentInputSchema, type PaymentInput } from "@/lib/validation/payment-input";
import { buttonClass, inputClass } from "./shared";

type Submission = Omit<PaymentInput, "order_id">;
export function PaymentForm({ orderId, outstanding, remainingDeposit, closed }: { orderId: string; outstanding: number; remainingDeposit: number; closed: boolean }) {
  const router = useRouter(); const key = `cakeflow-payment-${orderId}`;
  const [open, setOpen] = useState(false); const [ready, setReady] = useState(false); const [locked, setLocked] = useState<Submission | null>(null);
  const [pending, setPending] = useState(false); const inFlight = useRef(false);
  const [error, setError] = useState(""); const [recoveryBlocked, setRecoveryBlocked] = useState(false); const [success, setSuccess] = useState("");
  const [amount, setAmount] = useState(""); const [received, setReceived] = useState("");
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const saved = sessionStorage.getItem(key);
        if (saved) {
          const savedRequest = JSON.parse(saved) as Submission;
          const parsed = paymentInputSchema.safeParse({ ...savedRequest, order_id: orderId });
          if (!parsed.success) { setError("A saved payment request could not be read. Check payment history before recording another payment."); setRecoveryBlocked(true); setOpen(true); }
          else { setLocked(savedRequest); setOpen(true); }
        }
      } catch { setError("Payment recovery is unavailable in this browser. Check payment history before continuing."); setRecoveryBlocked(true); setOpen(true); }
      setReady(true);
    });
    return () => { cancelled = true; };
  }, [key, orderId]);
  async function send(payload: Submission) {
    if (inFlight.current) return;
    inFlight.current = true; setPending(true); setError(""); setSuccess("");
    try {
      const response = await fetch(`/api/orders/${orderId}/payments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (response.ok) {
        sessionStorage.removeItem(key); setLocked(null); setOpen(false); setAmount(""); setSuccess("Payment recorded successfully."); router.refresh();
      } else if (response.status === 400 || response.status === 404) {
        sessionStorage.removeItem(key); setLocked(null); setError(result.error ?? "Check the payment details."); router.refresh();
      } else {
        setError(result.error ?? "The result is uncertain. Retry this same payment.");
      }
    } catch { setError("The result is uncertain. Retry this same payment; do not create another entry."); }
    finally { inFlight.current = false; setPending(false); }
  }
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || locked) return;
    const fields = new FormData(event.currentTarget);
    const payload: Submission = { requestId: crypto.randomUUID(), amount, payment_method: String(fields.get("payment_method")) as Submission["payment_method"], received_at: received, reference: String(fields.get("reference") ?? ""), notes: String(fields.get("notes") ?? "") };
    const parsed = paymentInputSchema.safeParse({ ...payload, order_id: orderId });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Check the payment details."); return; }
    if (toCents(amount) > outstanding) { setError("The amount exceeds the outstanding balance."); return; }
    try { sessionStorage.setItem(key, JSON.stringify(payload)); } catch { setError("Payment recovery is unavailable in this browser. Enable session storage before recording a payment."); return; }
    setLocked(payload); void send(payload);
  }
  if (!ready) return null;
  if (!open && closed) return null;
  return <div className="mt-5 border-t pt-5">
    {success && <p role="status" className="mb-3 text-sm font-medium text-[#48664c]">{success}</p>}
    {!open ? <button type="button" disabled={outstanding <= 0} className={buttonClass} onClick={() => { setReceived(localInput(new Date().toISOString())); setOpen(true); }}>{outstanding <= 0 ? "Balance paid" : "Record payment"}</button> : <div>
      <h3 className="font-semibold">Record payment</h3><p className="mt-2 text-xs leading-5 text-muted-foreground">Record a payment already received. This does not process or transfer money.</p>
      {error && <p role="alert" className="mt-3 rounded-lg border border-[#e9cdc4] bg-[#fcf1ed] p-3 text-sm text-[#8e4136]">{error}</p>}
      {recoveryBlocked ? null : locked ? <div className="mt-4 space-y-3"><p className="text-sm">A payment of <strong>{dollars(toCents(locked.amount))}</strong> is awaiting confirmation. Retry the same request to avoid a duplicate.</p><button type="button" className={buttonClass} disabled={pending} onClick={() => void send(locked)}>{pending ? "Recording…" : "Retry payment"}</button></div> : <form className="mt-4 space-y-4" onSubmit={submit}>
        <label className="block text-sm font-medium">Amount ($)<input className={`${inputClass} mt-1`} inputMode="decimal" required value={amount} onChange={event => setAmount(event.target.value)} placeholder="0.00" /></label>
        <div className="flex flex-wrap gap-2 text-xs"><button type="button" disabled={remainingDeposit <= 0} onClick={() => setAmount(decimal(remainingDeposit))} className="rounded-lg border px-3 py-2 hover:bg-muted disabled:opacity-50">Remaining deposit {dollars(remainingDeposit)}</button><button type="button" disabled={outstanding <= 0} onClick={() => setAmount(decimal(outstanding))} className="rounded-lg border px-3 py-2 hover:bg-muted disabled:opacity-50">Full balance {dollars(outstanding)}</button></div>
        <label className="block text-sm font-medium">Payment method<select name="payment_method" className={`${inputClass} mt-1`} defaultValue="cash"><option value="cash">Cash</option><option value="card">Card</option><option value="zelle">Zelle</option><option value="other">Other</option></select></label>
        <label className="block text-sm font-medium">Received at (New York)<input type="datetime-local" required value={received} onChange={event => setReceived(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <label className="block text-sm font-medium">Reference (optional)<input name="reference" maxLength={500} className={`${inputClass} mt-1`} /></label>
        <label className="block text-sm font-medium">Notes (optional)<textarea name="notes" rows={2} maxLength={4000} className={`${inputClass} mt-1`} /></label>
        <div className="flex flex-wrap items-center gap-3"><button type="submit" disabled={pending || closed} className={buttonClass}>{pending ? "Recording…" : "Record payment"}</button><button type="button" onClick={() => { setOpen(false); setError(""); }} className="px-2 py-2 text-sm text-[#765944] hover:underline">Cancel</button></div>
      </form>}
    </div>}
  </div>;
}
