-- CampusConnect Full Supabase PostgreSQL Schema
-- Run this script in your Supabase Dashboard -> SQL Editor (idempotent)

create schema if not exists private;

-- ============================================================
-- 1. Profiles (linked 1:1 with auth.users)
-- ============================================================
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

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, public;
grant select, update on public.profiles to authenticated;

drop policy if exists "Users can view their own profile" on public.profiles;
drop policy if exists "Admins can view all profiles" on public.profiles;
drop policy if exists "Users or admins can view profiles" on public.profiles;
create policy "Users or admins can view profiles"
  on public.profiles for select
  to authenticated
  using (
    (select auth.uid()) = id
    or coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin'
  );

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create or replace function private.protect_profile_and_timestamp()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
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
    id, email, name, phone, roll, branch, course, stream, college, role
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

-- ============================================================
-- 2. Events (approved, pending, rejected)
-- ============================================================
create table if not exists public.events (
  id text primary key,
  title text not null check (char_length(trim(title)) between 4 and 120),
  description text not null check (char_length(trim(description)) >= 15),
  organizer text not null check (char_length(trim(organizer)) >= 2),
  contact text not null,
  phone text not null,
  event_type text not null default 'Solo' check (event_type in ('Solo', 'Group')),
  category text not null default 'tech' check (category in ('tech', 'cultural', 'sports', 'workshop', 'gaming')),
  min_group_size int not null default 1 check (min_group_size >= 1 and min_group_size <= 20),
  max_group_size int not null default 1 check (max_group_size >= min_group_size and max_group_size <= 20),
  group_range text not null default '1-1',
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  time text not null default '10:00 AM',
  venue text not null,
  venue_id text default 'cs_complex',
  capacity int not null check (capacity between 5 and 1000),
  spots int not null check (spots >= 0 and spots <= capacity),
  rating numeric(2,1) not null default 5.0 check (rating >= 0 and rating <= 5),
  review_count int not null default 0 check (review_count >= 0),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  is_live_now boolean not null default false,
  live_stage_end_time timestamptz,
  creator_id uuid references auth.users(id) on delete set null,
  creator_email text,
  agenda text[] not null default '{}',
  highlights text[] not null default '{}',
  eligibility text not null default 'Open to all university students with a valid student ID.',
  rules text[] not null default '{}',
  prizes text not null default '',
  registration_deadline text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists events_status_start_date_idx on public.events (status, start_date);
create index if not exists events_creator_id_idx on public.events (creator_id);
create index if not exists events_category_idx on public.events (category);

alter table public.events enable row level security;
revoke all on public.events from public, anon, authenticated;
grant select on public.events to anon, authenticated;
grant insert, update, delete on public.events to authenticated;

drop policy if exists "Anon can view approved events" on public.events;
create policy "Anon can view approved events"
  on public.events for select
  to anon
  using (status = 'approved');

drop policy if exists "Authenticated can view approved, own, or admin events" on public.events;
create policy "Authenticated can view approved, own, or admin events"
  on public.events for select
  to authenticated
  using (
    status = 'approved'
    or (select auth.uid()) = creator_id
    or coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin'
  );

drop policy if exists "Authenticated users pitch pending or admins insert events" on public.events;
create policy "Authenticated users pitch pending or admins insert events"
  on public.events for insert
  to authenticated
  with check (
    (
      status = 'pending'
      and (select auth.uid()) = creator_id
      and spots = capacity
      and is_live_now = false
    )
    or coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin'
  );

drop policy if exists "Admins can update events" on public.events;
create policy "Admins can update events"
  on public.events for update
  to authenticated
  using (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin')
  with check (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin');

drop policy if exists "Admins can delete events" on public.events;
create policy "Admins can delete events"
  on public.events for delete
  to authenticated
  using (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin');

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists on_events_before_update on public.events;
create trigger on_events_before_update
  before update on public.events
  for each row
  execute function private.touch_updated_at();

-- ============================================================
-- 3. Campus Venues
-- ============================================================
create table if not exists public.venues (
  id text primary key,
  alias_id text unique,
  name text not null,
  code text not null,
  icon_name text not null default 'building',
  floor int not null default 1,
  zone text not null,
  capacity int not null check (capacity > 0),
  current_occupancy int not null default 0 check (current_occupancy >= 0),
  live_event text,
  active_event text,
  active_event_id text references public.events(id) on delete set null,
  amenities text[] not null default '{}',
  status text not null default 'open' check (status in ('live', 'upcoming', 'open', 'closed')),
  coord_x int,
  coord_y int,
  directions text[] not null default '{}',
  walk_mins int not null default 3,
  description text not null default '',
  sort_order int not null default 0
);

create index if not exists venues_active_event_id_idx on public.venues (active_event_id);

alter table public.venues enable row level security;
revoke all on public.venues from public, anon, authenticated;
grant select on public.venues to anon, authenticated;
grant insert, update, delete on public.venues to authenticated;

drop policy if exists "Public can view venues" on public.venues;
create policy "Public can view venues"
  on public.venues for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can insert venues" on public.venues;
create policy "Admins can insert venues"
  on public.venues for insert
  to authenticated
  with check (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin');

drop policy if exists "Admins can update venues" on public.venues;
create policy "Admins can update venues"
  on public.venues for update
  to authenticated
  using (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin')
  with check (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin');

drop policy if exists "Admins can delete venues" on public.venues;
create policy "Admins can delete venues"
  on public.venues for delete
  to authenticated
  using (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin');

-- ============================================================
-- 4. Bookings / Digital Gate Passes
-- ============================================================
create table if not exists public.bookings (
  id text primary key,
  event_id text not null references public.events(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  event_title text not null,
  event_category text default 'tech',
  event_date date,
  event_end_date date,
  event_time text,
  venue text,
  event_type text default 'Solo',
  booking_type text not null default 'Solo' check (booking_type in ('Solo', 'Group')),
  group_size int not null default 1 check (group_size >= 1),
  attendee_name text not null,
  attendee_email text not null,
  attendee_phone text default '',
  roll_number text default 'N/A',
  branch text default '',
  course text default '',
  college_details text default '',
  booked_at timestamptz not null default now()
);

create index if not exists bookings_event_id_idx on public.bookings (event_id);
create index if not exists bookings_user_id_idx on public.bookings (user_id);
create index if not exists bookings_attendee_email_idx on public.bookings (lower(attendee_email));

alter table public.bookings enable row level security;
revoke all on public.bookings from public, anon, authenticated;
grant select on public.bookings to authenticated;

drop policy if exists "Users or admins can view bookings" on public.bookings;
create policy "Users or admins can view bookings"
  on public.bookings for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin'
  );

-- ============================================================
-- 5. Saved / Bookmarked Events
-- ============================================================
create table if not exists public.saved_events (
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id text not null references public.events(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, event_id)
);

create index if not exists saved_events_event_id_idx on public.saved_events (event_id);

alter table public.saved_events enable row level security;
revoke all on public.saved_events from public, anon, authenticated;
grant select, insert, delete on public.saved_events to authenticated;

drop policy if exists "Users can view their saved events" on public.saved_events;
create policy "Users can view their saved events"
  on public.saved_events for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their saved events" on public.saved_events;
create policy "Users can insert their saved events"
  on public.saved_events for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their saved events" on public.saved_events;
create policy "Users can delete their saved events"
  on public.saved_events for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================
-- 6. Notifications
-- ============================================================
create table if not exists public.notifications (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade,
  title text not null,
  message text not null,
  link text default '#',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_id_created_at_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
revoke all on public.notifications from public, anon, authenticated;
grant select on public.notifications to anon, authenticated;
grant insert, update, delete on public.notifications to authenticated;

drop policy if exists "Anon can view global announcements" on public.notifications;
create policy "Anon can view global announcements"
  on public.notifications for select
  to anon
  using (user_id is null);

drop policy if exists "Authenticated can view own, global, or admin notifications" on public.notifications;
create policy "Authenticated can view own, global, or admin notifications"
  on public.notifications for select
  to authenticated
  using (
    user_id is null
    or (select auth.uid()) = user_id
    or coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin'
  );

drop policy if exists "Users or admins can create notifications" on public.notifications;
create policy "Users or admins can create notifications"
  on public.notifications for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    or coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin'
  );

drop policy if exists "Users or admins can update notifications" on public.notifications;
create policy "Users or admins can update notifications"
  on public.notifications for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    or coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin'
  )
  with check (
    (select auth.uid()) = user_id
    or coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin'
  );

drop policy if exists "Admins can delete notifications" on public.notifications;
create policy "Admins can delete notifications"
  on public.notifications for delete
  to authenticated
  using (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin');

-- ============================================================
-- 7. Reviews & Photo Gallery
-- ============================================================
create table if not exists public.reviews (
  id text primary key,
  event_id text references public.events(id) on delete set null,
  event_title text not null,
  user_id uuid references auth.users(id) on delete set null,
  reviewer_name text not null,
  reviewer_branch text default 'General',
  rating int not null check (rating between 1 and 5),
  comment text not null check (char_length(trim(comment)) >= 5),
  photo_url text default '',
  review_date date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists reviews_event_id_idx on public.reviews (event_id);
create index if not exists reviews_user_id_idx on public.reviews (user_id);
create index if not exists reviews_created_at_idx on public.reviews (created_at desc);

alter table public.reviews enable row level security;
revoke all on public.reviews from public, anon, authenticated;
grant select on public.reviews to anon, authenticated;
grant insert, update, delete on public.reviews to authenticated;

drop policy if exists "Public can view reviews" on public.reviews;
create policy "Public can view reviews"
  on public.reviews for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated users can post reviews" on public.reviews;
create policy "Authenticated users can post reviews"
  on public.reviews for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own reviews" on public.reviews;
create policy "Users can update their own reviews"
  on public.reviews for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users or admins can delete reviews" on public.reviews;
create policy "Users or admins can delete reviews"
  on public.reviews for delete
  to authenticated
  using (
    (select auth.uid()) = user_id
    or coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin'
  );

create or replace function private.refresh_event_rating()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event_title text;
  v_avg numeric(2,1);
  v_cnt int;
begin
  v_event_title := coalesce(new.event_title, old.event_title);
  if v_event_title is null then
    return coalesce(new, old);
  end if;

  select round(avg(rating)::numeric, 1), count(*)::int
  into v_avg, v_cnt
  from public.reviews
  where event_title = v_event_title;

  update public.events
  set rating = coalesce(v_avg, 5.0),
      review_count = coalesce(v_cnt, 0)
  where title = v_event_title;

  return coalesce(new, old);
end;
$$;

revoke all on function private.refresh_event_rating() from public, anon, authenticated;

drop trigger if exists on_reviews_change_rating on public.reviews;
create trigger on_reviews_change_rating
  after insert or update or delete on public.reviews
  for each row
  execute function private.refresh_event_rating();

-- ============================================================
-- 8. Squads & Squad Chat
-- ============================================================
create table if not exists public.squads (
  id text primary key,
  event_id text not null references public.events(id) on delete cascade,
  event_title text not null,
  name text not null,
  leader_id uuid references auth.users(id) on delete set null,
  leader_name text not null,
  leader_role text not null,
  looking_for text not null,
  contact text not null,
  members jsonb not null default '[]'::jsonb,
  auto_booked boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists squads_event_id_idx on public.squads (event_id);
create index if not exists squads_leader_id_idx on public.squads (leader_id);
create unique index if not exists squads_event_name_uidx on public.squads (event_id, lower(name));

alter table public.squads enable row level security;
revoke all on public.squads from public, anon, authenticated;
grant select, insert on public.squads to authenticated;

drop policy if exists "Authenticated users can view squads" on public.squads;
create policy "Authenticated users can view squads"
  on public.squads for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can create squads" on public.squads;
create policy "Authenticated users can create squads"
  on public.squads for insert
  to authenticated
  with check ((select auth.uid()) = leader_id);

create table if not exists public.squad_messages (
  id bigserial primary key,
  squad_id text references public.squads(id) on delete cascade,
  squad_name text not null,
  user_id uuid references auth.users(id) on delete set null,
  sender text not null,
  role text default 'Member',
  message text not null check (char_length(trim(message)) >= 1),
  sent_at timestamptz not null default now()
);

create index if not exists squad_messages_squad_name_sent_idx on public.squad_messages (squad_name, sent_at);
create index if not exists squad_messages_squad_id_idx on public.squad_messages (squad_id);
create index if not exists squad_messages_user_id_idx on public.squad_messages (user_id);

alter table public.squad_messages enable row level security;
revoke all on public.squad_messages from public, anon, authenticated;
grant select, insert on public.squad_messages to authenticated;

drop policy if exists "Authenticated users can view squad messages" on public.squad_messages;
create policy "Authenticated users can view squad messages"
  on public.squad_messages for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can post squad messages" on public.squad_messages;
create policy "Authenticated users can post squad messages"
  on public.squad_messages for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- ============================================================
-- 9. Gate Check-ins (Admin Only)
-- ============================================================
create table if not exists public.checkins (
  ticket_id text primary key references public.bookings(id) on delete cascade,
  checked_in_time text not null,
  checked_in_date date not null default current_date,
  verified_by text not null,
  verified_by_id uuid references auth.users(id) on delete set null,
  checked_in_at timestamptz not null default now()
);

create index if not exists checkins_verified_by_id_idx on public.checkins (verified_by_id);

alter table public.checkins enable row level security;
revoke all on public.checkins from public, anon, authenticated;
grant select, insert, delete on public.checkins to authenticated;

drop policy if exists "Admins can view checkins" on public.checkins;
create policy "Admins can view checkins"
  on public.checkins for select
  to authenticated
  using (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin');

drop policy if exists "Admins can insert checkins" on public.checkins;
create policy "Admins can insert checkins"
  on public.checkins for insert
  to authenticated
  with check (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin');

drop policy if exists "Admins can delete checkins" on public.checkins;
create policy "Admins can delete checkins"
  on public.checkins for delete
  to authenticated
  using (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin');

-- ============================================================
-- 10. Live Hub Q&A & Project Showcase
-- ============================================================
create table if not exists public.live_questions (
  id text primary key,
  event_id text references public.events(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  author text not null,
  question text not null check (char_length(trim(question)) >= 3),
  upvotes int not null default 1 check (upvotes >= 0),
  answered boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists live_questions_event_id_idx on public.live_questions (event_id);
create index if not exists live_questions_user_id_idx on public.live_questions (user_id);

alter table public.live_questions enable row level security;
revoke all on public.live_questions from public, anon, authenticated;
grant select, insert, update, delete on public.live_questions to authenticated;

drop policy if exists "Authenticated users can view live questions" on public.live_questions;
create policy "Authenticated users can view live questions"
  on public.live_questions for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can ask live questions" on public.live_questions;
create policy "Authenticated users can ask live questions"
  on public.live_questions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Admins can update live questions" on public.live_questions;
create policy "Admins can update live questions"
  on public.live_questions for update
  to authenticated
  using (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin')
  with check (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin');

drop policy if exists "Admins can delete live questions" on public.live_questions;
create policy "Admins can delete live questions"
  on public.live_questions for delete
  to authenticated
  using (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin');

create table if not exists public.project_showcase (
  id text primary key,
  event_id text references public.events(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  squad_name text not null,
  title text not null,
  tags text[] not null default array['Web', 'AI'],
  votes int not null default 1 check (votes >= 0),
  repo text not null,
  created_at timestamptz not null default now()
);

create index if not exists project_showcase_event_id_idx on public.project_showcase (event_id);
create index if not exists project_showcase_user_id_idx on public.project_showcase (user_id);

alter table public.project_showcase enable row level security;
revoke all on public.project_showcase from public, anon, authenticated;
grant select, insert, update, delete on public.project_showcase to authenticated;

drop policy if exists "Authenticated users can view project showcase" on public.project_showcase;
create policy "Authenticated users can view project showcase"
  on public.project_showcase for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can submit projects" on public.project_showcase;
create policy "Authenticated users can submit projects"
  on public.project_showcase for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Admins can update projects" on public.project_showcase;
create policy "Admins can update projects"
  on public.project_showcase for update
  to authenticated
  using (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin')
  with check (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin');

drop policy if exists "Admins can delete projects" on public.project_showcase;
create policy "Admins can delete projects"
  on public.project_showcase for delete
  to authenticated
  using (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'admin');

-- ============================================================
-- 11. Secret Badge Drop Codes (private) & User Claims
-- ============================================================
create table if not exists private.drop_codes (
  code text primary key,
  title text not null,
  rarity text not null,
  event_name text not null,
  active boolean not null default true
);

create table if not exists public.claimed_drops (
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null,
  title text not null,
  rarity text not null,
  event_name text not null,
  claimed_at timestamptz not null default now(),
  primary key (user_id, code)
);

alter table public.claimed_drops enable row level security;
revoke all on public.claimed_drops from public, anon, authenticated;
grant select on public.claimed_drops to authenticated;

drop policy if exists "Users can view their claimed drops" on public.claimed_drops;
create policy "Users can view their claimed drops"
  on public.claimed_drops for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================
-- 12. Atomic RPCs (SECURITY DEFINER with auth checks & empty search_path)
-- ============================================================
create or replace function public.create_booking(
  p_event_id text,
  p_name text,
  p_email text,
  p_phone text,
  p_roll_number text,
  p_branch text,
  p_course text,
  p_college_details text,
  p_booking_type text,
  p_group_size int
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_evt public.events%rowtype;
  v_group int := greatest(1, coalesce(p_group_size, 1));
  v_ticket_id text;
  v_booking public.bookings%rowtype;
  v_attempts int := 0;
begin
  if v_uid is null then
    return jsonb_build_object('success', false, 'message', 'Authentication required to book an event.');
  end if;

  select * into v_evt
  from public.events
  where id = p_event_id
  for update;

  if not found or v_evt.status <> 'approved' then
    return jsonb_build_object('success', false, 'message', 'Event not found.');
  end if;

  if v_evt.end_date < current_date then
    return jsonb_build_object('success', false, 'message', 'This event has already ended.');
  end if;

  if v_evt.event_type = 'Group' and (v_group < v_evt.min_group_size or v_group > v_evt.max_group_size) then
    return jsonb_build_object('success', false, 'message', format('Group size must be between %s and %s members.', v_evt.min_group_size, v_evt.max_group_size));
  end if;

  if v_evt.event_type = 'Solo' then
    v_group := 1;
  end if;

  if v_evt.spots < v_group then
    return jsonb_build_object('success', false, 'message', format('Only %s spots remaining.', v_evt.spots));
  end if;

  loop
    v_attempts := v_attempts + 1;
    v_ticket_id := 'TKT-' || lpad(floor(random() * 900000 + 100000)::int::text, 6, '0');
    exit when not exists (select 1 from public.bookings where id = v_ticket_id) or v_attempts > 15;
  end loop;

  update public.events
  set spots = spots - v_group
  where id = v_evt.id;

  insert into public.bookings (
    id, event_id, user_id, event_title, event_category, event_date, event_end_date,
    event_time, venue, event_type, booking_type, group_size, attendee_name,
    attendee_email, attendee_phone, roll_number, branch, course, college_details
  )
  values (
    v_ticket_id, v_evt.id, v_uid, v_evt.title, v_evt.category, v_evt.start_date, v_evt.end_date,
    v_evt.time, v_evt.venue, v_evt.event_type,
    case when v_evt.event_type = 'Group' then 'Group' else coalesce(nullif(p_booking_type, ''), 'Solo') end,
    v_group,
    coalesce(nullif(trim(p_name), ''), 'Attendee'),
    coalesce(nullif(trim(p_email), ''), ''),
    coalesce(trim(p_phone), ''),
    coalesce(nullif(trim(p_roll_number), ''), 'N/A'),
    coalesce(trim(p_branch), ''),
    coalesce(trim(p_course), ''),
    coalesce(trim(p_college_details), '')
  )
  returning * into v_booking;

  insert into public.notifications (id, user_id, title, message, link, is_read)
  values (
    'notif-' || extract(epoch from clock_timestamp())::bigint || '-' || substr(md5(random()::text), 1, 6),
    v_uid,
    format('Pass Reserved (%s)', v_ticket_id),
    format('Your pass for "%s" is confirmed.', v_evt.title),
    'my_events.html',
    false
  );

  return jsonb_build_object(
    'success', true,
    'ticketId', v_ticket_id,
    'booking', to_jsonb(v_booking),
    'remainingSpots', v_evt.spots - v_group
  );
end;
$$;

revoke all on function public.create_booking(text, text, text, text, text, text, text, text, text, int) from public, anon;
grant execute on function public.create_booking(text, text, text, text, text, text, text, text, text, int) to authenticated;

create or replace function public.cancel_booking(p_booking_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean := coalesce((auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin';
  v_booking public.bookings%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('success', false, 'message', 'Authentication required.');
  end if;

  select * into v_booking
  from public.bookings
  where id = p_booking_id
  for update;

  if not found then
    return jsonb_build_object('success', false, 'message', 'Booking not found.');
  end if;

  if v_booking.user_id is distinct from v_uid and not v_is_admin then
    return jsonb_build_object('success', false, 'message', 'Not authorized to cancel this booking.');
  end if;

  update public.events
  set spots = least(capacity, spots + v_booking.group_size)
  where id = v_booking.event_id;

  delete from public.bookings where id = p_booking_id;

  insert into public.notifications (id, user_id, title, message, link, is_read)
  values (
    'notif-' || extract(epoch from clock_timestamp())::bigint || '-' || substr(md5(random()::text), 1, 6),
    coalesce(v_booking.user_id, v_uid),
    'Pass Canceled',
    format('Your booking for "%s" was canceled and spot released.', v_booking.event_title),
    'my_events.html',
    false
  );

  return jsonb_build_object('success', true, 'message', 'Booking successfully canceled.');
end;
$$;

revoke all on function public.cancel_booking(text) from public, anon;
grant execute on function public.cancel_booking(text) to authenticated;

create or replace function public.join_squad(
  p_squad_id text,
  p_member_name text,
  p_member_role text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_squad public.squads%rowtype;
  v_evt public.events%rowtype;
  v_members jsonb;
  v_max int;
  v_name text := trim(coalesce(p_member_name, ''));
  v_role text := trim(coalesce(p_member_role, 'Member'));
  v_should_auto_book boolean := false;
begin
  if v_uid is null then
    return jsonb_build_object('success', false, 'message', 'Authentication required.');
  end if;

  if char_length(v_name) < 2 then
    return jsonb_build_object('success', false, 'message', 'Please provide your full name.');
  end if;

  select * into v_squad
  from public.squads
  where id = p_squad_id
  for update;

  if not found then
    return jsonb_build_object('success', false, 'message', 'Squad not found.');
  end if;

  select * into v_evt
  from public.events
  where id = v_squad.event_id;

  v_max := coalesce(v_evt.max_group_size, 5);
  v_members := coalesce(v_squad.members, '[]'::jsonb);

  if exists (
    select 1 from jsonb_array_elements(v_members) elem
    where lower(elem ->> 'name') = lower(v_name)
       or (elem ->> 'userId') = v_uid::text
  ) then
    return jsonb_build_object('success', false, 'message', 'You are already a member of this squad.');
  end if;

  if jsonb_array_length(v_members) >= v_max then
    return jsonb_build_object('success', false, 'message', 'This squad is already full.');
  end if;

  v_members := v_members || jsonb_build_array(jsonb_build_object(
    'name', v_name,
    'role', v_role,
    'userId', v_uid::text
  ));

  if jsonb_array_length(v_members) >= v_max and not v_squad.auto_booked then
    v_should_auto_book := true;
  end if;

  update public.squads
  set members = v_members,
      auto_booked = auto_booked or v_should_auto_book
  where id = p_squad_id
  returning * into v_squad;

  return jsonb_build_object(
    'success', true,
    'squad', to_jsonb(v_squad),
    'shouldAutoBook', v_should_auto_book
  );
end;
$$;

revoke all on function public.join_squad(text, text, text) from public, anon;
grant execute on function public.join_squad(text, text, text) to authenticated;

create or replace function public.upvote_live_question(p_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new_count int;
begin
  if auth.uid() is null then
    return jsonb_build_object('success', false, 'message', 'Authentication required.');
  end if;

  update public.live_questions
  set upvotes = upvotes + 1
  where id = p_id
  returning upvotes into v_new_count;

  if not found then
    return jsonb_build_object('success', false, 'message', 'Question not found.');
  end if;

  return jsonb_build_object('success', true, 'upvotes', v_new_count);
end;
$$;

revoke all on function public.upvote_live_question(text) from public, anon;
grant execute on function public.upvote_live_question(text) to authenticated;

create or replace function public.vote_project(p_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new_count int;
begin
  if auth.uid() is null then
    return jsonb_build_object('success', false, 'message', 'Authentication required.');
  end if;

  update public.project_showcase
  set votes = votes + 1
  where id = p_id
  returning votes into v_new_count;

  if not found then
    return jsonb_build_object('success', false, 'message', 'Project not found.');
  end if;

  return jsonb_build_object('success', true, 'votes', v_new_count);
end;
$$;

revoke all on function public.vote_project(text) from public, anon;
grant execute on function public.vote_project(text) to authenticated;

create or replace function public.claim_secret_drop(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := upper(trim(coalesce(p_code, '')));
  v_drop private.drop_codes%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('success', false, 'message', 'Authentication required.');
  end if;

  select * into v_drop
  from private.drop_codes
  where code = v_clean and active = true;

  if not found then
    return jsonb_build_object('success', false, 'message', 'Invalid or expired attendance badge code.');
  end if;

  if exists (select 1 from public.claimed_drops where user_id = v_uid and code = v_clean) then
    return jsonb_build_object('success', false, 'message', 'You have already claimed this event badge.');
  end if;

  insert into public.claimed_drops (user_id, code, title, rarity, event_name)
  values (v_uid, v_clean, v_drop.title, v_drop.rarity, v_drop.event_name);

  update public.profiles
  set badges = case
    when v_drop.title = any(badges) then badges
    else array_append(badges, v_drop.title)
  end
  where id = v_uid;

  insert into public.notifications (id, user_id, title, message, link, is_read)
  values (
    'notif-' || extract(epoch from clock_timestamp())::bigint || '-' || substr(md5(random()::text), 1, 6),
    v_uid,
    'Attendance Badge Unlocked',
    format('Claimed "%s" (%s).', v_drop.title, v_drop.rarity),
    'profile.html',
    false
  );

  return jsonb_build_object(
    'success', true,
    'badge', jsonb_build_object(
      'code', v_clean,
      'title', v_drop.title,
      'rarity', v_drop.rarity,
      'event', v_drop.event_name
    )
  );
end;
$$;

revoke all on function public.claim_secret_drop(text) from public, anon;
grant execute on function public.claim_secret_drop(text) to authenticated;

create or replace function public.seed_sample_data()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_is_admin boolean := coalesce((auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin';
  v_today date := current_date;
begin
  if auth.uid() is null or not v_is_admin then
    return jsonb_build_object('success', false, 'message', 'Administrator access required.');
  end if;

  insert into public.events (
    id, title, description, organizer, contact, phone, event_type, category,
    min_group_size, max_group_size, group_range, start_date, end_date, time,
    venue, venue_id, capacity, spots, rating, review_count, status, is_live_now, live_stage_end_time
  ) values
    ('evt-1', 'HackCampus 2026: 24h AI Hackathon', 'Build practical web and machine learning applications in a 24-hour campus sprint. Mentorship, meals, and hardware kits provided.', 'Tech & Coding Club', 'hack@campus.edu', '9876500001', 'Group', 'tech', 2, 4, '2-4', v_today, v_today + 1, '10:00 AM', 'Turing Innovation & AI Complex', 'cs_complex', 60, 44, 4.9, 28, 'approved', true, (v_today + 1)::timestamptz + interval '10 hours'),
    ('evt-2', 'Aura 2026: Annual Cultural Night & Battle of Bands', 'Live student bands, acoustic sets, choreography crews, and stage showcases at the Grand University Amphitheatre.', 'Campus Cultural Committee', 'cultural@campus.edu', '9876500002', 'Group', 'cultural', 3, 8, '3-8', v_today + 5, v_today + 5, '05:30 PM', 'Grand University Amphitheatre', 'auditorium', 150, 98, 4.8, 42, 'approved', false, null),
    ('evt-3', 'Machine Learning & LLM Fine-Tuning Bootcamp', 'Hands-on workshop covering transformer architectures, retrieval augmented generation, and deploying open-source models with PyTorch.', 'AI Research Group', 'ai-lead@campus.edu', '9876500003', 'Solo', 'workshop', 1, 1, '1-1', v_today + 2, v_today + 3, '02:00 PM', 'Computing Complex Lab 4', 'seminar_hall', 45, 14, 5.0, 19, 'approved', false, null),
    ('evt-4', 'Inter-Department 7-a-Side Football Tournament', '16 departmental squads compete for the Chancellor Trophy with certified referees and match-day hydration stations.', 'Sports Authority & Athletics Club', 'sports@campus.edu', '9876500004', 'Group', 'sports', 7, 10, '7-10', v_today + 9, v_today + 11, '09:00 AM', 'University Athletics Field & Arena', 'sports_arena', 80, 35, 4.7, 31, 'approved', false, null),
    ('evt-5', 'Figma to Code: UI/UX Design Sprint', 'Practical sprint covering design systems, component tokens, responsive grids, and accessible frontend handoff.', 'Design Guild', 'design@campus.edu', '9876500005', 'Solo', 'workshop', 1, 1, '1-1', v_today + 4, v_today + 4, '11:00 AM', 'Design Studio & XR Media Lab', 'design_lab', 35, 8, 4.9, 15, 'approved', false, null),
    ('evt-6', 'Campus Esports Showdown: Valorant 5v5', 'Double-elimination collegiate tournament hosted at the Esports Arena with live shoutcasting and team brackets.', 'Esports & Gaming Society', 'gaming@campus.edu', '9876500006', 'Group', 'gaming', 5, 6, '5-6', v_today + 14, v_today + 15, '01:00 PM', 'Esports Arena & Cyber Center', 'gaming_lounge', 60, 25, 4.8, 37, 'approved', false, null),
    ('evt-pending-1', 'Robotics Autonomous Rover Challenge', 'Build and navigate micro-rovers through simulated terrain with obstacle avoidance and line-following sensors.', 'Robotics & Automation Society', 'robotics@campus.edu', '9876500007', 'Group', 'tech', 3, 5, '3-5', v_today + 18, v_today + 19, '10:00 AM', 'Robotics Mechanical Lab', 'cs_complex', 40, 40, 5.0, 0, 'pending', false, null)
  on conflict (id) do update set
    start_date = case when public.events.end_date < v_today then excluded.start_date else public.events.start_date end,
    end_date = case when public.events.end_date < v_today then excluded.end_date else public.events.end_date end,
    live_stage_end_time = case when public.events.end_date < v_today then excluded.live_stage_end_time else public.events.live_stage_end_time end;

  return jsonb_build_object('success', true, 'message', 'Sample campus data restored.');
end;
$$;

revoke all on function public.seed_sample_data() from public, anon;
grant execute on function public.seed_sample_data() to authenticated;
