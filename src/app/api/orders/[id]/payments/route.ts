import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizedClient } from "@/lib/orders/access";
import { apiError, sameOrigin } from "@/lib/orders/api";
import { paymentInputSchema } from "@/lib/validation/payment-input";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { supabase } = await authorizedClient();
    if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    const parsed = paymentInputSchema.safeParse({ ...await request.json().catch(() => ({})), order_id: id });
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the payment details." }, { status: 400 });
    const { requestId, amount, payment_method, received_at, reference, notes } = parsed.data;
    const { data, error } = await supabase.rpc("record_payment_once", { p_payment_id: requestId, p_order_id: id, p_amount: Number(amount), p_method: payment_method, p_received_at: received_at, p_reference: reference, p_notes: notes });
    if (error) {
      if (error.message.includes("Payment exceeds outstanding balance")) return NextResponse.json({ error: "The payment exceeds the outstanding balance. Refresh the order and check the amount." }, { status: 400 });
      if (error.message.includes("Cannot record payment for a closed order")) return NextResponse.json({ error: "This order is closed and cannot accept payments." }, { status: 400 });
      if (error.message.includes("Order not found")) return NextResponse.json({ error: "Order not found." }, { status: 404 });
      if (error.message.includes("Payment request already used")) return NextResponse.json({ error: "This payment request was already used with different details. Check payment history before trying again." }, { status: 409 });
      return NextResponse.json({ error: "Unable to record the payment. Retry with the same details, or contact an administrator." }, { status: 503 });
    }
    return NextResponse.json({ id: data });
  } catch (error) { return apiError(error); }
}
