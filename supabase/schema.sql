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
  created_at timestamptz not null default now()
);

create table if not exists public.coach_feedback (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.profiles (id) on delete cascade,
  coach_name text not null,
  session_date date not null,
  notes text not null,
  created_at timestamptz not null default now()
);

alter table public.teams enable row level security;
alter table public.profiles enable row level security;
alter table public.coach_feedback enable row level security;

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

grant select on public.teams to anon, authenticated;
grant select on public.profiles, public.coach_feedback to authenticated;
grant usage on schema public to anon, authenticated;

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
