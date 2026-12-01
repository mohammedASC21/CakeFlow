import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../supabase/database.types";

export type StaffAccess =
  | { status: "authorized"; userId: string; displayName: string }
  | { status: "unauthenticated" | "forbidden" | "unavailable" };

// getUser validates the token with Supabase Auth; RLS also protects the staff lookup.
export async function getStaffAccess(supabase: SupabaseClient<Database>): Promise<StaffAccess> {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) {
    // A missing or invalid session is expected; network/server failures must fail closed.
    if (error.name === "AuthSessionMissingError" || error.status === 400 || error.status === 401 || error.status === 403 || error.status === 422) return { status: "unauthenticated" };
    return { status: "unavailable" };
  }
  if (!user) return { status: "unauthenticated" };
  const { data: staff, error: staffError } = await supabase.from("staff").select("display_name").eq("user_id", user.id).maybeSingle();
  if (staffError) return { status: "unavailable" };
  if (!staff) return { status: "forbidden" };
  return { status: "authorized", userId: user.id, displayName: staff.display_name };
}
