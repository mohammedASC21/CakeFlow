import { z } from "zod";

export const orderStatusSchema = z.enum(["pending", "awaiting_payment", "confirmed", "in_production", "ready", "completed", "cancelled", "no_show"]);
export const paymentMethodSchema = z.enum(["cash", "card", "zelle", "other"]);
// Accept monetary input as decimal strings; PostgreSQL numeric remains authoritative.
const money = z.string().regex(/^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/, "Enter a nonnegative amount with at most two decimal places");
const cents = (value: string) => { const [whole, fraction = ""] = value.split("."); return Number(whole) * 100 + Number(fraction.padEnd(2, "0")); };
export const customerSchema = z.object({ full_name: z.string().trim().min(1), phone: z.string().trim().min(1), email: z.email().nullable().optional() });
export const orderSchema = z.object({
  customer_id: z.uuid(), cake_name: z.string().trim().min(1), cake_size: z.string().trim().min(1),
  servings: z.number().int().positive().nullable().optional(), flavor: z.string().trim().min(1),
  frosting: z.string().nullable().optional(), cake_message: z.string().nullable().optional(), design_notes: z.string().nullable().optional(), special_instructions: z.string().nullable().optional(),
  order_source: z.enum(["phone", "walk_in"]), pickup_at: z.iso.datetime({ offset: true }),
  total_price: money, required_deposit: money, payment_deadline: z.iso.datetime({ offset: true }).nullable().optional(),
}).refine(data => cents(data.required_deposit) <= cents(data.total_price), { path: ["required_deposit"], message: "Deposit cannot exceed total price" });
export const paymentSchema = z.object({ order_id: z.uuid(), amount: money.refine(value => cents(value) > 0, "Payment must be greater than zero"), payment_method: paymentMethodSchema, reference: z.string().nullable().optional(), notes: z.string().nullable().optional(), received_at: z.iso.datetime({ offset: true }).optional() });
