import { localToInstant } from "@/lib/orders/dates";
import { addCalendarDays, businessDateKey } from "@/lib/operations/overview";
import type { Period, RangeSelection } from "./types";

export function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value && value >= "1900-01-01";
}
export function midnight(date: string): string { return localToInstant(`${date}T00:00`); }
export function makePeriod(startDate: string | null, endDate: string, now: Date): Period {
  const today = businessDateKey(now);
  const days = startDate ? Math.round((Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86400000) + 1 : null;
  return { startDate, endDate, days, start: startDate ? midnight(startDate) : null, end: endDate === today ? new Date(now.getTime() + 1).toISOString() : midnight(addCalendarDays(endDate, 1)) };
}
export function selectRange(params: { range?: string; start?: string; end?: string }, now: Date): RangeSelection {
  const today = businessDateKey(now); const preset = params.range || "30";
  if (!["7", "30", "90", "all", "custom"].includes(preset)) throw new Error("Choose a valid reporting period.");
  let start: string | null = null; let end = today;
  if (preset === "custom") {
    if (!params.start || !params.end || !validDate(params.start) || !validDate(params.end)) throw new Error("Enter valid start and end dates.");
    if (params.start > params.end) throw new Error("The start date must be on or before the end date.");
    if (params.end > today) throw new Error("The end date cannot be after today in New York.");
    start = params.start; end = params.end;
  } else if (preset !== "all") start = addCalendarDays(today, 1 - Number(preset));
  const current = makePeriod(start, end, now);
  if (current.days && start && addCalendarDays(start, -current.days) < "1900-01-01") throw new Error("Choose a shorter or more recent range for comparison.");
  const previous = current.days && start ? makePeriod(addCalendarDays(start, -current.days), addCalendarDays(start, -1), now) : null;
  return { current, previous, preset, today };
}
export function inPeriod(instant: string, period: Period) { return (!period.start || Date.parse(instant) >= Date.parse(period.start)) && Date.parse(instant) < Date.parse(period.end); }
export function intervalKind(days: number): "day" | "week" | "month" { return days <= 31 ? "day" : days <= 120 ? "week" : "month"; }
export function intervalKey(date: string, kind: "day" | "week" | "month") {
  if (kind === "day") return date;
  if (kind === "month") return `${date.slice(0, 7)}-01`;
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addCalendarDays(date, -((weekday + 6) % 7));
}
export function nextInterval(date: string, kind: "day" | "week" | "month") {
  if (kind !== "month") return addCalendarDays(date, kind === "week" ? 7 : 1);
  const d = new Date(`${date}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 10);
}
