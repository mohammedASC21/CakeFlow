import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import { getStaffAccess } from "../src/lib/auth/authorization";

function clientFor(user: { id: string } | null, authError: object | null, staff: { display_name: string } | null, staffError: object | null = null) {
  const maybeSingle = vi.fn().mockResolvedValue({ data: staff, error: staffError });
  const eq = vi.fn().mockReturnValue({ maybeSingle });
  const select = vi.fn().mockReturnValue({ eq });
  const from = vi.fn().mockReturnValue({ select });
  const getUser = vi.fn().mockResolvedValue({ data: { user }, error: authError });
  return { client: { auth: { getUser }, from } as unknown as SupabaseClient<Database>, from, eq };
}

describe("staff authorization", () => {
  it("accepts a verified user only when the matching staff row is visible", async () => {
    const mock = clientFor({ id: "staff-id" }, null, { display_name: "Baker" });
    expect(await getStaffAccess(mock.client)).toEqual({ status: "authorized", userId: "staff-id", displayName: "Baker" });
    expect(mock.eq).toHaveBeenCalledWith("user_id", "staff-id");
  });
  it("rejects missing sessions and never queries staff", async () => {
    const mock = clientFor(null, { name: "AuthSessionMissingError" }, null);
    expect(await getStaffAccess(mock.client)).toEqual({ status: "unauthenticated" });
    expect(mock.from).not.toHaveBeenCalled();
  });
  it("rejects authenticated users without a staff row", async () => {
    expect(await getStaffAccess(clientFor({ id: "other" }, null, null).client)).toEqual({ status: "forbidden" });
  });
  it("fails closed when auth or the staff lookup is unavailable", async () => {
    expect(await getStaffAccess(clientFor(null, { status: 503 }, null).client)).toEqual({ status: "unavailable" });
    expect(await getStaffAccess(clientFor({ id: "staff-id" }, null, null, { message: "database unavailable" }).client)).toEqual({ status: "unavailable" });
  });
});
