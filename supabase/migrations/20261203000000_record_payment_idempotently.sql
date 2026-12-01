-- The payment UUID is an idempotency key. Replays with exactly the same data
-- return the original ID, including after the order has subsequently closed.
create function public.record_payment_once(
  p_payment_id uuid, p_order_id uuid, p_amount numeric,
  p_method public.payment_method, p_received_at timestamptz,
  p_reference text, p_notes text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); existing public.payments%rowtype;
begin
  if actor is null or not public.is_staff() then
    raise exception 'Staff access required' using errcode = '42501';
  end if;
  if p_payment_id is null or p_order_id is null or p_amount is null or p_amount <= 0
     or p_amount <> pg_catalog.round(p_amount, 2) or p_amount > 99999999.99
     or p_method is null or p_received_at is null then
    raise exception 'Invalid payment details' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_payment_id::text, 2));
  select * into existing from public.payments where id = p_payment_id;
  if found then
    if existing.recorded_by <> actor or existing.order_id <> p_order_id
       or existing.amount <> p_amount or existing.payment_method <> p_method
       or existing.received_at <> p_received_at
       or existing.reference is distinct from p_reference or existing.notes is distinct from p_notes then
      raise exception 'Payment request already used with different details' using errcode = '23505';
    end if;
    return existing.id;
  end if;
  -- The existing payments_validate trigger locks the order and checks the
  -- balance and closed status within this same transaction.
  insert into public.payments(id, order_id, amount, payment_method, received_at, reference, notes, recorded_by)
    values (p_payment_id, p_order_id, p_amount, p_method, p_received_at, p_reference, p_notes, actor);
  return p_payment_id;
end $$;
revoke all on function public.record_payment_once(uuid, uuid, numeric, public.payment_method, timestamptz, text, text) from public, anon;
grant execute on function public.record_payment_once(uuid, uuid, numeric, public.payment_method, timestamptz, text, text) to authenticated;
