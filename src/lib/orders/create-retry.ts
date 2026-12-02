const uuid = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
type RecoveryStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function recoveryKey(scope: string) {
  return `cakeflow:order-creation:v1:${scope}`;
}

export function readOrderRequest(storage: RecoveryStorage, key: string) {
  const id = storage.getItem(key);
  if (id !== null && !uuid.test(id)) throw new Error("Invalid order recovery metadata");
  return id;
}

/** The caller holds an origin-wide Web Lock for this key while changing storage. */
export function reserveOrderRequest(storage: RecoveryStorage, key: string, id: string) {
  const existing = readOrderRequest(storage, key);
  if (existing) return { requestId: existing, reserved: false };
  storage.setItem(key, id);
  return { requestId: id, reserved: true };
}

export function clearOrderRequest(storage: RecoveryStorage, key: string, id: string) {
  if (readOrderRequest(storage, key) === id) storage.removeItem(key);
}

// The original body is kept in memory only.
export function createRequestBody(locked: string | null, request: unknown): string {
  return locked ?? JSON.stringify(request);
}
