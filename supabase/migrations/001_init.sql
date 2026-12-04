-- LedgerFlow — Supabase migration 001
-- Tables: profiles (roles), funds, donations, expenses, statement_lines.
-- Auth: Supabase Auth (email/password). Roles live on profiles.role and are
-- enforced both by these RLS policies and by the app UI.
--
-- Apply with:  supabase db push        (Supabase CLI)
--        or:   psql "$DATABASE_URL" -f 001_init.sql
--        or paste into the Supabase dashboard SQL editor.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- profiles
-- One row per auth user. Created by the trigger below on sign-up.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  role text not null default 'viewer'
    check (role in ('admin', 'treasurer', 'viewer')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, role)
  values (new.id, new.email, 'viewer')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- funds
create table if not exists public.funds (
  id text primary key,
  name text not null,
  opening_balance numeric(12, 2) not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- donations
create table if not exists public.donations (
  id text primary key default gen_random_uuid()::text,
  donor text not null,
  fund_id text not null references public.funds (id),
  amount numeric(12, 2) not null check (amount > 0),
  method text not null default 'bank transfer'
    check (method in ('bank transfer', 'cash', 'card', 'cheque', 'other')),
  date date not null,
  note text,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- expenses
create table if not exists public.expenses (
  id text primary key default gen_random_uuid()::text,
  title text not null,
  category text not null,
  amount numeric(12, 2) not null check (amount > 0),
  date date not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  submitted_by text not null,
  receipt_name text,
  receipt_url text,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- statement_lines
create table if not exists public.statement_lines (
  id text primary key default gen_random_uuid()::text,
  date date not null,
  description text not null,
  amount numeric(12, 2) not null,
  reconciled boolean not null default false,
  matched_ledger_id text,
  matched_ledger_kind text
    check (matched_ledger_kind in ('donation', 'expense')),
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- seed funds
insert into public.funds (id, name, opening_balance) values
  ('fund-general',  'General Fund',  800),
  ('fund-building', 'Building Fund', 350),
  ('fund-missions', 'Missions Fund', 100)
on conflict (id) do nothing;

-- ---------------------------------------------------------------- RLS
alter table public.profiles         enable row level security;
alter table public.funds            enable row level security;
alter table public.donations        enable row level security;
alter table public.expenses         enable row level security;
alter table public.statement_lines enable row level security;

-- Helper: current user's role, readable inside policies.
create or replace function public.current_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- profiles: anyone signed in can read profiles; only admins may change roles.
create policy "profiles readable by signed-in users"
  on public.profiles for select
  to authenticated using (true);

create policy "profiles updatable by admins only"
  on public.profiles for update
  to authenticated using (public.current_role() = 'admin');

-- funds: readable by all signed-in users; writable by admins only.
create policy "funds readable by signed-in users"
  on public.funds for select
  to authenticated using (true);

create policy "funds writable by admins"
  on public.funds for all
  to authenticated using (public.current_role() = 'admin')
  with check (public.current_role() = 'admin');

-- donations: readable by all; insert by treasurer/admin; no updates/deletes
-- (a ledger entry is never silently edited — corrections are new entries).
create policy "donations readable by signed-in users"
  on public.donations for select
  to authenticated using (true);

create policy "donations insertable by treasurer and admin"
  on public.donations for insert
  to authenticated with check (public.current_role() in ('treasurer', 'admin'));

-- expenses: readable by all; insert by treasurer/admin;
-- status changes (approve/reject) by admin only.
create policy "expenses readable by signed-in users"
  on public.expenses for select
  to authenticated using (true);

create policy "expenses insertable by treasurer and admin"
  on public.expenses for insert
  to authenticated with check (public.current_role() in ('treasurer', 'admin'));

create policy "expenses status changeable by admin only"
  on public.expenses for update
  to authenticated using (public.current_role() = 'admin')
  with check (public.current_role() = 'admin');

-- statement lines: readable by all; import/reconcile by treasurer/admin.
create policy "statement lines readable by signed-in users"
  on public.statement_lines for select
  to authenticated using (true);

create policy "statement lines writable by treasurer and admin"
  on public.statement_lines for all
  to authenticated using (public.current_role() in ('treasurer', 'admin'))
  with check (public.current_role() in ('treasurer', 'admin'));
