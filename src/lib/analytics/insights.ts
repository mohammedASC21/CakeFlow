import { dollars } from "@/lib/orders/money";
import { percentChange, type buildAnalytics } from "./aggregate";
import type { NamedValue } from "./types";
export type Insight = { kind: "flavor" | "size" | "orders" | "pickups" | "payments" | "method" | "customers" | "outcomes"; heading: string; finding: string; explanation: string };
function leaders(values: NamedValue[]) { const max = Math.max(0, ...values.map(v => v.value)); return max ? values.filter(v => v.value === max) : []; }
function names(items: NamedValue[]) { return items.map(x => x.label).join(", "); }
function count(n: number, singular: string, plural = `${singular}s`) { return `${n} ${n === 1 ? singular : plural}`; }
export function businessInsights(data: ReturnType<typeof buildAnalytics>, previousCollected: number | null): Insight[] {
  const result: Insight[] = [];
  const flavors = leaders(data.flavors), sizes = leaders(data.sizes), orders = leaders(data.orderWeekdays), pickups = leaders(data.pickupWeekdays), methods = leaders(data.methods);
  if (flavors.length) result.push({ kind: "flavor", heading: "Popular flavors", finding: names(flavors), explanation: `${flavors.length > 1 ? "Tied at" : "Ordered"} ${count(flavors[0].value, "time")} ${flavors.length > 1 ? "each " : ""}(${(flavors[0].value / data.eligibleCount * 100).toFixed(1)}% of eligible orders${flavors.length > 1 ? " each" : ""}).` });
  if (sizes.length) result.push({ kind: "size", heading: "Popular sizes", finding: names(sizes), explanation: `${sizes.length > 1 ? "Tied at" : "Ordered"} ${count(sizes[0].value, "time")}${sizes.length > 1 ? " each" : ""} among eligible orders.` });
  if (orders.length && data.metrics.total >= 2) result.push({ kind: "orders", heading: "Busiest order days", finding: names(orders), explanation: `${orders.length > 1 ? "Tied with" : "Highest with"} ${count(orders[0].value, "order")} placed${orders.length > 1 ? " each" : ""}.` });
  if (pickups.length && data.scheduledCount >= 2) result.push({ kind: "pickups", heading: "Scheduled pickup workload", finding: names(pickups), explanation: `${pickups.length > 1 ? "Tied with" : "Highest with"} ${count(pickups[0].value, "scheduled pickup")}${pickups.length > 1 ? " each" : ""}; this is not a count of completed pickups.` });
  const change = percentChange(data.metrics.collected, previousCollected);
  if (change !== null) result.push({ kind: "payments", heading: "Payment trend", finding: change === 0 ? "Unchanged" : `${change > 0 ? "+" : "−"}${Math.abs(change).toFixed(1)}%`, explanation: "Recorded payments compared with the preceding period." });
  if (methods.length) result.push({ kind: "method", heading: "Leading payment method", finding: names(methods), explanation: `${methods.length > 1 ? "Tied at" : "Recorded"} ${dollars(methods[0].value)}${methods.length > 1 ? " each" : ""} in payments.` });
  if (data.customers.rate !== null) result.push({ kind: "customers", heading: "Repeat customers", finding: `${data.customers.rate.toFixed(1)}%`, explanation: `${count(data.customers.repeat, "customer")} placed at least two eligible orders in this period.` });
  if (data.metrics.total) result.push({ kind: "outcomes", heading: "Unsuccessful outcomes", finding: `${data.metrics.cancellation!.toFixed(1)}% cancelled · ${data.metrics.noShow!.toFixed(1)}% no-show`, explanation: "Current outcomes of orders placed in this period." });
  return result;
}
