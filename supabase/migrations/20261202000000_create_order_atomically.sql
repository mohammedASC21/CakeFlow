-- Create an order and, when needed, its customer atomically. The caller supplies
-- a stable UUID so retrying an uncertain response does not duplicate an order.
create function public.create_order_with_customer(p_order_id uuid, p_customer jsonb, p_order jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); customer_id uuid; existing_creator uuid; normalized_phone text; matches integer;
begin
  if actor is null or not public.is_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  if p_order_id is null then raise exception 'Order ID required'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_order_id::text, 0));
  select created_by into existing_creator from public.orders where id = p_order_id;
  if found then
    if existing_creator <> actor then raise exception 'Order ID unavailable' using errcode = '42501'; end if;
    return p_order_id;
  end if;
  if p_customer ? 'id' then
    customer_id := (p_customer->>'id')::uuid;
    if not exists (select 1 from public.customers where id = customer_id) then raise exception 'Customer not found'; end if;
  else
    normalized_phone := pg_catalog.regexp_replace(coalesce(p_customer->>'phone', ''), '[^0-9]', '', 'g');
    if length(normalized_phone) < 7 then raise exception 'Enter a valid phone number'; end if;
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(normalized_phone, 1));
    select count(*) into matches from public.customers where pg_catalog.regexp_replace(phone, '[^0-9]', '', 'g') = normalized_phone;
    if matches > 0 then raise exception 'A customer with this phone number already exists. Select the existing customer.'; end if;
    insert into public.customers(full_name, phone, email) values (p_customer->>'full_name', p_customer->>'phone', nullif(p_customer->>'email', '')) returning id into customer_id;
  end if;
  insert into public.orders(id, customer_id, cake_name, cake_size, servings, flavor, frosting, cake_message, design_notes, special_instructions, order_source, pickup_at, total_price, required_deposit, payment_deadline, created_by)
  values (p_order_id, customer_id, p_order->>'cake_name', p_order->>'cake_size', nullif(p_order->>'servings', '')::integer, p_order->>'flavor', nullif(p_order->>'frosting', ''), nullif(p_order->>'cake_message', ''), nullif(p_order->>'design_notes', ''), nullif(p_order->>'special_instructions', ''), (p_order->>'order_source')::public.order_source, (p_order->>'pickup_at')::timestamptz, (p_order->>'total_price')::numeric, (p_order->>'required_deposit')::numeric, nullif(p_order->>'payment_deadline', '')::timestamptz, actor);
  return p_order_id;
end $$;
revoke all on function public.create_order_with_customer(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.create_order_with_customer(uuid, jsonb, jsonb) to authenticated;
