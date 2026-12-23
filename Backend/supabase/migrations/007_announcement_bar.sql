-- Announcement bar (admin-managed scrolling strip at top of site).
-- Single-row settings: enabled flag + items jsonb [{text, enabled}].
-- Public read (announcement text is public by design); admin write only.
create table if not exists public.announcement_settings (
  id int primary key default 1 check (id = 1),
  enabled boolean not null default true,
  items jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.announcement_settings (id, enabled, items) values (
  1, true,
  '[{"text":"HOSTEL DELIVERY","enabled":true},{"text":"LAB WORKBOOKS","enabled":true},{"text":"PRINT YOUR PROJECT","enabled":true},{"text":"CAPSTONE DIARY","enabled":true},{"text":"VERIFIED NOTES","enabled":true},{"text":"SAME-DAY PRINT","enabled":true}]'::jsonb
) on conflict (id) do nothing;
alter table public.announcement_settings enable row level security;
drop policy if exists "announcement_settings public read" on public.announcement_settings;
create policy "announcement_settings public read" on public.announcement_settings for select
  using (true);
drop policy if exists "announcement_settings admin write" on public.announcement_settings;
create policy "announcement_settings admin write" on public.announcement_settings for all
  using (exists (select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'))
  with check (exists (select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'));
