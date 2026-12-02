import type { OrderSource, OrderStatus, PaymentMethod } from "@/lib/supabase/database.types";
export type AnalyticsOrder = { id: string; customer_id: string; created_at: string; total_price: number; status: OrderStatus; flavor: string; cake_size: string; order_source: OrderSource };
export type AnalyticsPayment = { id: string; received_at: string; amount: number; payment_method: PaymentMethod };
export type AnalyticsPickup = { id: string; pickup_at: string; status: OrderStatus };
export type Period = { start: string | null; end: string; startDate: string | null; endDate: string; days: number | null };
export type RangeSelection = { current: Period; previous: Period | null; preset: string; today: string };
export type NamedValue = { label: string; value: number };
