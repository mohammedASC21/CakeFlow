import { afterEach, describe, expect, it, vi } from "vitest";
import { updateProductionStatus } from "@/lib/operations/status-update";
afterEach(() => vi.unstubAllGlobals());
describe("pickup status requests", () => {
  it.each(["completed", "no_show"] as const)("sends an expected ready status when marking %s", async status => {
    const request = vi.fn().mockResolvedValue(new Response(null, { status: 200 })); vi.stubGlobal("fetch", request);
    expect(await updateProductionStatus("id", "ready", status)).toBeNull();
    expect(request).toHaveBeenCalledWith("/api/orders/id/status", expect.objectContaining({ method: "PATCH", body: JSON.stringify({ status, expectedStatus: "ready" }) }));
  });
  it("reports stale and uncertain responses", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(null, { status: 409 })).mockRejectedValueOnce(new Error("offline")));
    expect(await updateProductionStatus("id", "ready", "completed")).toContain("changed");
    expect(await updateProductionStatus("id", "ready", "no_show")).toContain("Could not confirm");
  });
});
