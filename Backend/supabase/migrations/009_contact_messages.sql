-- Contact form messages (POST /api/contact).
-- Written only by the backend service-role client. RLS is enabled with
-- NO public policies, and anon/authenticated are revoked, so browsers
-- can neither read nor insert messages directly. Admin viewing is a
-- follow-up (Supabase Table Editor works meanwhile for the owner).
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  email text not null check (char_length(email) <= 254),
  phone text check (phone is null or char_length(phone) between 7 and 20),
  subject text not null check (char_length(subject) between 3 and 150),
  message text not null check (char_length(message) between 10 and 5000),
  status text not null default 'new'
    check (status in ('new', 'read', 'replied', 'closed')),
  created_at timestamptz not null default now()
);
create index if not exists contact_messages_created_at_idx
  on public.contact_messages (created_at desc);
create index if not exists contact_messages_status_idx
  on public.contact_messages (status);
alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from anon, authenticated;
