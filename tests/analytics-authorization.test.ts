import { beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const authorize = vi.hoisted(() => vi.fn());
vi.mock("@/lib/orders/access", () => ({ authorizedClient: authorize }));
import { getAnalyticsData } from "@/lib/analytics/queries";
import { selectRange } from "@/lib/analytics/dates";
beforeEach(() => { authorize.mockReset(); });
it("fails closed before querying when staff access is denied", async () => {
  authorize.mockRejectedValue(new Error("Staff access required"));
  await expect(getAnalyticsData(selectRange({}, new Date("2026-03-08T16:00:00Z")))).rejects.toThrow("Staff access required");
  expect(authorize).toHaveBeenCalledOnce();
});
it("pages orders, payments, and scheduled pickups independently", async () => {
  const calls: string[] = [];
  const client = { from(table: string) {
    let selection = "", from = 0;
    const query = {
      select(value: string) { selection = value; return query; },
      order() { return query; }, lt() { return query; }, gte() { return query; },
      range(value: number) { from = value; calls.push(`${table}:${selection}:${from}`); return query; },
      then(resolve: (value: { data: object[]; error: null }) => unknown) { return Promise.resolve(resolve({ data: from === 0 ? Array.from({ length: 500 }, () => ({})) : [{}], error: null })); },
    };
    return query;
  } };
  authorize.mockResolvedValue({ supabase: client });
  const data = await getAnalyticsData(selectRange({}, new Date("2026-03-08T16:00:00Z")));
  expect(data.orders).toHaveLength(501); expect(data.payments).toHaveLength(501); expect(data.pickups).toHaveLength(501);
  expect(calls).toHaveLength(6); expect(calls.filter(call => call.endsWith(":500"))).toHaveLength(3);
  expect(calls.every(call => !call.includes("phone") && !call.includes("notes"))).toBe(true);
});
