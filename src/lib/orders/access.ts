import { createClient } from "../supabase/server";
import { getStaffAccess } from "../auth/authorization";

export class AccessError extends Error {
  constructor(public status: number) { super(status === 401 ? "Please sign in." : status === 403 ? "Staff access required." : "Unable to verify access."); }
}
export async function authorizedClient() {
  const supabase = await createClient();
  const access = await getStaffAccess(supabase);
  if (access.status !== "authorized") throw new AccessError(access.status === "unauthenticated" ? 401 : access.status === "forbidden" ? 403 : 503);
  return { supabase, userId: access.userId };
}
