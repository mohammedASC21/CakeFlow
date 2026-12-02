import { CakeSlice, CalendarDays, ChartNoAxesCombined, CircleAlert, CreditCard, Ruler, ShoppingBag, Users } from "lucide-react";
import type { Insight } from "@/lib/analytics/insights";
const icons = { flavor: CakeSlice, size: Ruler, orders: CalendarDays, pickups: ShoppingBag, payments: ChartNoAxesCombined, method: CreditCard, customers: Users, outcomes: CircleAlert };
export function InsightCards({ insights }: { insights: Insight[] }) {
  if (!insights.length) return <p className="mt-4 text-sm text-muted-foreground">Not enough activity in this period to identify patterns yet.</p>;
  return <ul className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{insights.map(insight => { const Icon = icons[insight.kind]; return <li key={insight.kind} className="min-w-0 rounded-xl border bg-[#fbf9f4] p-4"><div className="flex items-center gap-2 text-[#80634c]"><Icon size={16} aria-hidden="true" /><h3 className="text-xs font-semibold uppercase tracking-wide">{insight.heading}</h3></div><p className="mt-3 break-words text-lg font-semibold leading-6 text-[#382c22]">{insight.finding}</p><p className="mt-2 text-sm leading-5 text-muted-foreground">{insight.explanation}</p></li>; })}</ul>;
}
