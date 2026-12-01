-- Development/demo projects only. Run in SQL Editor as a privileged administrator.
-- In the SAME SQL Editor execution, uncomment and replace the UUID below with a
-- provisioned demo staff user_id. No credentials or fixed user IDs are included.
-- select set_config('cakeflow.demo_staff_id', 'REPLACE_WITH_DEMO_STAFF_UUID', false);
-- This script adds a fresh set of demo records each time; it is not idempotent.
begin;
do $$
declare
  actor uuid := nullif(current_setting('cakeflow.demo_staff_id', true), '')::uuid;
  customer_ids uuid[] := '{}';
  customer_id uuid;
  order_id uuid;
  i integer;
  paid numeric(10,2);
  target text;
begin
  if actor is null or not exists (select 1 from public.staff where user_id = actor) then
    raise exception 'Set cakeflow.demo_staff_id to a provisioned staff user ID in this execution';
  end if;
  -- Makes auth.uid() available to the same audit trigger used by API updates.
  perform set_config('request.jwt.claim.sub', actor::text, true);
  for i in 1..9 loop
    insert into public.customers(full_name, phone, email)
      values ('Demo Customer ' || i, '202-555-' || lpad((100 + i)::text, 4, '0'), 'demo' || i || '@example.com')
      returning id into customer_id;
    customer_ids := array_append(customer_ids, customer_id);
  end loop;
  for i in 1..12 loop
    insert into public.orders(customer_id, cake_name, cake_size, servings, flavor, frosting, order_source, pickup_at, total_price, required_deposit, created_by)
      values (customer_ids[1 + ((i - 1) % 9)], 'Demo cake ' || i, '8 inch', 12, 'Vanilla', 'Buttercream',
        case when i % 2 = 0 then 'phone'::public.order_source else 'walk_in'::public.order_source end,
        now() + (i - 4) * interval '1 day', 100, 30, actor) returning id into order_id;
    paid := case when i in (1, 5, 8, 11) then 100 when i in (2, 4, 7, 10, 12) then 30 else 0 end;
    if paid > 0 then
      insert into public.payments(order_id, amount, payment_method, notes, recorded_by)
        values (order_id, paid, 'cash', 'Fictional manually verified payment', actor);
    end if;
    target := case i when 1 then 'completed' when 2 then 'ready' when 3 then 'awaiting_payment'
      when 4 then 'in_production' when 5 then 'confirmed' when 6 then 'pending'
      when 7 then 'confirmed' when 8 then 'ready' when 9 then 'cancelled'
      when 10 then 'no_show' when 11 then 'completed' else 'awaiting_payment' end;
    if target = 'awaiting_payment' then
      update public.orders set status = 'awaiting_payment' where id = order_id;
    elsif target = 'cancelled' then
      update public.orders set status = 'cancelled' where id = order_id;
    elsif target in ('confirmed', 'in_production', 'ready', 'completed', 'no_show') then
      update public.orders set status = 'confirmed' where id = order_id;
      if target in ('in_production', 'ready', 'completed', 'no_show') then
        update public.orders set status = 'in_production' where id = order_id;
      end if;
      if target in ('ready', 'completed', 'no_show') then
        update public.orders set status = 'ready' where id = order_id;
      end if;
      if target in ('completed', 'no_show') then
        update public.orders set status = target::public.order_status where id = order_id;
      end if;
    end if;
  end loop;
end $$;
commit;
