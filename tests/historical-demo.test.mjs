import { describe, expect, it } from "vitest";
import { generate, summarize, validate, buildSql, MARKER } from "../scripts/historical-demo.mjs";
import { canTransition, transitions } from "../src/lib/business/orders";
import { buildAnalytics } from "../src/lib/analytics/aggregate";
import { selectRange } from "../src/lib/analytics/dates";

const reference = "2026-12-02";
describe("historical fictional dataset", () => {
  it("is reproducible and has bounded identifiers and intended coverage", () => {
    const data = generate(reference), summary = summarize(data);
    expect(generate(reference)).toEqual(data);
    expect(summary).toMatchObject({ customers: 120, orders: 250, payments: 438, overdueActivePickups: 5 });
    expect(Object.keys(summary.flavors)).toHaveLength(12); expect(Object.keys(summary.sizes)).toHaveLength(6);
    expect(Object.keys(summary.methods)).toHaveLength(4); expect(Object.keys(summary.sources)).toHaveLength(2);
    expect(summary.eligibleRepeatCustomers).toBeGreaterThan(0);
    expect(summary.orderWeekdays.Friday + summary.orderWeekdays.Saturday + summary.orderWeekdays.Sunday).toBeGreaterThan(125);
    expect(summary.placedLastDays[7]).toBeGreaterThan(0); expect(summary.placedLastDays[30]).toBeGreaterThan(summary.placedLastDays[7]); expect(summary.placedLastDays[90]).toBeGreaterThan(summary.placedLastDays[30]);
    expect(data.customers.every(c => /^(212|718)-555-01\d\d$/.test(c.phone) && c.email.endsWith("@example.com"))).toBe(true);
    expect(() => generate("2026-02-30")).toThrow();
  });
  it("keeps payments, dates, relationships and all status transitions valid", () => {
    const data = generate(reference); expect(validate(data)).toBe(true);
    const customers = new Set(data.customers.map(c => c.id)), ids = new Set(data.orders.map(o => o.id));
    expect(customers.size).toBe(120); expect(ids.size).toBe(250); expect(new Set(data.payments.map(p => p.id)).size).toBe(data.payments.length);
    expect(data.orders.every(o => customers.has(o.customer_id))).toBe(true);
    expect(data.payments.every(p => ids.has(p.order_id))).toBe(true);
    for (const order of data.orders) {
      const related = data.payments.filter(p => p.order_id === order.id), paid = related.reduce((sum, p) => sum + p.amount_cents, 0);
      expect(paid).toBeLessThanOrEqual(order.total_cents);
      if (order.target_status === "completed") expect(paid).toBe(order.total_cents);
      expect(related.every(p => p.received_at >= order.created_at && p.received_at <= data.reference)).toBe(true);
      let status = "pending";
      for (const next of order.path) { expect(transitions[status]).toContain(next); expect(canTransition(status, next, paid, order.deposit_cents, order.total_cents)).toBe(true); status = next; }
      expect(status).toBe(order.target_status);
    }
    const broken = structuredClone(data); broken.payments[0].amount_cents = broken.orders[0].total_cents + 1;
    expect(() => validate(broken)).toThrow();
  });
  it("provides analytics cohorts, separate payments and scheduled pickups", () => {
    const data = generate(reference);
    const orders = data.orders.map(o => ({ ...o, total_price: o.total_cents / 100, status: o.target_status }));
    const payments = data.payments.map(p => ({ ...p, amount: p.amount_cents / 100 }));
    const pickups = data.orders.map(o => ({ id: o.id, status: o.target_status, pickup_at: o.pickup_at }));
    for (const preset of ["7", "30", "90", "all"]) {
      const report = buildAnalytics(orders, payments, pickups, selectRange({ range: preset }, new Date(data.reference)).current);
      expect(report.metrics.total).toBeGreaterThan(0); expect(report.trend.length).toBeGreaterThan(0);
      expect(report.outcomes.reduce((sum, item) => sum + item.value, 0)).toBe(report.metrics.total);
    }
    const all = buildAnalytics(orders, payments, pickups, selectRange({ range: "all" }, new Date(data.reference)).current);
    expect(all.metrics.collected).toBe(summarize(data).paymentsCents);
  });
  it("generates a transaction with explicit authorization and duplicate preflight", () => {
    const data = generate(reference), sql = buildSql(data);
    expect(sql).toContain("begin;"); expect(sql).toContain("commit;");
    expect(sql).toContain("cakeflow.demo_authorized"); expect(sql).toContain("cakeflow.demo_staff_id");
    expect(sql).toContain("auth.uid() is distinct from actor"); expect(sql).toContain("pg_advisory_xact_lock"); expect(sql).toContain("hashtextextended(regexp_replace(c->>'phone', '[^0-9]', '', 'g'), 1)"); expect(sql).toContain("Demo marker or deterministic ID already exists");
    expect(sql).toContain("public.customers where id in"); expect(sql).toContain("public.orders where id in"); expect(sql).toContain("public.payments where id in");
    expect(sql).not.toMatch(/disable\s+trigger|delete\s+from|truncate/i);
    expect(generate("2026-12-03").orders[0].id).toBe(data.orders[0].id);
    expect(sql).toContain(MARKER);
  });
});

it("prevents overwriting a prepared SQL file", async () => {
  const { mkdtempSync, readFileSync, rmSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { spawnSync } = await import("node:child_process");
  const dir = mkdtempSync(join(tmpdir(), "cakeflow-demo-test-"));
  try {
    const output = join(dir, "demo.sql"); writeFileSync(output, "preserve me");
    const result = spawnSync(process.execPath, ["scripts/historical-demo.mjs", "--reference", reference, "--sql", output], { encoding: "utf8" });
    expect(result.status).not.toBe(0); expect(readFileSync(output, "utf8")).toBe("preserve me");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
