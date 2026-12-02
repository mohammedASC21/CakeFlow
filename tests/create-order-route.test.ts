import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => { class AccessError extends Error { constructor(public status: number) { super("Access denied"); } } return { rpc: vi.fn(), authorizedClient: vi.fn(), AccessError }; });
vi.mock("@/lib/orders/access", () => ({ authorizedClient: mocks.authorizedClient, AccessError: mocks.AccessError }));
import { POST } from "../src/app/api/orders/route";
import { createRequestBody } from "../src/lib/orders/create-retry";
import { orderRecoveryScope } from "../src/lib/orders/recovery-scope";
const userId = "staff";
const requestId = "00000000-0000-4000-8000-000000000001";
const input = { requestId, recoveryScope: orderRecoveryScope(userId), customer: { mode: "new", full_name: "Test", phone: "2125550100", email: "" }, order: { cake_name: "Cake", cake_size: "8 inch", servings: "", flavor: "Vanilla", frosting: "", cake_message: "", design_notes: "", special_instructions: "", order_source: "phone", pickup_at: "2026-06-01T14:00", total_price: "80.00", required_deposit: "20.00", payment_deadline: "" } };
function request(body: unknown) { return new Request("http://localhost/api/orders", { method: "POST", headers: { origin: "http://localhost", "content-type": "application/json" }, body: JSON.stringify(body) }); }
beforeEach(() => { mocks.rpc.mockReset(); mocks.authorizedClient.mockReset(); mocks.authorizedClient.mockResolvedValue({ userId, supabase: { rpc: mocks.rpc } }); });
describe("order creation retry safety", () => {
  it("retains the original payload despite subsequent edits when outcome is uncertain", () => {
    const original = createRequestBody(null, input);
    expect(createRequestBody(original, { ...input, customer: { ...input.customer, full_name: "Changed" } })).toBe(original);
  });
  it("distinguishes validation errors from uncertain RPC failures", async () => {
    const invalid = await POST(request({})); expect(invalid.status).toBe(400); expect(await invalid.json()).toMatchObject({ safeToEdit: true });
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { code: "P0001", message: "Customer not found" } });
    const rejected = await POST(request(input)); expect(rejected.status).toBe(400); expect(await rejected.json()).toMatchObject({ safeToEdit: true });
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { code: "", message: "network failed" } });
    const uncertain = await POST(request(input)); expect(uncertain.status).toBe(503); expect(await uncertain.json()).not.toHaveProperty("safeToEdit");
  });
  it("keeps the same canonical RPC arguments across equivalent retries", async () => {
    mocks.rpc.mockResolvedValue({ data: requestId, error: null });
    expect((await POST(request(input))).status).toBe(201);
    expect((await POST(request({ ...input, order: { ...input.order, total_price: "80" } }))).status).toBe(201);
    expect(mocks.rpc.mock.calls[1]).toEqual(mocks.rpc.mock.calls[0]);
  });

  it("reports payload conflicts and closed requests without accepting new details", async () => {
    mocks.rpc.mockResolvedValueOnce({ error: { code: "CF001" } });
    const conflict = await POST(request({ ...input, order: { ...input.order, cake_name: "Changed" } }));
    expect(conflict.status).toBe(409);
    expect(await conflict.json()).not.toHaveProperty("safeToEdit");
    mocks.rpc.mockResolvedValueOnce({ error: { code: "CF002" } });
    const closed = await POST(request(input));
    expect(closed.status).toBe(409);
    expect(await closed.json()).toMatchObject({ closed: true });
  });

  it("rejects a form opened under a different account before reaching the RPC", async () => {
    expect((await POST(request({ ...input, recoveryScope: orderRecoveryScope("other") }))).status).toBe(403);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("rejects unauthorized requests before mutation", async () => {
    mocks.authorizedClient.mockRejectedValueOnce(new mocks.AccessError(403));
    expect((await POST(request(input))).status).toBe(403); expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
