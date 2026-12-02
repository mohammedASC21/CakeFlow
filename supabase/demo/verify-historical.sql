-- Read-only verification for cakeflow-historical-v1. Run only against the intended project.
-- Marker-scoped customers and orders only; unrelated integration/seed records are excluded.
with demo_customers as (
  select id from public.customers where email like 'cakeflow-historical-v1-c%@example.com'
), demo_orders as (
  select o.* from public.orders o join demo_customers c on c.id = o.customer_id
  where o.design_notes like 'cakeflow-historical-v1:%'
), demo_payments as (
  select p.* from public.payments p join demo_orders o on o.id = p.order_id
  where p.notes = 'cakeflow-historical-v1: fictional recorded payment'
)
select 'customers' as metric, count(*)::text as value from demo_customers
union all select 'orders', count(*)::text from demo_orders
union all select 'payments', count(*)::text from demo_payments
union all select 'recorded payments', coalesce(sum(amount), 0)::text from demo_payments
union all select 'status: ' || status::text, count(*)::text from demo_orders group by status
order by metric;
