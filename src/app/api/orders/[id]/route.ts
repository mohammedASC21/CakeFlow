import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizedClient } from "@/lib/orders/access";
import { apiError, databaseMessage, sameOrigin } from "@/lib/orders/api";
import { editOrderInput } from "@/lib/validation/order-input";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { supabase } = await authorizedClient();
    if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    const parsed = editOrderInput.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the order details." }, { status: 400 });
    const { customer_id, total_price, required_deposit, expected_updated_at, ...fields } = parsed.data;
    const { data, error } = await supabase.from("orders").update({ ...fields, customer_id: customer_id!, total_price: Number(total_price), required_deposit: Number(required_deposit) }).eq("id", id).eq("updated_at", expected_updated_at).select("id").maybeSingle();
    if (error) return NextResponse.json({ error: databaseMessage(error.message) }, { status: 400 });
    if (!data) return NextResponse.json({ error: "This order changed or is no longer available. Review the latest order before editing again." }, { status: 409 });
    return NextResponse.json({ id: data.id });
  } catch (error) { return apiError(error); }
}
