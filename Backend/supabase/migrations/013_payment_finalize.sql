-- PadhaiXpress — payment finalization (013)
-- Run in Supabase SQL Editor (project cepecepyxyoguuturlod).
-- 1) Store delivery address on the payment BEFORE charging, so the
--    server can create the order on verify/webhook even if the
--    customer's browser closes after paying.
alter table public.payments add column if not exists address text;
-- 2) One Razorpay payment = at most one order (idempotent finalize).
create unique index if not exists orders_razorpay_payment_id_key
  on public.orders (razorpay_payment_id)
  where razorpay_payment_id is not null;
