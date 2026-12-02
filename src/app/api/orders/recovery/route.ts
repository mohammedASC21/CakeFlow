import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizedClient } from "@/lib/orders/access";
import { apiError, sameOrigin } from "@/lib/orders/api";
import { orderRecoveryScope } from "@/lib/orders/recovery-scope";

const input = z.object({ requestId: z.uuid(), scope: z.string() });
const noStore = { headers: { "Cache-Control": "private, no-store" } };

export async function GET(request: Request) {
  try {
    const { supabase, userId } = await authorizedClient();
    const params = new URL(request.url).searchParams;
    const parsed = input.safeParse({ requestId: params.get("requestId"), scope: params.get("scope") });
    if (!parsed.success) return NextResponse.json({ error: "Invalid recovery request." }, { ...noStore, status: 400 });
    if (parsed.data.scope !== orderRecoveryScope(userId)) {
      return NextResponse.json({ error: "This recovery request belongs to a different session. Reopen New order." }, { ...noStore, status: 403 });
    }

    const { data, error } = await supabase.from("orders").select("id")
      .eq("id", parsed.data.requestId).eq("created_by", userId).maybeSingle();
    if (error) throw error;
    return NextResponse.json({ id: data?.id ?? null }, noStore);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const { supabase, userId } = await authorizedClient();
    if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { ...noStore, status: 403 });
    const parsed = input.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Invalid recovery request." }, { ...noStore, status: 400 });
    if (parsed.data.scope !== orderRecoveryScope(userId)) {
      return NextResponse.json({ error: "This recovery request belongs to a different session. Reopen New order." }, { ...noStore, status: 403 });
    }

    const { data, error } = await supabase.rpc("close_order_creation_request", { p_order_id: parsed.data.requestId });
    if (error) throw error;
    return NextResponse.json({ id: data ?? null }, noStore);
  } catch (error) {
    return apiError(error);
  }
}
