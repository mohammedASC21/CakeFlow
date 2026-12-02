import "server-only";
import { authorizedClient } from "@/lib/orders/access";
import type { AnalyticsOrder, AnalyticsPayment, AnalyticsPickup, RangeSelection } from "./types";

export async function getAnalyticsData(range: RangeSelection) {
  const { supabase } = await authorizedClient();
  const start = range.previous?.start ?? range.current.start;
  const orders: AnalyticsOrder[] = []; const payments: AnalyticsPayment[] = []; const pickups: AnalyticsPickup[] = [];
  for (let from = 0; ; from += 500) {
    let query = supabase.from("orders").select("id,customer_id,created_at,total_price,status,flavor,cake_size,order_source").order("id").lt("created_at", range.current.end).range(from, from + 499);
    if (start) query = query.gte("created_at", start);
    const { data, error } = await query; if (error) throw new Error("Could not load analytics orders."); orders.push(...data); if (data.length < 500) break;
  }
  for (let from = 0; ; from += 500) {
    let query = supabase.from("payments").select("id,received_at,amount,payment_method").order("id").lt("received_at", range.current.end).range(from, from + 499);
    if (start) query = query.gte("received_at", start);
    const { data, error } = await query; if (error) throw new Error("Could not load analytics payments."); payments.push(...data); if (data.length < 500) break;
  }
  for (let from = 0; ; from += 500) {
    let query = supabase.from("orders").select("id,pickup_at,status").order("id").lt("pickup_at", range.current.end).range(from, from + 499);
    if (range.current.start) query = query.gte("pickup_at", range.current.start);
    const { data, error } = await query; if (error) throw new Error("Could not load scheduled pickups."); pickups.push(...data); if (data.length < 500) break;
  }
  return { orders, payments, pickups };
}
