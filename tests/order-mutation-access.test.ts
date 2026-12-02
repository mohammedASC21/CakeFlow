import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => { class AccessError extends Error { constructor(public status: number) { super("Access denied"); } } return { from: vi.fn(), authorizedClient: vi.fn(), AccessError }; });
vi.mock("@/lib/orders/access", () => ({ authorizedClient: mocks.authorizedClient, AccessError: mocks.AccessError }));
import { PATCH as edit } from "../src/app/api/orders/[id]/route";
import { PATCH as status } from "../src/app/api/orders/[id]/status/route";
const params = { params: Promise.resolve({ id: "00000000-0000-4000-8000-000000000001" }) };
function request(origin = "http://localhost") { return new Request("http://localhost/api/orders/1", { method: "PATCH", headers: { origin, "content-type": "application/json" }, body: "{}" }); }
beforeEach(() => { mocks.from.mockReset(); mocks.authorizedClient.mockReset(); mocks.authorizedClient.mockResolvedValue({ supabase: { from: mocks.from } }); });
describe.each([["edit", edit], ["status", status]] as const)("%s mutation access", (_name, handler) => {
  it("rejects unauthenticated and non-staff requests before touching data", async () => {
    for (const code of [401, 403]) { mocks.authorizedClient.mockRejectedValueOnce(new mocks.AccessError(code)); expect((await handler(request(), params)).status).toBe(code); }
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("rejects a cross-origin request before mutation", async () => {
    expect((await handler(request("https://untrusted.example"), params)).status).toBe(403);
    expect(mocks.from).not.toHaveBeenCalled();
  });
});
