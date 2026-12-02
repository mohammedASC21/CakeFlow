import { dollars } from "@/lib/orders/money";
import { barWidth } from "@/lib/analytics/chart-layout";
export { Trend } from "./trend";
import type { NamedValue } from "@/lib/analytics/types";

const colors = ["#805c43", "#a67d5b", "#c8a77f", "#d9c7ac", "#8d9b85", "#a3aebe", "#d3ad94"];
const outcomeColors: Record<string, string> = { Completed: "#60856b", Active: "#6686a0", Cancelled: "#ad7069", "No-show": "#b98b4f" };
const valueText = (n: number, money: boolean) => money ? dollars(n) : n.toLocaleString("en-US");

export function Bars({ data, money = false, percent = false, total }: { data: NamedValue[]; money?: boolean; percent?: boolean; total?: number }) {
  const max = Math.max(0, ...data.map(d => d.value));
  const denominator = total ?? data.reduce((sum, item) => sum + item.value, 0);
  if (!max) return <p className="py-6 text-sm text-muted-foreground">No activity for this period.</p>;
  return <>
    <p className="mb-4 text-xs leading-5 text-muted-foreground">{percent ? "Bar length represents the share of the total." : "Bar length is relative to the busiest day."}</p>
    <ul className="space-y-4">{data.map((item, i) => {
      const formatted = valueText(item.value, money);
      const percentage = denominator > 0 ? item.value / denominator * 100 : 0;
      const label = `${item.label}: ${formatted}${percent ? ` · ${percentage.toFixed(1)}%` : ""}`;
      return <li key={item.label}>
        <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm"><span className="break-words font-medium">{item.label}</span><span>{formatted}{percent ? ` · ${percentage.toFixed(1)}%` : ""}</span></div>
        <div className="mt-1.5 h-3 rounded-full bg-[#eee9e0]" title={label}><div className="h-full rounded-full" style={{ width: `${barWidth(item.value, percent ? denominator : max)}%`, backgroundColor: colors[i % colors.length] }} /></div>
      </li>;
    })}</ul>
  </>;
}

export function Donut({ data }: { data: NamedValue[] }) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  if (!total) return <p className="py-6 text-sm text-muted-foreground">No orders placed in this period.</p>;
  return <div className="flex flex-wrap items-center gap-6"><svg viewBox="0 0 120 120" role="img" aria-label={`Order outcomes, ${total} orders. Exact values are in the legend.`} className="size-36 shrink-0 -rotate-90"><circle cx="60" cy="60" r="45" fill="none" stroke="#eee9e0" strokeWidth="18" />{data.map((item, i) => {
    const part = item.value / total * 100;
    const previous = data.slice(0, i).reduce((sum, entry) => sum + entry.value / total * 100, 0);
    const tooltip = `${item.label}: ${item.value} (${part.toFixed(1)}%)`;
    return <circle key={item.label} cx="60" cy="60" r="45" pathLength="100" fill="none" stroke={outcomeColors[item.label] ?? colors[i % colors.length]} strokeWidth="18" strokeDasharray={`${part} ${100 - part}`} strokeDashoffset={-previous}><title>{tooltip}</title></circle>;
  })}</svg><ul className="min-w-40 flex-1 space-y-2">{data.map((item, i) => <li key={item.label} className="flex justify-between gap-4 text-sm"><span className="flex items-center gap-2"><span aria-hidden="true" className="size-3 rounded-sm" style={{ backgroundColor: outcomeColors[item.label] ?? colors[i % colors.length] }} />{item.label}</span><span>{item.value} · {(item.value / total * 100).toFixed(1)}%</span></li>)}</ul></div>;
}
