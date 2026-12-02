import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { Bars, Donut, Trend } from "@/components/analytics/charts";
import { axisTicks, barWidth, intervalLabel } from "@/lib/analytics/chart-layout";

const points = [{ label: "2026-03-01", payments: 12345, orders: 3 }, { label: "2026-03-02", payments: 0, orders: 0 }];
describe("analytics chart rendering", () => {
  it("renders each SVG title as one uninterrupted text node for both trends and outcomes", () => {
    const output = [renderToString(<Trend points={points} field="payments" kind="day" />), renderToString(<Trend points={points} field="orders" kind="day" />), renderToString(<Donut data={[{ label: "Completed", value: 1 }, { label: "Active", value: 2 }, { label: "Cancelled", value: 1 }, { label: "No-show", value: 0 }]} />)].join("");
    const titles = [...output.matchAll(/<title>(.*?)<\/title>/g)].map(match => match[1]);
    expect(titles).toContain("2026-03-01: $123.45");
    expect(titles).toContain("2026-03-01: 3 orders");
    expect(titles).toContain("Completed: 1 (25.0%)");
    expect(titles.every(title => !title.includes("<!--"))).toBe(true);
    for (const color of ["#60856b", "#6686a0", "#ad7069", "#b98b4f"]) expect(output).toContain(color);
  });
  it("uses percentage-of-total widths and labels relative weekday scales", () => {
    const bars = renderToString(<Bars data={[{ label: "Chocolate", value: 2 }, { label: "Vanilla", value: 1 }]} percent total={4} />);
    expect(bars).toContain("width:50%"); expect(bars).toContain("width:25%"); expect(bars).toContain("50.0%");
    expect(renderToString(<Bars data={[{ label: "Monday", value: 2 }]} />)).toContain("relative to the busiest day");
    expect(barWidth(1, 0)).toBe(0);
  });
  it("produces integer ticks, a zero baseline, and stable date labels", () => {
    expect(axisTicks(3)).toEqual([0, 1, 2, 3]);
    expect(axisTicks(12345)).toEqual([0, 5000, 10000, 15000]);
    expect(axisTicks(0)).toEqual([0, 1]);
    expect(intervalLabel("2026-03-02", false, false)).toBe("Mar 2");
    expect(intervalLabel("2026-03-01", true, true)).toBe("Mar '26");
  });
});

it("keeps every interval in the responsive SVG and data table without a fixed minimum width", () => {
  const many = Array.from({ length: 30 }, (_, i) => ({ label: `2026-11-${String(i + 1).padStart(2, "0")}`, orders: i, payments: i * 100 }));
  const output = renderToString(<Trend points={many} field="orders" kind="day" />);
  expect(output.match(/<title>/g)).toHaveLength(30);
  expect(output).toContain("2026-11-30: 29 orders");
  expect(output).not.toContain("min-width");
  expect(output).toContain("View chart data");
});
