import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => { class AccessError extends Error { constructor(public status: number) { super("Access denied"); } } return { authorizedClient: vi.fn(), AccessError }; });
vi.mock("@/lib/orders/access", () => ({ authorizedClient: mocks.authorizedClient, AccessError: mocks.AccessError }));
import { PATCH } from "../src/app/api/orders/[id]/route";
const id = "00000000-0000-4000-8000-000000000001", version = "2026-06-01T15:22:30.123456+00:00";
const body = { customer_id: id, expected_updated_at: version, cake_name: "Cake", cake_size: "8 inch", servings: "", flavor: "Vanilla", frosting: "", cake_message: "", design_notes: "", special_instructions: "", order_source: "phone", pickup_at: "2026-06-02T14:00", total_price: "80.00", required_deposit: "20.00", payment_deadline: "" };
const params = { params: Promise.resolve({ id }) };
const request = (payload: unknown) => new Request("http://localhost/api/orders/1", { method: "PATCH", headers: { origin: "http://localhost", "content-type": "application/json" }, body: JSON.stringify(payload) });
beforeEach(() => { mocks.authorizedClient.mockReset(); });
it("uses the exact loaded timestamp in the atomic update and accepts a matching version", async () => {
  const maybeSingle = vi.fn().mockResolvedValue({ data: { id }, error: null });
  const select = vi.fn().mockReturnValue({ maybeSingle }); const eqVersion = vi.fn().mockReturnValue({ select }); const eqId = vi.fn().mockReturnValue({ eq: eqVersion }); const update = vi.fn().mockReturnValue({ eq: eqId });
  mocks.authorizedClient.mockResolvedValue({ supabase: { from: vi.fn().mockReturnValue({ update }) } });
  expect((await PATCH(request(body), params)).status).toBe(200); expect(eqVersion).toHaveBeenCalledWith("updated_at", version); expect(update.mock.calls[0][0]).not.toHaveProperty("expected_updated_at");
});
it("returns conflict when no row matches the version and rejects missing versions", async () => {
  const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null }); const eqVersion = vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ maybeSingle }) }); const update = vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ eq: eqVersion }) });
  mocks.authorizedClient.mockResolvedValue({ supabase: { from: vi.fn().mockReturnValue({ update }) } });
  expect((await PATCH(request(body), params)).status).toBe(409); expect((await PATCH(request({ ...body, expected_updated_at: undefined }), params)).status).toBe(400);
});
it("preserves a closed-order database rejection", async () => {
  const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: { message: "Closed orders cannot be edited" } }); const eqVersion = vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ maybeSingle }) }); const update = vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ eq: eqVersion }) });
  mocks.authorizedClient.mockResolvedValue({ supabase: { from: vi.fn().mockReturnValue({ update }) } });
  expect((await PATCH(request(body), params)).status).toBe(400);
});
