export const BUSINESS_TIME_ZONE = "America/New_York";
const inputFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: BUSINESS_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export function localInput(iso: string): string {
  const parts = Object.fromEntries(inputFormatter.formatToParts(new Date(iso)).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
// Search both modern New York offsets and reject gaps and overlaps instead of silently shifting times.
export function localToInstant(input: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input)) throw new Error("Enter a valid date and time.");
  const utc = Date.parse(`${input}:00Z`);
  if (!Number.isFinite(utc)) throw new Error("Enter a valid date and time.");
  const candidates = [240, 300].map(minutes => new Date(utc + minutes * 60000)).filter(date => localInput(date.toISOString()) === input);
  if (candidates.length !== 1) throw new Error(candidates.length ? "This time occurs twice when clocks change. Choose another time." : "This time does not exist in New York. Choose another time.");
  return candidates[0].toISOString();
}
export function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: BUSINESS_TIME_ZONE, dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}
