import { expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { ReportingControls } from "@/components/analytics/reporting-controls";

it("shows date inputs only for a selected custom period", () => {
  const preset = renderToString(<ReportingControls selected="30" start="" end="" today="2026-12-02" />);
  expect(preset).not.toContain('name="start"'); expect(preset).not.toContain('name="end"');
  const custom = renderToString(<ReportingControls selected="custom" start="2026-11-01" end="2026-11-07" today="2026-12-02" />);
  expect(custom).toContain('name="start"'); expect(custom).toContain('value="2026-11-01"'); expect(custom).toContain('value="2026-11-07"');
});
