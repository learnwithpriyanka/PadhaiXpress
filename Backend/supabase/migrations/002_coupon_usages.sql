-- Coupon usage tracking: who used which coupon, how much discount.
-- Run once in Supabase SQL Editor. Safe to re-run.
create table if not exists public.coupon_usages (
  id uuid primary key default gen_random_uuid(),
  coupon_code text not null,
  user_id uuid,
  user_email text,
  user_name text,
  discount_amount numeric not null default 0,
  order_total numeric,
  order_id text,
  payment_id text,
  created_at timestamptz not null default now()
);
create index if not exists coupon_usages_code_idx on public.coupon_usages (coupon_code, created_at desc);
alter table public.coupon_usages enable row level security;
drop policy if exists "coupon_usages_insert_own" on public.coupon_usages;
create policy "coupon_usages_insert_own" on public.coupon_usages
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "coupon_usages_select_admin" on public.coupon_usages;
create policy "coupon_usages_select_admin" on public.coupon_usages
  for select to authenticated using (
    exists (select 1 from public.users u where u.id = auth.uid() and u.role = 'admin')
  );
