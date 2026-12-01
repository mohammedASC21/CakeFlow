"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { OrderStatus } from "@/lib/supabase/database.types";
import { canTransition, transitions } from "@/lib/business/orders";
import { statusLabels } from "@/lib/orders/status";
import { buttonClass } from "./shared";

export function StatusActions({ id, status, paid, deposit, total }: { id: string; status: OrderStatus; paid: number; deposit: number; total: number }) {
  const router = useRouter(); const [pending, setPending] = useState(false); const [error, setError] = useState("");
  const options = transitions[status];
  if (!options.length) return <p className="text-sm text-muted-foreground">This order is closed and read-only.</p>;
  async function update(next: OrderStatus) {
    if (["cancelled", "completed", "no_show"].includes(next) && !window.confirm(`Mark this order ${statusLabels[next].toLowerCase()}? This closes the order and cannot be undone in CakeFlow.`)) return;
    setPending(true); setError("");
    try {
      const response = await fetch(`/api/orders/${id}/status`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: next, expectedStatus: status }) });
      const result = await response.json();
      if (!response.ok) setError(result.error ?? "Could not update status."); else router.refresh();
    } catch { setError("Could not reach the server. Please try again."); } finally { setPending(false); }
  }
  return <div>{error && <p role="alert" className="mb-3 text-sm text-[#a53e32]">{error}</p>}<div className="flex flex-wrap gap-2">{options.map(next => { const allowed = canTransition(status, next, paid, deposit, total); return <button key={next} type="button" disabled={pending || !allowed} onClick={() => update(next)} title={allowed ? undefined : next === "completed" ? "Full payment is required." : "The required deposit must be recorded."} className={buttonClass}>{next === "cancelled" ? "Cancel order" : `Mark ${statusLabels[next].toLowerCase()}`}</button>; })}</div>{options.some(next => !canTransition(status, next, paid, deposit, total)) && <p className="mt-3 text-xs text-muted-foreground">Confirmation requires the deposit; completion requires full payment. Payments are recorded separately.</p>}</div>;
}
