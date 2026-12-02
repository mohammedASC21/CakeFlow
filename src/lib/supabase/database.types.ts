export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];
// Maintained alongside the migration. Regenerate from Supabase after schema changes.
export type OrderStatus = "pending" | "awaiting_payment" | "confirmed" | "in_production" | "ready" | "completed" | "cancelled" | "no_show";
export type PaymentMethod = "cash" | "card" | "zelle" | "other";
export type OrderSource = "phone" | "walk_in";
type Staff = { user_id: string; display_name: string; created_at: string };
type Customer = { id: string; full_name: string; phone: string; email: string | null; created_at: string; updated_at: string };
type Order = { id: string; order_number: number; customer_id: string; cake_name: string; cake_size: string; servings: number | null; flavor: string; frosting: string | null; cake_message: string | null; design_notes: string | null; special_instructions: string | null; order_source: OrderSource; pickup_at: string; total_price: number; required_deposit: number; payment_deadline: string | null; status: OrderStatus; created_by: string; created_at: string; updated_at: string };
type Payment = { id: string; order_id: string; amount: number; payment_method: PaymentMethod; reference: string | null; notes: string | null; received_at: string; recorded_by: string; created_at: string };
type StatusHistory = { id: string; order_id: string; previous_status: OrderStatus | null; new_status: OrderStatus; changed_by: string; changed_at: string };
export type { Staff, Customer, Order, Payment, StatusHistory };
type Relationship<Name extends string, Column extends string, Relation extends string, ReferencedColumn extends string, One extends boolean = false> = {
  foreignKeyName: Name; columns: [Column]; isOneToOne: One; referencedRelation: Relation; referencedColumns: [ReferencedColumn];
};
type Table<Row, Insert, Update, Relationships extends { foreignKeyName: string; columns: string[]; isOneToOne: boolean; referencedRelation: string; referencedColumns: string[] }[] = []> = { Row: Row; Insert: Insert; Update: Update; Relationships: Relationships };
export type Database = { public: {
  Tables: {
    staff: Table<Staff, never, never, [Relationship<"staff_user_id_fkey", "user_id", "users", "id", true>]>;
    customers: Table<Customer, Pick<Customer, "full_name" | "phone"> & Partial<Pick<Customer, "email">>, Partial<Pick<Customer, "full_name" | "phone" | "email">>>;
    orders: Table<Order, Pick<Order, "customer_id" | "cake_name" | "cake_size" | "flavor" | "order_source" | "pickup_at" | "total_price" | "required_deposit" | "created_by"> & Partial<Pick<Order, "servings" | "frosting" | "cake_message" | "design_notes" | "special_instructions" | "payment_deadline">>, Partial<Omit<Order, "id" | "order_number" | "created_by" | "created_at" | "updated_at">>, [Relationship<"orders_customer_id_fkey", "customer_id", "customers", "id">, Relationship<"orders_created_by_fkey", "created_by", "staff", "user_id">]>;
    payments: Table<Payment, Pick<Payment, "order_id" | "amount" | "payment_method" | "recorded_by"> & Partial<Pick<Payment, "reference" | "notes" | "received_at">>, never, [Relationship<"payments_order_id_fkey", "order_id", "orders", "id">, Relationship<"payments_recorded_by_fkey", "recorded_by", "staff", "user_id">]>;
    status_history: Table<StatusHistory, never, never, [Relationship<"status_history_order_id_fkey", "order_id", "orders", "id">, Relationship<"status_history_changed_by_fkey", "changed_by", "staff", "user_id">]>;
  };
  Views: Record<string, never>;
  Functions: { close_order_creation_request: { Args: { p_order_id: string }; Returns: string | null }; record_payment_once: { Args: { p_payment_id: string; p_order_id: string; p_amount: number; p_method: PaymentMethod; p_received_at: string; p_reference: string | null; p_notes: string | null }; Returns: string }; is_staff: { Args: Record<string, never>; Returns: boolean }; create_order_with_customer: { Args: { p_order_id: string; p_customer: Json; p_order: Json }; Returns: string } };
  Enums: { order_status: OrderStatus; payment_method: PaymentMethod; order_source: OrderSource };
  CompositeTypes: Record<string, never>;
} };
