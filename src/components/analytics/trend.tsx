"use client";
import { useEffect, useRef, useState } from "react";
import { dollars } from "@/lib/orders/money";
import { axisTicks, intervalLabel } from "@/lib/analytics/chart-layout";

type TrendPoint = { label: string; payments: number; orders: number };
const valueText = (n: number, money: boolean) => money ? dollars(n) : n.toLocaleString("en-US");
export function Trend({ points, field, kind }: { points: TrendPoint[]; field: "payments" | "orders"; kind: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver(entries => { const next = Math.round(entries[0].contentRect.width); if (next > 0) setWidth(next); });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const money = field === "payments";
  const max = Math.max(0, ...points.map(point => point[field]));
  const ticks = axisTicks(max), axisMax = ticks[ticks.length - 1];
  const height = 300, left = money ? 92 : 48, right = 18, top = 20, bottom = 254, plotWidth = Math.max(1, width - left - right);
  const x = (index: number) => left + (index + 0.5) * plotWidth / points.length;
  const y = (value: number) => bottom - value / axisMax * (bottom - top);
  const barSize = Math.min(26, plotWidth / Math.max(1, points.length) * 0.72);
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(plotWidth / 75))));
  const includeYear = kind === "month" || (points.length > 0 && points[0].label.slice(0, 4) !== points[points.length - 1].label.slice(0, 4));
  return <>
    <p className="mb-2 text-xs text-muted-foreground">{kind === "week" ? "Weekly, starting Monday" : kind === "month" ? "Monthly" : "Daily"} · New York</p>
    <div ref={container} className="w-full min-w-0">
      {points.length === 0 ? <p className="py-6 text-sm text-muted-foreground">No activity for this period.</p> : <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${money ? "Payments collected" : "Orders placed"} by ${kind}; exact values are available in the table below.`} className="block h-[300px] w-full">
        {ticks.map(tick => <g key={tick}><line x1={left} y1={y(tick)} x2={width - right} y2={y(tick)} stroke={tick === 0 ? "#b7ab9c" : "#e9e3d9"} strokeWidth="1" /><text x={left - 8} y={y(tick)} dy="0.35em" textAnchor="end" fontSize="12" fill="#62584d">{valueText(tick, money)}</text></g>)}
        {money ? <><polyline fill="none" stroke="#805c43" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" points={points.map((point, index) => `${x(index)},${y(point[field])}`).join(" ")} />{points.map((point, index) => { const tooltip = `${point.label}: ${valueText(point[field], true)}`; return <circle key={point.label} cx={x(index)} cy={y(point[field])} r={Math.min(5, Math.max(1, plotWidth / points.length * 0.38))} fill="#805c43" stroke="#fffefa" strokeWidth="0.8"><title>{tooltip}</title></circle>; })}</> : points.map((point, index) => { const tooltip = `${point.label}: ${valueText(point[field], false)} orders`; return <g key={point.label}><rect x={x(index) - barSize / 2} y={y(point[field])} width={barSize} height={Math.max(0, bottom - y(point[field]))} rx="1" fill="#a67d5b" /><rect x={x(index) - barSize / 2} y={Math.min(y(point[field]), bottom - 8)} width={barSize} height={Math.max(8, bottom - y(point[field]))} fill="transparent"><title>{tooltip}</title></rect></g>; })}
        {points.map((point, index) => (index % labelEvery === 0 && (index === 0 || index === points.length - 1 || points.length - 1 - index >= labelEvery / 2)) || index === points.length - 1 ? <g key={point.label}><line x1={x(index)} y1={bottom} x2={x(index)} y2={bottom + 5} stroke="#b7ab9c" /><text x={x(index)} y={bottom + 23} textAnchor="middle" fontSize="12" fill="#62584d">{intervalLabel(point.label, kind === "month", includeYear)}</text></g> : null)}
      </svg>}
    </div>
    {points.length > 0 && <details className="mt-3 text-sm"><summary className="cursor-pointer font-medium text-[#76543d]">View chart data</summary><div className="mt-2 max-h-64 overflow-auto"><table className="w-full text-left text-sm"><thead><tr><th scope="col">Interval start</th><th scope="col">{money ? "Payments" : "Orders"}</th></tr></thead><tbody>{points.map(point => <tr key={point.label} className="border-t"><td className="py-1">{point.label}</td><td>{valueText(point[field], money)}</td></tr>)}</tbody></table></div></details>}
  </>;
}
