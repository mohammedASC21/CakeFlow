import { afterEach, describe, expect, it, vi } from "vitest";
import { updateProductionStatus } from "@/lib/operations/status-update";
afterEach(() => vi.unstubAllGlobals());
describe("production status requests", () => {
  it("sends the expected and desired statuses to the existing endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 })); vi.stubGlobal("fetch", fetchMock);
    expect(await updateProductionStatus("123", "confirmed", "in_production")).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith("/api/orders/123/status", expect.objectContaining({ method: "PATCH", body: JSON.stringify({ status: "in_production", expectedStatus: "confirmed" }) }));
  });
  it("asks for a refresh after stale, rejected, or uncertain updates", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(null, { status: 409 })).mockResolvedValueOnce(new Response(JSON.stringify({ error: "Required deposit has not been received" }), { status: 400 })).mockRejectedValueOnce(new Error("offline")));
    expect(await updateProductionStatus("1", "confirmed", "in_production")).toContain("changed");
    expect(await updateProductionStatus("1", "confirmed", "in_production")).toContain("Required deposit");
    expect(await updateProductionStatus("1", "confirmed", "in_production")).toContain("Could not confirm");
  });
});
