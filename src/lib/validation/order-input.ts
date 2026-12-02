import { z } from "zod";
import { localToInstant } from "../orders/dates";
import { toCents } from "../orders/money";

const optionalText = z.string().trim().max(4000).transform(value => value || null);
const localDate = z.string().transform((value, context) => {
  try { return localToInstant(value); } catch (error) { context.addIssue({ code: "custom", message: error instanceof Error ? error.message : "Invalid date" }); return z.NEVER; }
});
const amount = z.string().refine(value => { try { toCents(value); return true; } catch { return false; } }, "Enter a valid amount with up to two decimal places.");
export const orderInputSchema = z.object({
  customer_id: z.uuid().optional(), cake_name: z.string().trim().min(1, "Cake name is required.").max(200), cake_size: z.string().trim().min(1, "Cake size is required.").max(100),
  servings: z.string().regex(/^(?:[1-9]\d{0,6})?$/, "Enter a positive whole number.").transform(value => value ? Number(value) : null),
  flavor: z.string().trim().min(1, "Flavor is required.").max(200), frosting: optionalText, cake_message: optionalText, design_notes: optionalText, special_instructions: optionalText,
  order_source: z.enum(["phone", "walk_in"]), pickup_at: localDate, total_price: amount, required_deposit: amount,
  payment_deadline: z.union([z.literal(""), localDate]).transform(value => value || null),
}).refine(value => { try { return toCents(value.required_deposit) <= toCents(value.total_price); } catch { return true; } }, { path: ["required_deposit"], message: "Deposit cannot exceed total price." });
const customerInput = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("existing"), id: z.uuid() }),
  z.object({ mode: z.literal("new"), full_name: z.string().trim().min(1, "Customer name is required.").max(200), phone: z.string().trim().refine(value => value.replace(/\D/g, "").length >= 7, "Enter a valid phone number.").refine(value => value.length <= 40), email: z.union([z.literal(""), z.email()]) }),
]);
export const createOrderInput = z.object({ requestId: z.uuid(), customer: customerInput, order: orderInputSchema });
export const editOrderInput = orderInputSchema.safeExtend({ expected_updated_at: z.iso.datetime({ offset: true }) }).refine(value => !!value.customer_id, { path: ["customer_id"], message: "Choose a customer." });
