-- Lab Workbook pricing settings (admin-configurable, one price everywhere).
-- Defaults equal the previously hardcoded values, so no price changes
-- until admin edits them. Printer payout rates are margin-private:
-- direct table access is admin-only; the public reads customer fields
-- through GET /api/lab-pricing/settings, which strips printer_*.
create table if not exists public.lab_pricing_settings (
  id int primary key default 1 check (id = 1),
  single_multiplier numeric not null default 1.30,
  double_multiplier numeric not null default 0.75,
  binding_charge numeric not null default 70,
  delivery_charge numeric not null default 40,
  free_delivery_threshold numeric not null default 700,
  processing_charge numeric not null default 8,
  tax_rate_percent numeric not null default 4,
  printer_single_rate numeric not null default 0.85,
  printer_double_rate numeric not null default 0.43,
  printer_book_charge numeric not null default 53,
  updated_at timestamptz not null default now()
);
insert into public.lab_pricing_settings (id) values (1) on conflict (id) do nothing;
alter table public.lab_pricing_settings enable row level security;
drop policy if exists "lab_pricing_settings admin all" on public.lab_pricing_settings;
create policy "lab_pricing_settings admin all" on public.lab_pricing_settings for all
  using (exists (select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'))
  with check (exists (select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'));
