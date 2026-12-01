-- CakeFlow database foundation. Timestamps represent instants; display in America/New_York.
create type public.order_status as enum ('pending', 'awaiting_payment', 'confirmed', 'in_production', 'ready', 'completed', 'cancelled', 'no_show');
create type public.payment_method as enum ('cash', 'card', 'zelle', 'other');
create type public.order_source as enum ('phone', 'walk_in');

create table public.staff (
  user_id uuid primary key references auth.users(id) on delete restrict,
  display_name text not null check (length(btrim(display_name)) > 0),
  created_at timestamptz not null default now()
);
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(btrim(full_name)) > 0),
  phone text not null check (length(btrim(phone)) > 0),
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create sequence public.order_number_seq;
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint not null default nextval('public.order_number_seq') unique,
  customer_id uuid not null references public.customers(id) on delete restrict,
  cake_name text not null check (length(btrim(cake_name)) > 0),
  cake_size text not null check (length(btrim(cake_size)) > 0),
  servings integer check (servings > 0),
  flavor text not null check (length(btrim(flavor)) > 0),
  frosting text, cake_message text, design_notes text, special_instructions text,
  order_source public.order_source not null,
  pickup_at timestamptz not null,
  total_price numeric(10,2) not null check (total_price >= 0),
  required_deposit numeric(10,2) not null check (required_deposit >= 0 and required_deposit <= total_price),
  payment_deadline timestamptz,
  status public.order_status not null default 'pending',
  created_by uuid not null references public.staff(user_id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  amount numeric(10,2) not null check (amount > 0),
  payment_method public.payment_method not null,
  reference text, notes text,
  received_at timestamptz not null default now(),
  recorded_by uuid not null references public.staff(user_id) on delete restrict,
  created_at timestamptz not null default now()
);
create table public.status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  previous_status public.order_status,
  new_status public.order_status not null,
  changed_by uuid not null references public.staff(user_id) on delete restrict,
  changed_at timestamptz not null default now()
);
create index orders_customer_id_idx on public.orders(customer_id);
create index orders_pickup_at_idx on public.orders(pickup_at);
create index orders_status_pickup_at_idx on public.orders(status, pickup_at);
create index payments_order_id_idx on public.payments(order_id);
create index status_history_order_changed_idx on public.status_history(order_id, changed_at);

-- This definer function only answers membership and avoids recursive staff RLS.
create function public.is_staff() returns boolean language sql stable security definer
set search_path = '' as $$
  select exists (select 1 from public.staff where user_id = (select auth.uid()));
$$;
revoke all on function public.is_staff() from public;
grant execute on function public.is_staff() to authenticated;

alter table public.staff enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.payments enable row level security;
alter table public.status_history enable row level security;

-- Explicit grants also protect installations with permissive default privileges.
revoke all on public.staff, public.customers, public.orders, public.payments, public.status_history from anon, authenticated;
revoke all on sequence public.order_number_seq from anon, authenticated;
grant usage on sequence public.order_number_seq to authenticated;
grant select on public.staff, public.customers, public.orders, public.payments, public.status_history to authenticated;
grant insert, update on public.customers to authenticated;
-- Order number, audit columns, and creator are not editable through the API.
grant insert (customer_id, cake_name, cake_size, servings, flavor, frosting, cake_message, design_notes, special_instructions, order_source, pickup_at, total_price, required_deposit, payment_deadline, created_by) on public.orders to authenticated;
grant update (customer_id, cake_name, cake_size, servings, flavor, frosting, cake_message, design_notes, special_instructions, order_source, pickup_at, total_price, required_deposit, payment_deadline, status) on public.orders to authenticated;
grant insert (order_id, amount, payment_method, reference, notes, received_at, recorded_by) on public.payments to authenticated;
create policy staff_read on public.staff for select to authenticated using ((select public.is_staff()));
create policy customers_read on public.customers for select to authenticated using ((select public.is_staff()));
create policy customers_insert on public.customers for insert to authenticated with check ((select public.is_staff()));
create policy customers_update on public.customers for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy orders_read on public.orders for select to authenticated using ((select public.is_staff()));
create policy orders_insert on public.orders for insert to authenticated with check ((select public.is_staff()) and created_by = (select auth.uid()));
create policy orders_update on public.orders for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy payments_read on public.payments for select to authenticated using ((select public.is_staff()));
create policy payments_insert on public.payments for insert to authenticated with check ((select public.is_staff()) and recorded_by = (select auth.uid()));
create policy history_read on public.status_history for select to authenticated using ((select public.is_staff()));

create function public.touch_customer() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger customers_touch before update on public.customers for each row execute function public.touch_customer();

-- All order updates already lock the order row. Payments take that same lock before summing.
create function public.validate_order() returns trigger language plpgsql security definer set search_path = '' as $$
declare paid numeric(12,2);
begin
  if tg_op = 'INSERT' then
    if new.status <> 'pending' then raise exception 'New orders must be pending'; end if;
    return new;
  end if;
  if old.status in ('completed', 'cancelled', 'no_show') then
    raise exception 'Closed orders cannot be edited';
  end if;
  new.updated_at := now();
  select coalesce(sum(amount), 0) into paid from public.payments where order_id = old.id;
  if new.total_price < paid then raise exception 'Total price cannot be less than recorded payments'; end if;
  if new.status is distinct from old.status and not (
    (old.status = 'pending' and new.status in ('awaiting_payment', 'confirmed', 'cancelled')) or
    (old.status = 'awaiting_payment' and new.status in ('confirmed', 'cancelled')) or
    (old.status = 'confirmed' and new.status in ('in_production', 'cancelled')) or
    (old.status = 'in_production' and new.status in ('ready', 'cancelled')) or
    (old.status = 'ready' and new.status in ('completed', 'cancelled', 'no_show'))
  ) then raise exception 'Invalid order status transition: % to %', old.status, new.status; end if;
  if new.status in ('confirmed', 'in_production', 'ready', 'completed', 'no_show') and paid < new.required_deposit then
    raise exception 'Required deposit has not been received';
  end if;
  if new.status = 'completed' and paid < new.total_price then raise exception 'Outstanding balance remains'; end if;
  return new;
end $$;
create trigger orders_validate before insert or update on public.orders for each row execute function public.validate_order();

create function public.validate_payment() returns trigger language plpgsql security definer set search_path = '' as $$
declare order_row public.orders%rowtype; paid numeric(12,2);
begin
  select * into order_row from public.orders where id = new.order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if order_row.status in ('completed', 'cancelled', 'no_show') then raise exception 'Cannot record payment for a closed order'; end if;
  select coalesce(sum(amount), 0) into paid from public.payments where order_id = new.order_id;
  if paid + new.amount > order_row.total_price then raise exception 'Payment exceeds outstanding balance'; end if;
  return new;
end $$;
create trigger payments_validate before insert on public.payments for each row execute function public.validate_payment();

create function public.log_order_status() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.status_history(order_id, previous_status, new_status, changed_by) values (new.id, null, new.status, new.created_by);
  elsif new.status is distinct from old.status then
    insert into public.status_history(order_id, previous_status, new_status, changed_by) values (new.id, old.status, new.status, auth.uid());
  end if;
  return new;
end $$;
create trigger orders_log_status after insert or update on public.orders for each row execute function public.log_order_status();
revoke all on function public.touch_customer(), public.validate_order(), public.validate_payment(), public.log_order_status() from public;
