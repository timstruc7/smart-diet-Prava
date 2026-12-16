-- Smart Diet: run once in Supabase → SQL Editor → New query → Run.
create table if not exists public.user_data (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  allergens  jsonb,
  history    jsonb not null default '[]'::jsonb,
  saved      jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_data enable row level security;

-- Each user can only see and change their own row.
drop policy if exists "own data" on public.user_data;
create policy "own data" on public.user_data
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
