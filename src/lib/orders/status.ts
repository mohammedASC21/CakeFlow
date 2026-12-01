import type { OrderStatus } from "../supabase/database.types";
export const statusLabels: Record<OrderStatus, string> = { pending: "Pending", awaiting_payment: "Awaiting payment", confirmed: "Confirmed", in_production: "In production", ready: "Ready", completed: "Completed", cancelled: "Cancelled", no_show: "No-show" };
export const closedStatuses: OrderStatus[] = ["completed", "cancelled", "no_show"];
export const isClosed = (status: OrderStatus) => closedStatuses.includes(status);
