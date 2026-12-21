-- CampusConnect Supabase Auth & Profiles Schema
-- Run this script in your Supabase Dashboard -> SQL Editor

create schema if not exists private;

-- 1. Profiles table linked 1:1 with auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text not null,
  phone text default '',
  roll text default 'N/A',
  branch text default 'General',
  course text default 'Degree',
  stream text default 'Campus',
  college text default 'Campus University',
  role text not null default 'student' check (role in ('student', 'organizer', 'admin')),
  bio text default 'University student participating in campus events and clubs.',
  skills text[] not null default array['Teamwork', 'Communication', 'Python'],
  badges text[] not null default array['Campus Newcomer', 'Early Bird'],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_email_idx on public.profiles (email);

-- Enable Row Level Security (required for all tables in exposed public schema)
alter table public.profiles enable row level security;

-- Restrict table grants so anon cannot access profiles and authenticated cannot bulk-insert/delete
revoke all on public.profiles from anon, public;
grant select, update on public.profiles to authenticated;

-- 2. RLS Policies (using TO authenticated + (select auth.uid()) + app_metadata for admin)
drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Admins can view all profiles" on public.profiles;
create policy "Admins can view all profiles"
  on public.profiles
  for select
  to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin');

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 3. Trigger to keep updated_at current and prevent client-side role self-promotion
create or replace function private.protect_profile_and_timestamp()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Prevent non-admin API callers from altering their own role or id
  if new.role is distinct from old.role then
    if current_user in ('authenticated', 'anon')
       and coalesce((auth.jwt() -> 'app_metadata' ->> 'role'), '') <> 'admin' then
      raise exception 'Only administrators can change account roles.';
    end if;
  end if;

  if new.id is distinct from old.id then
    raise exception 'Profile ID cannot be modified.';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists on_profile_before_update on public.profiles;
create trigger on_profile_before_update
  before update on public.profiles
  for each row
  execute function private.protect_profile_and_timestamp();

-- 4. Automatically provision profile row when a new auth.users record is created
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_role text;
  assigned_role text;
  display_name text;
begin
  requested_role := coalesce(new.raw_user_meta_data ->> 'requested_role', 'student');

  -- Authoritative admin role comes ONLY from raw_app_meta_data, never user_metadata
  if coalesce(new.raw_app_meta_data ->> 'role', '') = 'admin' then
    assigned_role := 'admin';
  elsif requested_role = 'organizer' then
    assigned_role := 'organizer';
  else
    assigned_role := 'student';
  end if;

  display_name := nullif(trim(coalesce(new.raw_user_meta_data ->> 'name', '')), '');
  if display_name is null then
    display_name := split_part(coalesce(new.email, 'Student'), '@', 1);
  end if;

  insert into public.profiles (
    id,
    email,
    name,
    phone,
    roll,
    branch,
    course,
    stream,
    college,
    role
  )
  values (
    new.id,
    coalesce(new.email, ''),
    display_name,
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'roll'), ''), 'N/A'),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'branch'), ''), 'General'),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'course'), ''), 'Degree'),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'stream'), ''), 'Campus'),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'college'), ''), 'Campus University'),
    assigned_role
  )
  on conflict (id) do update
  set email = excluded.email;

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function private.handle_new_user();
