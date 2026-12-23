-- COD server-authoritative ordering (POST /api/payment/cod-order).
--
-- WHY: COD orders are now created by the backend with server-computed
-- totals. A double-tap / network retry must not create two orders, so
-- the client sends an idempotency key and the backend returns the
-- existing order for the same user + key. That guarantee needs durable
-- storage: this column + unique index. (Until this runs, the backend
-- still places orders and guards duplicates with a short-lived
-- in-process map only — run this to make it survive restarts.)
--
-- Run once in Supabase SQL Editor. Safe to re-run. Adds one nullable
-- column; existing orders are untouched (NULL keys never collide).
alter table public.orders add column if not exists idempotency_key text;

create unique index if not exists orders_user_idempotency_key_idx
  on public.orders (user_id, idempotency_key)
  where idempotency_key is not null;
