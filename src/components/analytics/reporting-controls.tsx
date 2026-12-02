"use client";
import { useState } from "react";
import { buttonClass, inputClass } from "@/components/orders/shared";

type Props = { selected: string; start: string; end: string; today: string };
export function ReportingControls({ selected, start, end, today }: Props) {
  const [period, setPeriod] = useState(selected);
  return <form className="mt-4 flex flex-wrap items-end gap-3" action="/analytics">
    <label className="min-w-44 flex-1 text-sm font-medium">Period<select name="range" value={period} onChange={event => setPeriod(event.target.value)} className={`${inputClass} mt-1`}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="all">All time</option><option value="custom">Custom date range</option></select></label>
    {period === "custom" && <><label className="min-w-36 flex-1 text-sm font-medium">Custom start<input name="start" type="date" max={today} defaultValue={start} required className={`${inputClass} mt-1`} /></label><label className="min-w-36 flex-1 text-sm font-medium">Custom end<input name="end" type="date" max={today} defaultValue={end} required className={`${inputClass} mt-1`} /></label></>}
    <button className={buttonClass} type="submit">Apply period</button>
  </form>;
}
