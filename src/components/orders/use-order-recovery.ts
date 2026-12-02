"use client";

import { useEffect, useRef, useState } from "react";
import { clearOrderRequest, readOrderRequest, recoveryKey, reserveOrderRequest } from "@/lib/orders/create-retry";

const storageError = "Order recovery storage is unavailable or unreadable. Check Orders before creating another order. Try reopening this form with browser storage enabled.";

export function useOrderRecovery(scope: string | undefined) {
  const key = scope ? recoveryKey(scope) : null;
  const [state, setState] = useState<{ ready: boolean; requestId: string | null; storageError: string }>({
    ready: false, requestId: null, storageError: "",
  });
  const originalBody = useRef<string | null>(null);

  useEffect(() => {
    if (!key) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        setState({ ready: true, requestId: readOrderRequest(localStorage, key), storageError: "" });
      } catch {
        setState({ ready: true, requestId: null, storageError });
      }
    });
    return () => { active = false; };
  }, [key]);

  async function reserve() {
    if (!key) return null;
    try {
      const next = await navigator.locks.request(key, () => reserveOrderRequest(localStorage, key, crypto.randomUUID()));
      setState({ ready: true, requestId: next.requestId, storageError: "" });
      return next;
    } catch {
      setState(previous => ({ ...previous, storageError }));
      return null;
    }
  }

  async function resolve(id: string) {
    if (!key) return;
    try {
      await navigator.locks.request(key, () => clearOrderRequest(localStorage, key, id));
      originalBody.current = null;
      setState({ ready: true, requestId: null, storageError: "" });
    } catch {
      setState(previous => ({ ...previous, storageError: "The result is known, but the browser could not clear the recovery ID. Reopen this form to check it again." }));
    }
  }

  return { ...state, originalBody, reserve, resolve };
}
