-- Capstone Diary orders share the custom print pipeline; order_kind
-- distinguishes them from Print Your Project orders in every dashboard.
-- Idempotent — safe to re-run. Run in Supabase SQL Editor.
alter table public.custom_workbook_orders
  add column if not exists order_kind text not null default 'custom_print';

update public.custom_workbook_orders
  set order_kind = 'custom_print'
  where order_kind is null;

create index if not exists custom_workbook_orders_order_kind_idx
  on public.custom_workbook_orders (order_kind);
