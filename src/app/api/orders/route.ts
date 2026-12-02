import { z } from "zod";
import { orderRecoveryScope } from "@/lib/orders/recovery-scope";
import { NextResponse } from "next/server";
import { authorizedClient } from "@/lib/orders/access";
import { apiError, databaseMessage, sameOrigin } from "@/lib/orders/api";
import { toCents } from "@/lib/orders/money";
import { createOrderInput } from "@/lib/validation/order-input";

const input = createOrderInput.extend({ recoveryScope: z.string() });

export async function POST(request: Request) {
  try {
    const { supabase, userId } = await authorizedClient();
    if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    const parsed = input.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the order details.", safeToEdit: true }, { status: 400 });
    const { requestId, customer, order, recoveryScope } = parsed.data;
    if (recoveryScope !== orderRecoveryScope(userId)) {
      return NextResponse.json({ error: "The staff session changed. Reopen New order to continue." }, { status: 403 });
    }
    // Customer selection is represented by p_customer. Normalize decimal spellings using cents
    // before forming the JSON that the database fingerprints.
    const { customer_id: _ignoredCustomerId, ...details } = order;
    void _ignoredCustomerId;
    const p_order = { ...details, total_price: toCents(order.total_price) / 100, required_deposit: toCents(order.required_deposit) / 100 };
    const p_customer = customer.mode === "existing" ? { id: customer.id } : { full_name: customer.full_name, phone: customer.phone, email: customer.email };
    const { data, error } = await supabase.rpc("create_order_with_customer", { p_order_id: requestId, p_customer, p_order });
    if (error) {
      if (error.code === "CF001") return NextResponse.json({ error: "This request already belongs to an order with different or unverified details. Check for the original order." }, { status: 409 });
      if (error.code === "CF002") return NextResponse.json({ error: "This request was closed and cannot create an order.", closed: true }, { status: 409 });
      // Explicit PostgreSQL constraint/validation errors roll back the RPC. Transport
      // and unclassified failures are uncertain and must retain the original request.
      if (/^(?:22|23|P0)[0-9A-Z]{3}$/.test(error.code ?? "")) return NextResponse.json({ error: databaseMessage(error.message), safeToEdit: true }, { status: 400 });
      return NextResponse.json({ error: "Could not confirm whether the order was created. Check Orders or retry the original submission." }, { status: 503 });
    }
    return NextResponse.json({ id: data }, { status: 201 });
  } catch (error) { return apiError(error); }
}
