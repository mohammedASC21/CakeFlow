import { NextResponse } from "next/server";
import { authorizedClient } from "@/lib/orders/access";
import { apiError, databaseMessage, sameOrigin } from "@/lib/orders/api";
import { createOrderInput } from "@/lib/validation/order-input";

export async function POST(request: Request) {
  try {
    const { supabase } = await authorizedClient();
    if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    const parsed = createOrderInput.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the order details." }, { status: 400 });
    const { requestId, customer, order } = parsed.data;
    const p_customer = customer.mode === "existing" ? { id: customer.id } : { full_name: customer.full_name, phone: customer.phone, email: customer.email };
    const { data, error } = await supabase.rpc("create_order_with_customer", { p_order_id: requestId, p_customer, p_order: order });
    if (error) return NextResponse.json({ error: databaseMessage(error.message) }, { status: 400 });
    return NextResponse.json({ id: data }, { status: 201 });
  } catch (error) { return apiError(error); }
}
