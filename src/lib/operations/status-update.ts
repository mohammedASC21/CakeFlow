import type { OrderStatus } from "@/lib/supabase/database.types";

// A failed or lost response can leave the client stale; always ask staff to refresh.
export async function updateProductionStatus(id: string, expectedStatus: OrderStatus, status: OrderStatus): Promise<string | null> {
  try {
    const response = await fetch(`/api/orders/${id}/status`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, expectedStatus }) });
    if (response.ok) return null;
    if (response.status === 409) return "This order changed. Refresh the board before trying again.";
    const result = await response.json().catch(() => ({}));
    return `${typeof result.error === "string" ? result.error : "Could not update status."} Refresh the board to check the latest order.`;
  } catch {
    return "Could not confirm the update. Refresh the board to check its current status before trying again.";
  }
}
