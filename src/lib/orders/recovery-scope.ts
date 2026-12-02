import { createHash } from "node:crypto";

export function orderRecoveryScope(userId: string): string {
  // Include the target project in addition to the browser's origin partition.
  return createHash("sha256").update(JSON.stringify([process.env.NEXT_PUBLIC_SUPABASE_URL, userId])).digest("hex");
}
