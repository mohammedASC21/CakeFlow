-- A request receipt is private to the database functions. NULL fingerprints
-- reserve closed request IDs so delayed POSTs cannot create an order later.
begin;

create table public.order_creation_requests (
  request_id uuid primary key,
  -- Keep receipts even when the staff allowlist entry is removed.
  created_by uuid not null,
  fingerprint bytea check (fingerprint is null or octet_length(fingerprint) = 32)
);
alter table public.order_creation_requests enable row level security;
revoke all on public.order_creation_requests from public, anon, authenticated;

create or replace function public.create_order_with_customer(p_order_id uuid, p_customer jsonb, p_order jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); customer_id uuid; existing_creator uuid; normalized_phone text; matches integer;
  recorded public.order_creation_requests%rowtype; request_fingerprint bytea;
begin
  if actor is null or not public.is_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  if p_order_id is null then raise exception 'Order ID required'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_order_id::text, 0));
  request_fingerprint := pg_catalog.sha256(pg_catalog.convert_to(
    pg_catalog.jsonb_build_array(p_customer, p_order)::text, 'UTF8'));
  select * into recorded from public.order_creation_requests where request_id = p_order_id;
  if found then
    if recorded.created_by <> actor then raise exception 'Order ID unavailable' using errcode = '42501'; end if;
    if recorded.fingerprint is null then raise exception 'Order request was closed' using errcode = 'CF002'; end if;
    if recorded.fingerprint <> request_fingerprint then
      raise exception 'Order request already used with different details' using errcode = 'CF001';
    end if;
    return p_order_id;
  end if;
  select created_by into existing_creator from public.orders where id = p_order_id;
  if found then
    if existing_creator <> actor then raise exception 'Order ID unavailable' using errcode = '42501'; end if;
    -- A legacy order has no recoverable original payload. Its owner can use lookup.
    raise exception 'Original details are unavailable for this order request' using errcode = 'CF001';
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
  insert into public.order_creation_requests(request_id, created_by, fingerprint)
  values (p_order_id, actor, request_fingerprint);
  return p_order_id;
end $$;

-- Serialize closing with creation. A missing order from a plain lookup is
-- inconclusive. This function either finds the committed order or closes its ID.
create function public.close_order_creation_request(p_order_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  owner_id uuid;
begin
  if actor is null or not public.is_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  if p_order_id is null then raise exception 'Order ID required' using errcode = '22023'; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_order_id::text, 0));
  select created_by into owner_id from public.orders where id = p_order_id;
  if found then
    if owner_id <> actor then raise exception 'Order ID unavailable' using errcode = '42501'; end if;
    return p_order_id;
  end if;

  select created_by into owner_id from public.order_creation_requests where request_id = p_order_id;
  if found then
    if owner_id <> actor then raise exception 'Order ID unavailable' using errcode = '42501'; end if;
  else
    insert into public.order_creation_requests(request_id, created_by) values (p_order_id, actor);
  end if;
  return null;
end $$;

revoke all on function public.close_order_creation_request(uuid) from public, anon;
grant execute on function public.close_order_creation_request(uuid) to authenticated;

commit;
