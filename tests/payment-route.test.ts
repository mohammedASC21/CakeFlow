import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => {
  class AccessError extends Error { constructor(public status: number) { super("Access denied"); } }
  return { rpc: vi.fn(), authorizedClient: vi.fn(), AccessError };
});
vi.mock("@/lib/orders/access", () => ({ authorizedClient: mocks.authorizedClient, AccessError: mocks.AccessError }));
import { POST } from "../src/app/api/orders/[id]/payments/route";
const orderId = "00000000-0000-4000-8000-000000000001";
const requestId = "00000000-0000-4000-8000-000000000002";
const input = { requestId, amount: "30.00", payment_method: "cash", received_at: "2026-06-01T14:00", reference: "", notes: "" };
const params = { params: Promise.resolve({ id: orderId }) };
function request(body: unknown = input, origin = "http://localhost") { return new Request("http://localhost/api/orders/1/payments", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) }); }
beforeEach(() => { mocks.rpc.mockReset(); mocks.authorizedClient.mockReset(); mocks.authorizedClient.mockResolvedValue({ supabase: { rpc: mocks.rpc }, userId: "staff" }); });
describe("payment route", () => {
  it("forwards the same id and exact details for retry; actor is not accepted from input", async () => {
    mocks.rpc.mockResolvedValue({ data: requestId, error: null });
    expect((await POST(request({ ...input, recorded_by: "other" }), params)).status).toBe(200);
    expect((await POST(request(input), params)).status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
    expect(mocks.rpc.mock.calls[0]).toEqual(mocks.rpc.mock.calls[1]);
    expect(mocks.rpc.mock.calls[0][1]).toMatchObject({ p_payment_id: requestId, p_order_id: orderId, p_amount: 30, p_received_at: "2026-06-01T18:00:00.000Z" });
    expect(mocks.rpc.mock.calls[0][1]).not.toHaveProperty("recorded_by");
  });
  it("rejects invalid and unauthorized requests before database mutation", async () => {
    mocks.authorizedClient.mockRejectedValueOnce(new mocks.AccessError(401));
    expect((await POST(request(), params)).status).toBe(401);
    mocks.authorizedClient.mockRejectedValueOnce(new mocks.AccessError(403));
    expect((await POST(request(), params)).status).toBe(403);
    expect((await POST(request(input, "https://other.example"), params)).status).toBe(403);
    expect((await POST(request({ ...input, amount: "0" }), params)).status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("reports overpayments, closed orders and mismatched retries safely", async () => {
    for (const [message, status] of [["Payment exceeds outstanding balance", 400], ["Cannot record payment for a closed order", 400], ["Payment request already used with different details", 409]] as const) {
      mocks.rpc.mockResolvedValueOnce({ data: null, error: { message } });
      expect((await POST(request(), params)).status).toBe(status);
    }
  });
});
