-- PadhaiXpress — payment finalization (013)
-- Run in Supabase SQL Editor (project cepecepyxyoguuturlod).
-- Safe to run more than once.
-- 1) Store delivery address on the payment BEFORE charging, so the
--    server can create the order on verify/webhook even if the
--    customer's browser closes after paying.
alter table public.payments add column if not exists address text;
-- 2) Razorpay IDs on the order itself (may not exist on older DBs —
--    without these, order creation after payment used to fail).
alter table public.orders add column if not exists razorpay_payment_id text;
alter table public.orders add column if not exists razorpay_order_id text;
-- 3) One Razorpay payment = at most one order (idempotent finalize).
create unique index if not exists orders_razorpay_payment_id_key
  on public.orders (razorpay_payment_id)
  where razorpay_payment_id is not null;
-- 4) Allow the payment_method/status vocabulary the code writes
--    ('online'/'placed'/'confirmed') alongside legacy values
--    ('razorpay'/'paid'/'cod'/'pending'). Older live DBs may have a
--    check constraint that rejects 'online', which left captured
--    payments stuck "confirming" with no order.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.orders'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%payment_method%'
  loop
    execute format('alter table public.orders drop constraint %I', c.conname);
  end loop;
  for c in
    select conname from pg_constraint
    where conrelid = 'public.orders'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%status%'
      and pg_get_constraintdef(oid) not ilike '%payment_status%'
  loop
    execute format('alter table public.orders drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.orders add constraint orders_payment_method_check
  check (payment_method is null or payment_method in
    ('cod','online','razorpay','processing','pending'));
