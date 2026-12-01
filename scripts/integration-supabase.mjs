#!/usr/bin/env node
// Creates persistent fictional records. Never use against production.
import { randomInt, randomUUID } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";

nextEnv.loadEnvConfig(process.cwd(), undefined, { info() {}, error() {} });
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const runId = randomUUID();
const prefix = `CakeFlow integration ${runId}`;
const orderIds = [];
let passed = 0;
let failed = 0;
let writesAttempted = false;

function assert(condition, message) { if (!condition) throw new Error(message); }
function expectSuccess(result, context) {
  if (result.error) throw new Error(`${context}: request failed (${result.error.code || "unknown error"}).`);
  return result.data;
}
function expectDenied(result, context) {
  if (result.error) {
    assert(result.error.code === "42501" || result.error.code === "PGRST301" || result.error.code === "PGRST302", `${context}: expected a permission denial, got ${result.error.code || "unknown error"}.`);
  } else assert(Array.isArray(result.data) && result.data.length === 0, `${context}: request was not denied or filtered.`);
}
function expectRule(result, fragment, context) {
  assert(result.error && result.error.message?.includes(fragment), `${context}: expected database rejection '${fragment}'.`);
}
async function check(name, fn) {
  try { await fn(); passed++; console.log(`PASS  ${name}`); return true; }
  catch (error) { failed++; console.error(`FAIL  ${name}: ${error instanceof Error ? error.message : "unexpected error"}`); return false; }
}
async function ask(label) {
  const rl = createInterface({ input: stdin, output: stdout });
  try { return (await rl.question(label)).trim(); } finally { rl.close(); }
}
function password(label) {
  return new Promise((resolve, reject) => {
    let value = "";
    stdout.write(label);
    stdin.setRawMode(true);
    stdin.resume();
    function finish(error) {
      stdin.removeListener("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
      if (error) reject(error); else resolve(value);
      value = "";
    }
    function onData(buffer) {
      const text = buffer.toString("utf8");
      for (const char of text) {
        if (char === "\u0003") return finish(new Error("Interrupted."));
        if (char === "\r" || char === "\n") return finish();
        if (char === "\u007f" || char === "\b") value = [...value].slice(0, -1).join("");
        else if (char >= " " && char !== "\u001b") value += char;
      }
    }
    stdin.on("data", onData);
  });
}
function requirePublicKey(value) {
  if (value.startsWith("sb_publishable_")) return;
  // Legacy public anon JWTs are allowed; secret/service-role keys never are.
  try {
    const parts = value.split(".");
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    assert(parts.length === 3 && payload.role === "anon", "Invalid public key.");
  } catch { throw new Error("Use a Supabase publishable key or legacy anon key; secret and service-role keys are prohibited."); }
}
function client() { return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }); }
function fakePhone() { return `000${randomInt(1_000_000_000).toString().padStart(9, "0")}`; }
function orderPayload(total = 100, deposit = 30) {
  return { cake_name: `${prefix} cake`, cake_size: "8 inch", servings: 12, flavor: "Vanilla", order_source: "phone", pickup_at: new Date(Date.now() + 7 * 86400000).toISOString(), total_price: total, required_deposit: deposit };
}
function customerPayload() { return { full_name: prefix, phone: fakePhone(), email: `test-${randomUUID()}@example.com` }; }
function paymentArgs(orderId, paymentId, amount) {
  return { p_payment_id: paymentId, p_order_id: orderId, p_amount: amount, p_method: "cash", p_received_at: "2026-01-15T15:00:00Z", p_reference: prefix, p_notes: "Fictional integration test" };
}
async function createOrder(staff, total = 100, deposit = 30) {
  const id = randomUUID();
  const customer = customerPayload();
  const order = orderPayload(total, deposit);
  const data = expectSuccess(await staff.rpc("create_order_with_customer", { p_order_id: id, p_customer: customer, p_order: order }), "Create test order");
  assert(data === id, "Unexpected order ID.");
  orderIds.push(id);
  return { id, customer, order };
}
async function setStatus(staff, id, status) {
  return staff.from("orders").update({ status }).eq("id", id).select("id,status");
}
async function mustStatus(staff, id, status) {
  const rows = expectSuccess(await setStatus(staff, id, status), `Set ${status}`);
  assert(rows.length === 1 && rows[0].status === status, `Status ${status} was not updated.`);
}

async function main() {
  assert(stdin.isTTY && stdout.isTTY, "An interactive terminal is required for confirmation and hidden password entry.");
  assert(url && key, "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local.");
  requirePublicKey(key);
  const target = new URL(url);
  assert(["http:", "https:"].includes(target.protocol) && !target.username && !target.password && !target.search && !target.hash, "Invalid Supabase URL.");
  console.log(`Target: ${target.origin}\nThis creates persistent fictional customers, orders, payments, and status history. Use a disposable development project only; no automatic cleanup occurs.`);
  assert(await ask(`Type RUN ${target.host} to confirm: `) === `RUN ${target.host}`, "Confirmation did not match. No requests were made.");
  const staffEmail = await ask("Staff test account email: ");
  let staffPassword = await password("Staff test account password (hidden): ");
  const nonstaffEmail = await ask("Non-staff test account email: ");
  let nonstaffPassword = await password("Non-staff test account password (hidden): ");
  assert(staffEmail && staffPassword && nonstaffEmail && nonstaffPassword && staffEmail.toLowerCase() !== nonstaffEmail.toLowerCase(), "Two distinct accounts and passwords are required.");
  const staff = client(), nonstaff = client(), anonymous = client();
  const staffLogin = await staff.auth.signInWithPassword({ email: staffEmail, password: staffPassword });
  staffPassword = "";
  const nonstaffLogin = await nonstaff.auth.signInWithPassword({ email: nonstaffEmail, password: nonstaffPassword });
  nonstaffPassword = "";
  assert(!staffLogin.error && staffLogin.data.user && !nonstaffLogin.error && nonstaffLogin.data.user, "Sign-in failed. Verify both test accounts and credentials.");
  const staffId = staffLogin.data.user.id, nonstaffId = nonstaffLogin.data.user.id;
  const membership = expectSuccess(await staff.from("staff").select("user_id").eq("user_id", staffId), "Verify staff account");
  assert(membership.length === 1, "The staff account is not authorized or the staff policy is incorrect.");
  const otherMembership = expectSuccess(await staff.from("staff").select("user_id").eq("user_id", nonstaffId), "Verify non-staff account");
  assert(otherMembership.length === 0, "The non-staff account is listed in staff. Choose another account.");
  console.log(`Run marker: ${prefix}`);
  writesAttempted = true;

  for (const [label, subject] of [["anonymous", anonymous], ["non-staff", nonstaff]]) {
    await check(`${label}: no reads from application tables`, async () => {
      for (const table of ["staff", "customers", "orders", "payments", "status_history"]) {
        const result = await subject.from(table).select("*").limit(1);
        expectDenied(result, `${label} ${table} read`);
      }
    });
    await check(`${label}: customer insert and both RPCs denied`, async () => {
      const c = customerPayload();
      expectDenied(await subject.from("customers").insert(c).select("id"), `${label} customer insert`);
      expectDenied(await subject.rpc("create_order_with_customer", { p_order_id: randomUUID(), p_customer: customerPayload(), p_order: orderPayload() }), `${label} order RPC`);
      expectDenied(await subject.rpc("record_payment_once", paymentArgs(randomUUID(), randomUUID(), 1)), `${label} payment RPC`);
    });
  }
  await check("staff cannot modify staff membership", async () => {
    const nonexistentId = randomUUID();
    for (const result of [await staff.from("staff").insert({ user_id: nonexistentId, display_name: prefix }).select("user_id"), await staff.from("staff").update({ display_name: prefix }).eq("user_id", nonexistentId).select("user_id"), await staff.from("staff").delete().eq("user_id", nonexistentId).select("user_id")]) assert(result.error?.code === "42501", "Staff membership mutation must be denied by privileges.");
  });
  let mainOrder;
  const created = await check("atomic customer/order creation and duplicate order request", async () => {
    mainOrder = await createOrder(staff);
    const row = expectSuccess(await staff.from("orders").select("id,customer_id,created_by,status").eq("id", mainOrder.id).single(), "Read created order");
    mainOrder.customerId = row.customer_id;
    assert(row.created_by === staffId && row.status === "pending", "Order creator or initial status is incorrect.");
    const customer = expectSuccess(await staff.from("customers").select("id,full_name,phone").eq("id", row.customer_id).single(), "Read created customer");
    assert(customer.full_name === prefix && customer.phone === mainOrder.customer.phone, "Customer was not created correctly.");
    const again = expectSuccess(await staff.rpc("create_order_with_customer", { p_order_id: mainOrder.id, p_customer: mainOrder.customer, p_order: mainOrder.order }), "Retry order");
    assert(again === mainOrder.id, "Retry returned a different order.");
    const matching = expectSuccess(await staff.from("customers").select("id").eq("phone", mainOrder.customer.phone), "Check duplicate customers");
    const orders = expectSuccess(await staff.from("orders").select("id").eq("id", mainOrder.id), "Check duplicate order");
    assert(matching.length === 1 && orders.length === 1, "Retry created duplicate records.");
    const invalidCustomer = customerPayload();
    const bad = await staff.rpc("create_order_with_customer", { p_order_id: randomUUID(), p_customer: invalidCustomer, p_order: { ...orderPayload(), cake_name: "" } });
    assert(bad.error && bad.error.code === "23514", "Invalid order was not rejected by its check constraint.");
    const left = expectSuccess(await staff.from("customers").select("id").eq("phone", invalidCustomer.phone), "Check atomic rollback");
    assert(left.length === 0, "Failed order left a customer behind.");
  });
  if (!created || !mainOrder) throw new Error("Required test order setup failed; dependent checks were skipped.");

  for (const [label, subject, userId] of [["anonymous", anonymous, nonstaffId], ["non-staff", nonstaff, nonstaffId]]) {
    const ok = await check(`${label}: order and payment mutations denied`, async () => {
      expectDenied(await subject.from("orders").insert({ ...mainOrder.order, customer_id: mainOrder.customerId, created_by: staffId }).select("id"), `${label} order insert`);
      expectDenied(await subject.from("orders").update({ cake_name: `${prefix} unauthorized` }).eq("id", mainOrder.id).select("id"), `${label} order update`);
      expectDenied(await subject.from("orders").delete().eq("id", mainOrder.id).select("id"), `${label} order delete`);
      expectDenied(await subject.from("payments").insert({ order_id: mainOrder.id, amount: 1, payment_method: "cash", recorded_by: userId }).select("id"), `${label} payment insert`);
      const row = expectSuccess(await staff.from("orders").select("cake_name").eq("id", mainOrder.id).single(), "Verify order unchanged");
      const payments = expectSuccess(await staff.from("payments").select("id").eq("order_id", mainOrder.id), "Verify payment unchanged");
      assert(row.cake_name === mainOrder.order.cake_name && payments.length === 0, "An unauthorized mutation changed the test record.");
    });
    if (!ok) throw new Error("Security mutation check failed; stopping to avoid further changes.");
  }
  const paymentId = randomUUID(); const deposit = paymentArgs(mainOrder.id, paymentId, 30);
  const lifecycle = await check("deposit, payment retry, completion, history and closed restrictions", async () => {
    expectRule(await setStatus(staff, mainOrder.id, "confirmed"), "Required deposit has not been received", "Confirm before deposit");
    const first = expectSuccess(await staff.rpc("record_payment_once", deposit), "Record deposit");
    const second = expectSuccess(await staff.rpc("record_payment_once", deposit), "Retry deposit");
    assert(first === paymentId && second === paymentId, "Payment retry returned an unexpected ID.");
    const list = expectSuccess(await staff.from("payments").select("id,amount").eq("order_id", mainOrder.id), "Read deposit");
    assert(list.length === 1 && list[0].id === paymentId && Number(list[0].amount) === 30, "Payment retry produced incorrect records.");
    expectRule(await staff.rpc("record_payment_once", { ...deposit, p_amount: 31 }), "Payment request already used with different details", "Changed payment retry");
    expectRule(await staff.rpc("record_payment_once", paymentArgs(mainOrder.id, randomUUID(), 71)), "Payment exceeds outstanding balance", "Overpayment");
    await mustStatus(staff, mainOrder.id, "confirmed");
    await mustStatus(staff, mainOrder.id, "in_production");
    await mustStatus(staff, mainOrder.id, "ready");
    expectRule(await setStatus(staff, mainOrder.id, "completed"), "Outstanding balance remains", "Complete before full payment");
    expectSuccess(await staff.rpc("record_payment_once", paymentArgs(mainOrder.id, randomUUID(), 70)), "Record balance");
    await mustStatus(staff, mainOrder.id, "completed");
    expectRule(await staff.from("orders").update({ cake_name: `${prefix} edited` }).eq("id", mainOrder.id).select("id"), "Closed orders cannot be edited", "Closed order edit");
    expectRule(await staff.rpc("record_payment_once", paymentArgs(mainOrder.id, randomUUID(), 1)), "Cannot record payment for a closed order", "Closed order payment");
    const replay = expectSuccess(await staff.rpc("record_payment_once", deposit), "Retry after closure");
    assert(replay === paymentId, "Retry after closure returned a different ID.");
    const history = expectSuccess(await staff.from("status_history").select("previous_status,new_status,changed_by").eq("order_id", mainOrder.id).order("changed_at"), "Read status history");
    const expected = ["pending", "confirmed", "in_production", "ready", "completed"];
    assert(history.length === expected.length && history.every((row, index) => row.new_status === expected[index] && row.previous_status === (index ? expected[index - 1] : null) && row.changed_by === staffId), "Status history does not match successful transitions.");
    for (const [label, subject] of [["anonymous", anonymous], ["non-staff", nonstaff]]) {
      expectDenied(await subject.from("payments").update({ amount: 1 }).eq("id", paymentId).select("id"), `${label} payment update`);
      expectDenied(await subject.from("payments").delete().eq("id", paymentId).select("id"), `${label} payment deletion`);
    }
    expectDenied(await staff.from("payments").update({ amount: 1 }).eq("id", paymentId).select("id"), "Payment update");
    expectDenied(await staff.from("payments").delete().eq("id", paymentId).select("id"), "Payment deletion");
    const unchanged = expectSuccess(await staff.from("payments").select("amount").eq("id", paymentId).single(), "Verify payment unchanged");
    assert(Number(unchanged.amount) === 30, "Payment was changed or deleted.");
  });
  if (!lifecycle) console.error("Some dependent lifecycle checks could not be completed.");
  await check("zero-deposit confirmation", async () => {
    const zero = await createOrder(staff, 80, 0);
    await mustStatus(staff, zero.id, "confirmed");
    const payments = expectSuccess(await staff.from("payments").select("id").eq("order_id", zero.id), "Read zero-deposit payments");
    assert(payments.length === 0, "Zero-deposit order unexpectedly has a payment.");
    await mustStatus(staff, zero.id, "in_production");
    await mustStatus(staff, zero.id, "ready");
    await mustStatus(staff, zero.id, "no_show");
    expectRule(await staff.from("orders").update({ cake_name: `${prefix} edited` }).eq("id", zero.id).select("id"), "Closed orders cannot be edited", "No-show edit");
    expectRule(await staff.rpc("record_payment_once", paymentArgs(zero.id, randomUUID(), 1)), "Cannot record payment for a closed order", "No-show payment");
  });
  await check("cancelled order edit and payment restrictions", async () => {
    const cancelled = await createOrder(staff, 50, 0);
    await mustStatus(staff, cancelled.id, "cancelled");
    expectRule(await staff.from("orders").update({ cake_name: `${prefix} edited` }).eq("id", cancelled.id).select("id"), "Closed orders cannot be edited", "Cancelled order edit");
    expectRule(await staff.rpc("record_payment_once", paymentArgs(cancelled.id, randomUUID(), 1)), "Cannot record payment for a closed order", "Cancelled order payment");
  });
  await check("concurrent payments cannot exceed balance", async () => {
    const race = await createOrder(staff, 10, 0);
    const results = await Promise.all([staff.rpc("record_payment_once", paymentArgs(race.id, randomUUID(), 10)), staff.rpc("record_payment_once", paymentArgs(race.id, randomUUID(), 10))]);
    const successes = results.filter(result => !result.error);
    assert(successes.length === 1, `Expected one successful payment, got ${successes.length}.`);
    expectRule(results.find(result => result.error), "Payment exceeds outstanding balance", "Concurrent overpayment");
    const payments = expectSuccess(await staff.from("payments").select("amount").eq("order_id", race.id), "Read concurrent payments");
    assert(payments.length === 1 && Number(payments[0].amount) === 10, "Concurrent payments exceeded or did not match the balance.");
  });
}
try { await main(); }
catch (error) { failed++; console.error(`STOP  ${error instanceof Error ? error.message : "Unexpected failure."}`); }
finally {
  console.log(`\nResults: ${passed} passed, ${failed} failed.`);
  if (writesAttempted) {
    console.log(`Persistent test marker: ${prefix}`);
    if (orderIds.length) console.log(`Created order IDs: ${orderIds.join(", ")}`);
    console.log("Test records are not automatically deleted. An administrator may inspect and clean them up in the development project.");
  } else console.log("No test writes were attempted.");
  if (failed) process.exitCode = 1;
}
