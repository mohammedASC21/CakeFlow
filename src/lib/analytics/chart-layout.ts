// These helpers use only chart data, not the browser clock or local timezone.
export function axisStep(maximum: number, integer: boolean): number {
  if (maximum <= 0) return 1;
  const raw = maximum / 4;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const scaled = raw / magnitude;
  const nice = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10;
  const step = nice * magnitude;
  return integer ? Math.max(1, Math.ceil(step)) : step;
}
export function axisTicks(maximum: number): number[] {
  // Both order counts and payment amounts are stored as integers (cents).
  const step = axisStep(maximum, true);
  const intervals = maximum > 0 ? Math.ceil(maximum / step) : 1;
  return Array.from({ length: intervals + 1 }, (_, i) => i * step);
}
export function intervalLabel(key: string, monthly: boolean, includeYear: boolean): string {
  const [year, month, day] = key.split("-");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthName = months[Number(month) - 1] ?? month;
  return `${monthName}${monthly ? "" : ` ${Number(day)}`}${includeYear ? ` '${year.slice(-2)}` : ""}`;
}
export function barWidth(value: number, denominator: number): number {
  return denominator > 0 ? Math.max(0, Math.min(100, value / denominator * 100)) : 0;
}
