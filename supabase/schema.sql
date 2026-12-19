create table if not exists public.teams (
  team_name text primary key,
  division text not null,
  youtube_playlist_id text
);

insert into public.teams (team_name, division)
values
  ('Spartans Olympus', 'Men''s D1'),
  ('Spartans Zeus', 'Men''s D1'),
  ('Spartans Ares', 'Men''s D2'),
  ('Spartans Hades', 'Men''s D3'),
  ('Spartans Medusa', 'Women''s D1'),
  ('Spartans Demeter', 'Women''s D2'),
  ('Spartans Athena', 'Women''s D2'),
  ('Spartans Cerberus', 'Mixed D1'),
  ('Spartans Hydra', 'Mixed D1'),
  ('Spartans Minotaur', 'Mixed D2'),
  ('Spartans Chimera', 'Mixed D2'),
  ('Spartans Satyr', 'Mixed D3'),
  ('Spartans Centaur', 'Mixed D3')
on conflict (team_name) do nothing;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  team_name text not null references public.teams (team_name),
  resource_spreadsheet_url text,
  role text not null default 'player',
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists role text not null default 'player';

do $$
begin
  alter table public.profiles drop constraint if exists profiles_role_check;
  alter table public.profiles
    add constraint profiles_role_check check (role in ('player', 'coach', 'admin'));
end;
$$;

create unique index if not exists profiles_single_admin_idx
  on public.profiles (role)
  where role = 'admin';

create or replace view public.staff_player_directory
with (security_barrier = true)
as
select id, full_name, team_name, role
from public.profiles
where exists (
  select 1
  from public.profiles actor
  where actor.id = (select auth.uid())
    and actor.role in ('admin', 'coach')
);

grant select on public.staff_player_directory to authenticated;

create or replace function public.set_player_role(target_user_id uuid, new_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new_role is null or new_role not in ('player', 'coach') then
    raise exception 'Only player and coach roles can be assigned here.';
  end if;

  if not exists (
    select 1
    from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  ) then
    raise exception 'Only the administrator can change account roles.';
  end if;

  update public.profiles
  set role = new_role
  where id = target_user_id and role in ('player', 'coach');

  if not found then
    raise exception 'The account was not found or cannot be changed.';
  end if;
end;
$$;

revoke all on function public.set_player_role(uuid, text) from public, anon;
grant execute on function public.set_player_role(uuid, text) to authenticated;

create table if not exists public.coach_feedback (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.profiles (id) on delete cascade,
  coach_name text not null,
  session_date date not null,
  notes text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.club_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  author_id uuid not null references public.profiles (id),
  author_name text not null default 'Club Admin',
  created_at timestamptz not null default now()
);

create table if not exists public.training_sessions (
  id uuid primary key default gen_random_uuid(),
  day_of_week text not null check (
    day_of_week in ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')
  ),
  start_time time not null,
  end_time time not null check (end_time > start_time),
  group_name text not null,
  venue text not null,
  created_at timestamptz not null default now(),
  unique (day_of_week, start_time, group_name)
);

create table if not exists public.training_drills (
  id uuid primary key default gen_random_uuid(),
  training_session_id uuid not null references public.training_sessions (id) on delete cascade,
  start_time time not null,
  end_time time not null check (end_time > start_time),
  title text not null,
  details text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.team_sheets (
  id uuid primary key default gen_random_uuid(),
  round_label text not null,
  team_name text not null,
  file_name text not null,
  file_path text not null unique,
  uploaded_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);

alter table public.teams enable row level security;
alter table public.profiles enable row level security;
alter table public.coach_feedback enable row level security;
alter table public.club_announcements enable row level security;
alter table public.training_sessions enable row level security;
alter table public.training_drills enable row level security;
alter table public.team_sheets enable row level security;

drop policy if exists "Teams are visible to everyone" on public.teams;
create policy "Teams are visible to everyone"
  on public.teams for select
  using (true);

drop policy if exists "Players can view their own profile" on public.profiles;
create policy "Players can view their own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Players can view their own feedback" on public.coach_feedback;
create policy "Players can view their own feedback"
  on public.coach_feedback for select
  to authenticated
  using ((select auth.uid()) = player_id);

drop policy if exists "Staff can manage coach feedback" on public.coach_feedback;
create policy "Staff can manage coach feedback"
  on public.coach_feedback for all
  to authenticated
  using (
    exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role in ('admin', 'coach')
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role in ('admin', 'coach')
    )
  );

drop policy if exists "Club announcements are visible to everyone" on public.club_announcements;
create policy "Club announcements are visible to everyone"
  on public.club_announcements for select
  using (true);

drop policy if exists "Admins can manage club announcements" on public.club_announcements;
drop policy if exists "Staff can manage club announcements" on public.club_announcements;
create policy "Staff can manage club announcements"
  on public.club_announcements for all
  to authenticated
  using (
    exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role in ('admin', 'coach')
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role in ('admin', 'coach')
    )
  );

drop policy if exists "Training sessions are visible to everyone" on public.training_sessions;
create policy "Training sessions are visible to everyone"
  on public.training_sessions for select
  using (true);

drop policy if exists "Admins can manage training sessions" on public.training_sessions;
drop policy if exists "Staff can manage training sessions" on public.training_sessions;
create policy "Staff can manage training sessions"
  on public.training_sessions for all
  to authenticated
  using (
    exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role in ('admin', 'coach')
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role in ('admin', 'coach')
    )
  );

drop policy if exists "Training drills are visible to everyone" on public.training_drills;
create policy "Training drills are visible to everyone"
  on public.training_drills for select
  using (true);

drop policy if exists "Admins can manage training drills" on public.training_drills;
drop policy if exists "Staff can manage training drills" on public.training_drills;
create policy "Staff can manage training drills"
  on public.training_drills for all
  to authenticated
  using (
    exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role in ('admin', 'coach')
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role in ('admin', 'coach')
    )
  );

drop policy if exists "Signed-in users can view team sheets" on public.team_sheets;
create policy "Signed-in users can view team sheets"
  on public.team_sheets for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles
      where id = (select auth.uid())
        and (role in ('admin', 'coach') or team_name = team_sheets.team_name)
    )
  );

drop policy if exists "Admins can manage team sheets" on public.team_sheets;
drop policy if exists "Staff can manage team sheets" on public.team_sheets;
create policy "Staff can manage team sheets"
  on public.team_sheets for all
  to authenticated
  using (
    exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role in ('admin', 'coach')
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role in ('admin', 'coach')
    )
  );

grant select on public.teams to anon, authenticated;
grant select on public.profiles, public.coach_feedback to authenticated;
grant insert, update, delete on public.coach_feedback to authenticated;
grant select on public.club_announcements, public.training_sessions, public.training_drills
  to anon, authenticated;
grant insert, update, delete on public.club_announcements, public.training_sessions,
  public.training_drills, public.team_sheets to authenticated;
grant select on public.team_sheets to authenticated;
grant usage on schema public to anon, authenticated;

insert into public.training_sessions (day_of_week, start_time, end_time, group_name, venue)
select 'Friday', '19:00', '21:30', 'Division 1', 'Casey Indoor Beach Volleyball'
where not exists (
  select 1 from public.training_sessions
  where day_of_week = 'Friday' and start_time = '19:00' and group_name = 'Division 1'
);

insert into public.training_sessions (day_of_week, start_time, end_time, group_name, venue)
select 'Sunday', '17:00', '19:00', 'Division 2/3', 'Casey Indoor Beach Volleyball'
where not exists (
  select 1 from public.training_sessions
  where day_of_week = 'Sunday' and start_time = '17:00' and group_name = 'Division 2/3'
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'team-sheets',
  'team-sheets',
  false,
  10485760,
  array[
    'application/pdf',
    'text/csv',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Signed-in users can view team sheet files" on storage.objects;
create policy "Signed-in users can view team sheet files"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'team-sheets'
    and exists (
      select 1
      from public.team_sheets
      join public.profiles on profiles.id = (select auth.uid())
      where team_sheets.file_path = storage.objects.name
        and (
          profiles.role in ('admin', 'coach')
          or profiles.team_name = team_sheets.team_name
        )
    )
  );

drop policy if exists "Admins can upload team sheet files" on storage.objects;
drop policy if exists "Staff can upload team sheet files" on storage.objects;
create policy "Staff can upload team sheet files"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'team-sheets'
    and exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role in ('admin', 'coach')
    )
  );

drop policy if exists "Admins can delete team sheet files" on storage.objects;
drop policy if exists "Staff can delete team sheet files" on storage.objects;
create policy "Staff can delete team sheet files"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'team-sheets'
    and exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role in ('admin', 'coach')
    )
  );

create or replace function public.create_player_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, team_name)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 'Player'),
    coalesce(new.raw_user_meta_data ->> 'team_name', '')
  );
  return new;
end;
$$;

drop trigger if exists create_player_profile_after_signup on auth.users;
create trigger create_player_profile_after_signup
  after insert on auth.users
  for each row execute function public.create_player_profile();
