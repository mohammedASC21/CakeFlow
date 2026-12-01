import { createClient, type QueryData } from "@supabase/supabase-js";
import { expect, expectTypeOf, it } from "vitest";
import type { Database } from "../src/lib/supabase/database.types";

it("types foreign-key joins in both directions", () => {
  const client = createClient<Database>("https://example.com", "unused");
  const query = client.from("orders").select("id, customers(full_name), staff(display_name), payments(amount), status_history(new_status)");
  expect(query).toBeDefined();
  type Joined = QueryData<typeof query>[number];
  expectTypeOf<Joined["customers"]>().toEqualTypeOf<{ full_name: string }>();
  expectTypeOf<Joined["staff"]>().toEqualTypeOf<{ display_name: string }>();
  expectTypeOf<Joined["payments"]>().toEqualTypeOf<{ amount: number }[]>();
  expectTypeOf<Joined["status_history"]>().toEqualTypeOf<{ new_status: Database["public"]["Enums"]["order_status"] }[]>();
  const payment = client.from("payments").select("orders(cake_name), staff(display_name)");
  expect(payment).toBeDefined();
  type JoinedPayment = QueryData<typeof payment>[number];
  expectTypeOf<JoinedPayment["orders"]>().toEqualTypeOf<{ cake_name: string }>();
  expectTypeOf<JoinedPayment["staff"]>().toEqualTypeOf<{ display_name: string }>();
});
