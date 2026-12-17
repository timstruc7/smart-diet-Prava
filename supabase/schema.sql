-- Smart Diet: run once in Supabase → SQL Editor → New query → Run.
create table if not exists public.user_data (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  allergens  jsonb,
  history    jsonb not null default '[]'::jsonb,
  saved      jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_data enable row level security;

-- Let signed-in users reach the table through the Data API (RLS below still limits them to their own row).
grant select, insert, update, delete on public.user_data to authenticated;

-- Each user can only see and change their own row.
drop policy if exists "own data" on public.user_data;
create policy "own data" on public.user_data
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- AI analiza: dnevna omejitev na uporabnika (uporablja Edge Function "ai-analyse").
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null default current_date,
  count   int  not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;

create or replace function public.ai_take(lim int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare n int;
begin
  if auth.uid() is null then return false; end if;
  insert into public.ai_usage (user_id, day, count) values (auth.uid(), current_date, 1)
  on conflict (user_id, day) do update set count = ai_usage.count + 1
  returning count into n;
  return n <= lim;
end $$;

revoke all on function public.ai_take(int) from public, anon;
grant execute on function public.ai_take(int) to authenticated;

-- Skupna baza izdelkov: izdelki, ki jih je kdo dopolnil s fotografijo deklaracije.
-- Vsi prijavljeni uporabniki jih lahko berejo in dopolnjujejo.
create table if not exists public.products (
  code       text primary key,
  data       jsonb not null,
  updated_by uuid references auth.users (id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now()
);
alter table public.products enable row level security;
grant select, insert, update on public.products to authenticated;

drop policy if exists "read products" on public.products;
create policy "read products" on public.products for select to authenticated using (true);
drop policy if exists "add products" on public.products;
create policy "add products" on public.products for insert to authenticated with check (true);
drop policy if exists "edit products" on public.products;
create policy "edit products" on public.products for update to authenticated using (true) with check (true);

-- Opomnik za vodo: naročnine na obvestila (Edge Function "water-push").
create table if not exists public.push_subs (
  endpoint   text primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sub        jsonb not null,
  every_h    int not null default 2,
  from_h     int not null default 8,
  to_h       int not null default 21,
  tz         text not null default 'Europe/Ljubljana',
  last_sent  timestamptz,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
grant select, insert, update, delete on public.push_subs to authenticated;
drop policy if exists "own subs" on public.push_subs;
create policy "own subs" on public.push_subs for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Ključi za obvestila; dostopa samo strežnik (brez pravil = nihče iz aplikacije).
create table if not exists public.app_secrets (name text primary key, value text not null);
alter table public.app_secrets enable row level security;
grant all on public.app_secrets to service_role;
grant all on public.push_subs to service_role;
