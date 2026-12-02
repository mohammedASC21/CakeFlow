import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearOrderRequest, readOrderRequest, recoveryKey, reserveOrderRequest } from "../src/lib/orders/create-retry";
import { orderRecoveryScope } from "../src/lib/orders/recovery-scope";

const mocks = vi.hoisted(() => {
  class AccessError extends Error { constructor(public status: number) { super("Access denied"); } }
  return { rpc: vi.fn(), from: vi.fn(), authorize: vi.fn(), AccessError };
});
vi.mock("@/lib/orders/access", () => ({ authorizedClient: mocks.authorize, AccessError: mocks.AccessError }));
import { GET, POST } from "../src/app/api/orders/recovery/route";

const id = "00000000-0000-4000-8000-000000000001";
const laterId = "00000000-0000-4000-8000-000000000002";
const userId = "staff";
const scope = orderRecoveryScope(userId);
const key = recoveryKey(scope);
const url = "http://localhost/api/orders/recovery";
const lookup = (requestScope = scope) => GET(new Request(`${url}?${new URLSearchParams({ requestId: id, scope: requestScope })}`));
const close = (origin = "http://localhost") => POST(new Request(url, {
  method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ requestId: id, scope }),
}));

function browserStorage() {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => data.set(key, value), removeItem: (key: string) => data.delete(key) };
}

describe("browser recovery metadata (offline)", () => {
  it("survives form remount, scopes by staff and project, and reserves the same ID on repeat", () => {
    const storage = browserStorage();
    expect(reserveOrderRequest(storage, key, id)).toEqual({ requestId: id, reserved: true });
    expect(storage.getItem(key)).toBe(id);
    expect(readOrderRequest(storage, key)).toBe(id);
    expect(reserveOrderRequest(storage, key, laterId)).toEqual({ requestId: id, reserved: false });
    expect(readOrderRequest(storage, recoveryKey(orderRecoveryScope("other")))).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://other-project.example");
    try { expect(readOrderRequest(storage, recoveryKey(orderRecoveryScope(userId)))).toBeNull(); }
    finally { vi.unstubAllEnvs(); }
  });

  it("only clears the expected ID and keeps a subsequent reservation", () => {
    const storage = browserStorage();
    reserveOrderRequest(storage, key, id);
    clearOrderRequest(storage, key, id);
    reserveOrderRequest(storage, key, laterId);
    clearOrderRequest(storage, key, id);
    expect(readOrderRequest(storage, key)).toBe(laterId);
  });

  it("fails closed on malformed metadata or failed storage writes", () => {
    const storage = browserStorage();
    expect(readOrderRequest(storage, key)).toBeNull();
    storage.setItem(key, "{}");
    expect(() => reserveOrderRequest(storage, key, id)).toThrow(/invalid/i);
    expect(storage.getItem(key)).toBe("{}");
    expect(() => reserveOrderRequest({ ...browserStorage(), setItem() { throw new Error("quota"); } }, key, id)).toThrow("quota");
  });
});

describe("order recovery routes (mocked)", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.authorize.mockResolvedValue({ userId, supabase: { from: mocks.from, rpc: mocks.rpc } });
  });

  it("recovers an existing order without any mutation after an uncertain response", async () => {
    const owner = vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data: { id }, error: null }) });
    const eq = vi.fn().mockReturnValue({ eq: owner });
    mocks.from.mockReturnValue({ select: vi.fn().mockReturnValue({ eq }) });
    expect(await (await lookup()).json()).toEqual({ id });
    expect(eq).toHaveBeenCalledWith("id", id);
    expect(owner).toHaveBeenCalledWith("created_by", userId);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("returns a missing lookup as unresolved and delegates explicit closure to the RPC", async () => {
    const owner = vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) });
    mocks.from.mockReturnValue({ select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ eq: owner }) }) });
    const response = await lookup();
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.json()).toEqual({ id: null });
    expect(mocks.rpc).not.toHaveBeenCalled();
    mocks.rpc.mockResolvedValueOnce({ data: null, error: null }).mockResolvedValueOnce({ data: id, error: null });
    expect(await (await close()).json()).toEqual({ id: null });
    expect(await (await close()).json()).toEqual({ id });
    expect(mocks.rpc).toHaveBeenCalledWith("close_order_creation_request", { p_order_id: id });
  });

  it("denies anonymous, non-staff, stale-account and cross-origin requests", async () => {
    mocks.authorize.mockRejectedValueOnce(new mocks.AccessError(401)).mockRejectedValueOnce(new mocks.AccessError(403));
    expect((await lookup()).status).toBe(401);
    expect((await close()).status).toBe(403);
    expect((await lookup(orderRecoveryScope("different"))).status).toBe(403);
    expect((await close("https://other.example")).status).toBe(403);
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
