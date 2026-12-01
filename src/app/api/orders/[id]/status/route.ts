import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizedClient } from "@/lib/orders/access";
import { apiError, databaseMessage, sameOrigin } from "@/lib/orders/api";
import { orderStatusSchema } from "@/lib/validation/orders";

const input = z.object({ status: orderStatusSchema, expectedStatus: orderStatusSchema });
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { supabase } = await authorizedClient();
    if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    const parsed = input.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    const { data, error } = await supabase.from("orders").update({ status: parsed.data.status }).eq("id", id).eq("status", parsed.data.expectedStatus).select("id").maybeSingle();
    if (error) return NextResponse.json({ error: databaseMessage(error.message) }, { status: 400 });
    if (!data) return NextResponse.json({ error: "The order changed or no longer exists. Refresh and try again." }, { status: 409 });
    return NextResponse.json({ id: data.id });
  } catch (error) { return apiError(error); }
}
