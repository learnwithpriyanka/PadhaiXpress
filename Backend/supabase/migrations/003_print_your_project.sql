-- 003 Print Your Project / Custom Workbook (separate from Lab Workbook).
-- Idempotent: safe to run more than once in Supabase SQL Editor.

-- Admin-configurable print pricing (single row, id = 1)
create table if not exists public.print_settings (
  id int primary key default 1 check (id = 1),
  bw_single_rate numeric not null default 1,
  bw_double_rate numeric not null default 0.8,
  colour_single_rate numeric not null default 5,
  colour_double_rate numeric not null default 4,
  binding_tape numeric not null default 30,
  binding_spiral numeric not null default 40,
  binding_book numeric not null default 60,
  binding_none numeric not null default 0,
  processing_charge numeric not null default 8,
  delivery_charge numeric not null default 40,
  free_delivery_threshold numeric not null default 500,
  tax_rate_percent numeric not null default 4,
  updated_at timestamptz not null default now()
);
insert into public.print_settings (id) values (1) on conflict (id) do nothing;
alter table public.print_settings enable row level security;
drop policy if exists "print_settings public read" on public.print_settings;
create policy "print_settings public read" on public.print_settings for select using (true);
drop policy if exists "print_settings admin write" on public.print_settings;
create policy "print_settings admin write" on public.print_settings for all
  using (exists (select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'))
  with check (exists (select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'));

-- New columns on the existing custom workbook orders table (old rows keep working)
alter table public.custom_workbook_orders add column if not exists order_code text;
alter table public.custom_workbook_orders add column if not exists items jsonb;
alter table public.custom_workbook_orders add column if not exists price_breakdown jsonb;
alter table public.custom_workbook_orders add column if not exists payment_status text default 'pending';
alter table public.custom_workbook_orders add column if not exists city text;
alter table public.custom_workbook_orders add column if not exists state text;
alter table public.custom_workbook_orders add column if not exists assigned_printer_id uuid;
alter table public.custom_workbook_orders add column if not exists assigned_delivery_id uuid;
alter table public.custom_workbook_orders add column if not exists updated_at timestamptz default now();
create unique index if not exists custom_workbook_orders_order_code_key
  on public.custom_workbook_orders (order_code) where order_code is not null;

-- RLS: owner sees own orders; admin/printer/delivery staff see orders.
-- Writes go through the backend (service role) which enforces transitions.
alter table public.custom_workbook_orders enable row level security;
drop policy if exists "cwo owner or staff select" on public.custom_workbook_orders;
create policy "cwo owner or staff select" on public.custom_workbook_orders for select
  using (user_id = auth.uid()
    or exists (select 1 from public.users u where u.id = auth.uid() and u.role in ('admin','printer','delivery')));
drop policy if exists "cwo owner insert" on public.custom_workbook_orders;
create policy "cwo owner insert" on public.custom_workbook_orders for insert
  with check (user_id = auth.uid());
drop policy if exists "cwo staff update" on public.custom_workbook_orders;
create policy "cwo staff update" on public.custom_workbook_orders for update
  using (exists (select 1 from public.users u where u.id = auth.uid() and u.role in ('admin','printer','delivery')));

-- Private bucket for customer PDFs (never public)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('custom-prints', 'custom-prints', false, 52428800, array['application/pdf'])
on conflict (id) do update set public = false;

drop policy if exists "custom-prints owner upload" on storage.objects;
create policy "custom-prints owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'custom-prints' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "custom-prints owner or staff read" on storage.objects;
create policy "custom-prints owner or staff read" on storage.objects for select to authenticated
  using (bucket_id = 'custom-prints' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.users u where u.id = auth.uid() and u.role in ('admin','printer','delivery'))));
drop policy if exists "custom-prints owner delete" on storage.objects;
create policy "custom-prints owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'custom-prints' and (storage.foldername(name))[1] = auth.uid()::text);
