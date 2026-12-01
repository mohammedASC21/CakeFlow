-- Development/demo projects only. Run as an administrator in the SQL Editor.
-- In the SAME execution, uncomment this line and replace the placeholder with a
-- provisioned demo staff UUID. No credentials or fixed user IDs are included.
-- select set_config('cakeflow.demo_staff_id', 'REPLACE_WITH_DEMO_STAFF_UUID', false);
-- This script adds another set on every run; it is not idempotent.
begin;
do $$
declare
  actor uuid := nullif(current_setting('cakeflow.demo_staff_id', true), '')::uuid;
  customer_ids uuid[] := '{}';
  customer_id uuid;
  order_id uuid;
  customer record;
  sample record;
  pickup timestamptz;
begin
  if actor is null or not exists (select 1 from public.staff where user_id = actor) then
    raise exception 'Set cakeflow.demo_staff_id to a provisioned staff user ID in this execution';
  end if;
  perform set_config('request.jwt.claim.sub', actor::text, true);
  -- Reserved 555-01xx numbers and example.com addresses are fictional.
  for customer in select * from (values
    ('Amara Fields', '202-555-0101', 'amara@example.com'),
    ('Mateo Rivera', '202-555-0102', 'mateo@example.com'),
    ('Lena Park', '202-555-0103', 'lena@example.com'),
    ('Nia Foster', '202-555-0104', null),
    ('Julian Chen', '202-555-0105', 'julian@example.com'),
    ('Sofia Bennett', '202-555-0106', null),
    ('Elijah Brooks', '202-555-0107', 'elijah@example.com'),
    ('Maya Ortiz', '202-555-0108', 'maya@example.com'),
    ('Noah Ellis', '202-555-0109', null)
  ) as c(full_name, phone, email) loop
    insert into public.customers(full_name, phone, email, created_at, updated_at)
      values (customer.full_name, customer.phone, customer.email, now() - interval '30 days', now() - interval '30 days') returning id into customer_id;
    customer_ids := array_append(customer_ids, customer_id);
  end loop;

  -- Day offsets are relative to the current New York calendar day, at 2 p.m.
  -- Columns: customer, cake, size, servings, flavor, frosting, pickup offset,
  -- price, deposit, payment, payment method, deadline offset, final status.
  for sample in select * from (values
    (1, 'Strawberry Garden', '8 inch', 12, 'Strawberry', 'Vanilla buttercream', -5, 95.00, 30.00, 95.00, 'card', -8, 'completed'),
    (2, 'Chocolate Celebration', '10 inch', 20, 'Chocolate', 'Chocolate ganache', -2, 145.00, 50.00, 50.00, 'cash', -4, 'ready'),
    (3, 'Lemon Blossom', '6 inch', 8, 'Lemon', 'Cream cheese', -1, 68.00, 25.00, 0.00, null, -3, 'awaiting_payment'),
    (4, 'Vanilla Confetti', '8 inch', 12, 'Vanilla confetti', 'Vanilla buttercream', 1, 90.00, 30.00, 40.00, 'zelle', -1, 'in_production'),
    (5, 'Red Velvet Roses', '10 inch', 20, 'Red velvet', 'Cream cheese', 3, 155.00, 50.00, 155.00, 'card', 1, 'confirmed'),
    (6, 'Coconut Cloud', '6 inch', 8, 'Coconut', 'Coconut buttercream', 4, 72.50, 20.00, 0.00, null, 2, 'pending'),
    (7, 'Cookies and Cream', '8 inch', 12, 'Chocolate cookie', 'Cookies and cream', 5, 110.00, 35.00, 35.00, 'other', 3, 'confirmed'),
    (8, 'Carrot Harvest', '9 inch', 16, 'Carrot spice', 'Cream cheese', 1, 105.00, 35.00, 105.00, 'cash', -1, 'ready'),
    (9, 'Peach Sunrise', '8 inch', 12, 'Peach', 'Vanilla buttercream', 6, 98.00, 25.00, 0.00, null, 4, 'cancelled'),
    (1, 'Mocha Marble', '10 inch', 20, 'Mocha marble', 'Coffee buttercream', -3, 135.00, 45.00, 45.00, 'zelle', -5, 'no_show'),
    (2, 'Blueberry Dream', '6 inch', 8, 'Blueberry vanilla', 'Vanilla buttercream', -7, 78.00, 25.00, 78.00, 'card', -9, 'completed'),
    (3, 'Mango Sunshine', '8 inch', 12, 'Mango', 'Mango buttercream', 7, 115.00, 40.00, 15.00, 'cash', 5, 'awaiting_payment'),
    (4, 'Classic Vanilla', '6 inch', 8, 'Vanilla', 'Vanilla buttercream', 8, 60.00, 0.00, 0.00, null, null, 'confirmed')
  ) as s(customer_index, cake_name, cake_size, servings, flavor, frosting, pickup_offset, total_price, deposit, paid, method, deadline_offset, target) loop
    pickup := (date_trunc('day', now() at time zone 'America/New_York') + sample.pickup_offset * interval '1 day' + interval '14 hours') at time zone 'America/New_York';
    insert into public.orders(customer_id, cake_name, cake_size, servings, flavor, frosting, order_source, pickup_at, total_price, required_deposit, payment_deadline, created_by, created_at)
      values (customer_ids[sample.customer_index], sample.cake_name, sample.cake_size, sample.servings, sample.flavor, sample.frosting,
        case when sample.customer_index % 2 = 0 then 'phone'::public.order_source else 'walk_in'::public.order_source end,
        pickup, sample.total_price, sample.deposit,
        case when sample.deadline_offset is null then null else (date_trunc('day', now() at time zone 'America/New_York') + sample.deadline_offset * interval '1 day' + interval '17 hours') at time zone 'America/New_York' end,
        actor, least(now() - interval '10 days', pickup - interval '5 days')) returning id into order_id;
    if sample.paid > 0 then
      insert into public.payments(order_id, amount, payment_method, notes, received_at, recorded_by)
        values (order_id, sample.paid, sample.method::public.payment_method, 'Fictional manually verified payment', least(now() - interval '1 day', pickup - interval '2 days'), actor);
    end if;
    if sample.target = 'awaiting_payment' then
      update public.orders set status = 'awaiting_payment' where id = order_id;
    elsif sample.target = 'cancelled' then
      update public.orders set status = 'cancelled' where id = order_id;
    elsif sample.target in ('confirmed', 'in_production', 'ready', 'completed', 'no_show') then
      update public.orders set status = 'confirmed' where id = order_id;
      if sample.target in ('in_production', 'ready', 'completed', 'no_show') then
        update public.orders set status = 'in_production' where id = order_id;
      end if;
      if sample.target in ('ready', 'completed', 'no_show') then
        update public.orders set status = 'ready' where id = order_id;
      end if;
      if sample.target in ('completed', 'no_show') then
        update public.orders set status = sample.target::public.order_status where id = order_id;
      end if;
    end if;
  end loop;
end $$;
commit;
