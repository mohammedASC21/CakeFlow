import { NextResponse } from "next/server";
import { AccessError } from "./access";

export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return !!origin && origin === new URL(request.url).origin;
}
export function apiError(error: unknown) {
  if (error instanceof AccessError) return NextResponse.json({ error: error.message }, { status: error.status });
  return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}
export function databaseMessage(message: string) {
  const messages = ["Required deposit has not been received", "Outstanding balance remains", "Closed orders cannot be edited", "Total price cannot be less than recorded payments", "A customer with this phone number already exists. Select the existing customer.", "Customer not found", "Invalid order status transition"];
  return messages.find(item => message.includes(item)) ?? "Unable to save. Check the details and try again.";
}
