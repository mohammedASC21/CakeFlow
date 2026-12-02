#!/usr/bin/env node
// Offline-only generator. It never opens a network connection or runs SQL.
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const MARKER = "cakeflow-historical-v1";
const firstNames = ["Amity", "Bellamy", "Corin", "Darcy", "Ellery", "Finley", "Hollis", "Indigo", "Jules", "Kit", "Linden", "Merritt"];
const lastNames = ["Amberley", "Briarwood", "Cloverly", "Dapplewood", "Evermere", "Foxglade", "Glimmerwell", "Hearthwick", "Ivydale", "Juniperly"];
const flavors = ["Vanilla", "Chocolate", "Red velvet", "Lemon", "Strawberry", "Carrot spice", "Coconut", "Almond", "Mocha", "Mango", "Pistachio", "Marble"];
const flavorWeights = [22, 20, 12, 10, 9, 7, 5, 4, 4, 3, 2, 2];
const sizes = ["6 inch", "8 inch", "9 inch", "10 inch", "12 inch", "Two tier"];
const prices = [5500, 8000, 9800, 12000, 16500, 27000];
const occasions = ["Birthday", "Wedding", "Anniversary", "Graduation", "Celebration"];
const methods = ["cash", "card", "zelle", "other"];
export const transitions = { pending: ["awaiting_payment", "confirmed", "cancelled"], awaiting_payment: ["confirmed", "cancelled"], confirmed: ["in_production", "cancelled"], in_production: ["ready", "cancelled"], ready: ["completed", "cancelled", "no_show"], completed: [], cancelled: [], no_show: [] };
export function idFor(kind, index) {
  const hex = createHash("sha256").update(`${MARKER}:${kind}:${index}`).digest("hex").slice(0, 32).split("");
  hex[12] = "4"; hex[16] = "8";
  const h = hex.join(""); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
function addDays(day, amount) { const d = new Date(`${day}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + amount); return d.toISOString().slice(0, 10); }
function validDate(day) { return /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(`${day}T00:00:00Z`)) && new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) === day && day >= "2000-01-01" && day <= "2099-12-31"; }
const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
function nyInstant(day, hour) {
  const desired = `${day}T${String(hour).padStart(2, "0")}:00`;
  const base = Date.parse(`${desired}:00Z`);
  const candidates = [240, 300].map(offset => new Date(base + offset * 60000)).filter(date => { const parts = Object.fromEntries(fmt.formatToParts(date).map(p => [p.type, p.value])); return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}` === desired; });
  if (candidates.length !== 1) throw new Error(`Invalid or ambiguous New York time: ${desired}`);
  return candidates[0].toISOString();
}
function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
function choose(random, weights) { let value = random() * weights.reduce((a, b) => a + b, 0); return weights.findIndex(weight => (value -= weight) < 0); }
function split(total, parts) { const base = Math.floor(total / parts); return Array.from({ length: parts }, (_, i) => i === parts - 1 ? total - base * (parts - 1) : base); }
export function generate(referenceDate) {
  if (!validDate(referenceDate)) throw new Error("Reference date must be a valid YYYY-MM-DD between 2000 and 2099.");
  const random = rng(716443), reference = nyInstant(referenceDate, 12);
  const customers = Array.from({ length: 120 }, (_, i) => ({ id: idFor("customer", i), full_name: `${firstNames[i % 12]} ${lastNames[Math.floor(i / 12)]}`, phone: `${i < 100 ? "212" : "718"}-555-${String(100 + i % 100).padStart(4, "0")}`, email: `${MARKER}-c${String(i + 1).padStart(3, "0")}@example.com`, created_at: nyInstant(addDays(referenceDate, -210), 10) }));
  // Bias pickup dates toward Fri–Sun, with a seasonal demand multiplier by month.
  const candidates = Array.from({ length: 170 }, (_, i) => { const day = addDays(referenceDate, -i - 2), date = new Date(`${day}T00:00:00Z`), dow = date.getUTCDay(), month = date.getUTCMonth(); return { day, weight: ([0, 5, 6].includes(dow) ? 3 : 1) * ([4, 5, 10, 11].includes(month) ? 1.7 : 1) }; });
  const orders = [], payments = [];
  for (let i = 0; i < 250; i++) {
    const status = i < 200 ? "completed" : i < 212 ? "cancelled" : i < 220 ? "no_show" : ["pending", "awaiting_payment", "confirmed", "in_production", "ready"][Math.floor((i - 220) / 6)];
    const activeIndex = i - 220, active = activeIndex >= 0;
    const pickupDay = active ? addDays(referenceDate, activeIndex % 6 === 0 ? -1 - Math.floor(activeIndex / 6) : activeIndex % 6 === 1 ? 0 : activeIndex % 6 + 1) : candidates[choose(random, candidates.map(c => c.weight))].day;
    let createdDay = addDays(pickupDay, active ? -(8 + activeIndex % 4) : -(6 + Math.floor(random() * 12)));
    // Bias historical bookings toward Friday and the weekend; no fixed business claim is implied.
    if (!active && random() < 0.45) { const wanted = [5, 6, 0][Math.floor(random() * 3)]; while (new Date(`${createdDay}T00:00:00Z`).getUTCDay() !== wanted) createdDay = addDays(createdDay, -1); }
    const sizeIndex = choose(random, [18, 35, 14, 18, 10, 5]);
    const weightedFlavor = flavors[choose(random, flavorWeights)];
    const flavor = i < flavors.length ? flavors[i] : weightedFlavor;
    const occasion = occasions[choose(random, [54, 7, 12, 12, 15])];
    const total = prices[sizeIndex] + (occasion === "Wedding" ? 4500 : occasion === "Graduation" ? 1800 : occasion === "Anniversary" ? 1200 : 500) + Math.floor(random() * 5) * 500;
    const deposit = i % 11 === 0 && status !== "no_show" ? 0 : Math.floor(total * 0.30 / 100) * 100;
    const deadlineDay = addDays(createdDay, 2);
    const path = status === "pending" ? [] : status === "awaiting_payment" ? ["awaiting_payment"] : status === "cancelled" ? ["cancelled"] : ["confirmed", ...(["in_production", "ready", "completed", "no_show"].includes(status) ? ["in_production"] : []), ...(["ready", "completed", "no_show"].includes(status) ? ["ready"] : []), ...(["completed", "no_show"].includes(status) ? [status] : [])];
    const order = { id: idFor("order", i), customer_id: customers[i < 120 ? i : Math.floor(random() * 85)].id, cake_name: `${occasion} cake`, cake_size: sizes[sizeIndex], flavor, frosting: ["Vanilla buttercream", "Chocolate buttercream", "Cream cheese"][i % 3], order_source: random() < 0.65 ? "phone" : "walk_in", pickup_at: nyInstant(pickupDay, 14), total_cents: total, deposit_cents: deposit, payment_deadline: deposit ? nyInstant(deadlineDay, 17) : null, created_at: nyInstant(createdDay, 10), target_status: status, path, design_notes: `${MARKER}: fictional ${occasion.toLowerCase()} design` };
    orders.push(order);
    let amounts = [];
    if (status === "completed") { const first = deposit || Math.floor(total * 0.25 / 100) * 100; amounts = [first, ...split(total - first, i < 10 ? 2 : 1)]; }
    else if (["no_show", "confirmed", "in_production", "ready"].includes(status) && deposit) amounts = [deposit];
    else if (status === "awaiting_payment" && deposit && i % 2 === 0) amounts = [Math.floor(deposit / 200) * 100];
    amounts.forEach((amount, j) => { const paymentDay = j === 0 ? addDays(createdDay, 1) : addDays(pickupDay, -1); payments.push({ id: idFor("payment", `${i}:${j}`), order_id: order.id, amount_cents: amount, payment_method: methods[choose(random, [24, 48, 22, 6])], received_at: nyInstant(paymentDay, 12) }); });
  }
  const dataset = { marker: MARKER, referenceDate, reference, customers, orders, payments };
  validate(dataset); return dataset;
}
export function validate(dataset) {
  const { customers, orders, payments, reference } = dataset;
  const unique = (items, label) => { if (new Set(items).size !== items.length) throw new Error(`Duplicate ${label}`); };
  unique(customers.map(c => c.id), "customer ID"); unique(orders.map(o => o.id), "order ID"); unique(payments.map(p => p.id), "payment ID"); unique(customers.map(c => c.phone), "phone");
  const customerIds = new Set(customers.map(c => c.id)), orderIds = new Set(orders.map(o => o.id));
  if (payments.some(p => !orderIds.has(p.order_id))) throw new Error("Unknown payment order");
  for (const order of orders) {
    const rows = payments.filter(p => p.order_id === order.id); const paid = rows.reduce((sum, p) => sum + p.amount_cents, 0);
    if (!customerIds.has(order.customer_id) || !Number.isSafeInteger(order.total_cents) || !Number.isSafeInteger(order.deposit_cents) || order.deposit_cents < 0 || order.deposit_cents > order.total_cents || paid > order.total_cents || rows.some(p => !Number.isSafeInteger(p.amount_cents) || p.amount_cents <= 0 || p.received_at < order.created_at || p.received_at > reference || p.received_at > order.pickup_at)) throw new Error(`Invalid finance or dates: ${order.id}`);
    if (order.created_at >= order.pickup_at || (order.payment_deadline && (order.payment_deadline < order.created_at || order.payment_deadline > order.pickup_at))) throw new Error(`Invalid chronology: ${order.id}`);
    if (["completed", "no_show"].includes(order.target_status) && order.pickup_at >= reference) throw new Error(`Closed pickup not historical: ${order.id}`);
    let status = "pending"; for (const next of order.path) { if (!transitions[status].includes(next)) throw new Error(`Invalid transition: ${status} -> ${next}`); if (["confirmed", "in_production", "ready", "completed", "no_show"].includes(next) && paid < order.deposit_cents) throw new Error("Deposit missing"); if (next === "completed" && paid !== order.total_cents) throw new Error("Completed order unpaid"); status = next; }
    if (status !== order.target_status) throw new Error("Target status mismatch");
  }
  return true;
}
export function summarize(data) {
  const count = (items, value) => items.reduce((a, item) => (a[item[value]] = (a[item[value]] || 0) + 1, a), {});
  const eligible = data.orders.filter(o => !["cancelled", "no_show"].includes(o.target_status));
  const orderCounts = count(eligible, "customer_id"), days = [7, 30, 90];
  return { marker: data.marker, referenceDate: data.referenceDate, customers: data.customers.length, orders: data.orders.length, payments: data.payments.length, paymentsCents: data.payments.reduce((sum, p) => sum + p.amount_cents, 0), statuses: count(data.orders, "target_status"), flavors: count(data.orders, "flavor"), sizes: count(data.orders, "cake_size"), methods: count(data.payments, "payment_method"), sources: count(data.orders, "order_source"), eligibleUniqueCustomers: Object.keys(orderCounts).length, eligibleRepeatCustomers: Object.values(orderCounts).filter(n => n >= 2).length, ordersWithoutDeposit: data.orders.filter(o => o.deposit_cents === 0).length, orderMonths: count(data.orders.map(o => ({ month: new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit" }).format(new Date(o.created_at)) })), "month"), orderWeekdays: count(data.orders.map(o => ({ day: new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "long" }).format(new Date(o.created_at)) })), "day"), placedLastDays: Object.fromEntries(days.map(n => [n, data.orders.filter(o => o.created_at >= nyInstant(addDays(data.referenceDate, 1 - n), 0) && o.created_at <= data.reference).length])), overdueActivePickups: data.orders.filter(o => ["pending", "awaiting_payment", "confirmed", "in_production", "ready"].includes(o.target_status) && o.pickup_at < data.reference).length, overdueDeposits: data.orders.filter(o => ["pending", "awaiting_payment", "confirmed", "in_production", "ready"].includes(o.target_status) && o.payment_deadline && o.payment_deadline < data.reference && data.payments.filter(p => p.order_id === o.id).reduce((sum, p) => sum + p.amount_cents, 0) < o.deposit_cents).length };
}

export function buildSql(data) {
  validate(data);
  const json = JSON.stringify({ customers: data.customers, orders: data.orders, payments: data.payments });
  return `-- Fictional CakeFlow historical dataset. Review before use. Generated for ${data.referenceDate} (New York).
-- After BEGIN, set cakeflow.demo_staff_id and cakeflow.demo_authorized with transaction-local set_config calls.
-- This transaction refuses duplicate markers or deterministic ID collisions. It never deletes data.
begin;
do $cakeflow_demo$
declare
  actor uuid;
  payload jsonb := $cakeflow_json$${json}$cakeflow_json$::jsonb;
  c jsonb; o jsonb; p jsonb; step text;
begin
  if current_setting('cakeflow.demo_authorized', true) is distinct from 'I authorize this fictional dataset' then
    raise exception 'Administrator authorization is required in this session';
  end if;
  actor := nullif(current_setting('cakeflow.demo_staff_id', true), '')::uuid;
  if actor is null or not exists (select 1 from public.staff where user_id = actor) then
    raise exception 'A valid provisioned staff UUID is required';
  end if;
  if ${"'"}${data.reference}${"'"}::timestamptz > now() then raise exception 'Reference instant is in the future'; end if;
  perform pg_advisory_xact_lock(hashtextextended('${MARKER}', 0));
  -- Coordinate phone uniqueness checks with create_order_with_customer's lock.
  for c in select value from jsonb_array_elements(payload->'customers') order by value->>'phone' loop
    perform pg_advisory_xact_lock(hashtextextended(regexp_replace(c->>'phone', '[^0-9]', '', 'g'), 1));
  end loop;
  if exists (select 1 from public.customers where email like '${MARKER}-c%@example.com')
    or exists (select 1 from public.orders where design_notes like '${MARKER}:%')
    or exists (select 1 from public.customers where regexp_replace(phone, '[^0-9]', '', 'g') in (select regexp_replace(v->>'phone', '[^0-9]', '', 'g') from jsonb_array_elements(payload->'customers') v))
    or exists (select 1 from public.customers where id in (select (v->>'id')::uuid from jsonb_array_elements(payload->'customers') v))
    or exists (select 1 from public.orders where id in (select (v->>'id')::uuid from jsonb_array_elements(payload->'orders') v))
    or exists (select 1 from public.payments where id in (select (v->>'id')::uuid from jsonb_array_elements(payload->'payments') v)) then
    raise exception 'Demo marker or deterministic ID already exists; no rows were inserted';
  end if;
  perform set_config('request.jwt.claim.sub', actor::text, true);
  if auth.uid() is distinct from actor then raise exception 'Staff identity could not be established for status history'; end if;
  for c in select * from jsonb_array_elements(payload->'customers') loop
    insert into public.customers(id, full_name, phone, email, created_at, updated_at)
    values ((c->>'id')::uuid, c->>'full_name', c->>'phone', c->>'email', (c->>'created_at')::timestamptz, (c->>'created_at')::timestamptz);
  end loop;
  for o in select * from jsonb_array_elements(payload->'orders') loop
    insert into public.orders(id, customer_id, cake_name, cake_size, flavor, frosting, order_source, pickup_at, total_price, required_deposit, payment_deadline, created_by, created_at, design_notes)
    values ((o->>'id')::uuid, (o->>'customer_id')::uuid, o->>'cake_name', o->>'cake_size', o->>'flavor', o->>'frosting', (o->>'order_source')::public.order_source, (o->>'pickup_at')::timestamptz, (o->>'total_cents')::numeric / 100, (o->>'deposit_cents')::numeric / 100, (o->>'payment_deadline')::timestamptz, actor, (o->>'created_at')::timestamptz, o->>'design_notes');
    for p in select * from jsonb_array_elements(payload->'payments') where value->>'order_id' = o->>'id' loop
      insert into public.payments(id, order_id, amount, payment_method, received_at, recorded_by, notes)
      values ((p->>'id')::uuid, (p->>'order_id')::uuid, (p->>'amount_cents')::numeric / 100, (p->>'payment_method')::public.payment_method, (p->>'received_at')::timestamptz, actor, '${MARKER}: fictional recorded payment');
    end loop;
    for step in select jsonb_array_elements_text(o->'path') loop
      update public.orders set status = step::public.order_status where id = (o->>'id')::uuid;
    end loop;
  end loop;
end $cakeflow_demo$;
commit;
`;
}
function main(args) {
  const usage = "Usage: node scripts/historical-demo.mjs --reference YYYY-MM-DD --preview | --sql OUTPUT.sql";
  const refIndex = args.indexOf("--reference"), referenceDate = refIndex >= 0 ? args[refIndex + 1] : "";
  const preview = args.includes("--preview"), sqlIndex = args.indexOf("--sql"), output = sqlIndex >= 0 ? args[sqlIndex + 1] : "";
  if (!referenceDate || preview === (sqlIndex >= 0) || (sqlIndex >= 0 && !output) || args.length !== (preview ? 3 : 4)) throw new Error(usage);
  const data = generate(referenceDate);
  if (preview) console.log(JSON.stringify(summarize(data), null, 2));
  else { writeFileSync(output, buildSql(data), { flag: "wx", mode: 0o600 }); console.log(`Generated ${output}. Review it before any authorized execution; no SQL was run.`); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { try { main(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; } }
