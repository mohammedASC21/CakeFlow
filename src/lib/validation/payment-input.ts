import { z } from "zod";
import { localToInstant } from "../orders/dates";
import { paymentSchema } from "./orders";

// The browser supplies a New York wall time; ambiguous and nonexistent times are rejected.
export const paymentInputSchema = z.object({
  requestId: z.uuid(), order_id: z.uuid(), amount: paymentSchema.shape.amount,
  payment_method: paymentSchema.shape.payment_method,
  received_at: z.string().transform((value, ctx) => {
    try { return localToInstant(value); } catch (error) {
      ctx.addIssue({ code: "custom", message: error instanceof Error ? error.message : "Enter a valid date and time." });
      return z.NEVER;
    }
  }),
  reference: z.string().trim().max(500).transform(value => value || null),
  notes: z.string().trim().max(4000).transform(value => value || null),
});
export type PaymentInput = z.input<typeof paymentInputSchema>;
