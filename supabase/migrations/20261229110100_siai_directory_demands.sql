create table if not exists public.siai_directory_demands (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  summary text not null check (length(summary) between 12 and 500),
  public_summary text check (length(public_summary) between 12 and 500),
  task text not null check (task in ('video','video_edit','image','code','research','audio','agent','local')),
  budget text not null check (length(budget) <= 60),
  region text not null check (region in ('CN','US','EU','Other')),
  commercial boolean not null,
  response text check (length(response) <= 1000),
  source text check (length(source) <= 400),
  state text not null default 'pending' check (state in ('pending','published','answered','resolved','rejected')),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (state in ('pending','rejected') or (public_summary is not null and reviewed_at is not null)),
  check (state not in ('answered','resolved') or (response is not null and source is not null))
);
alter table public.siai_directory_demands enable row level security;
revoke all on public.siai_directory_demands from public, anon, authenticated;
grant select, insert, update on public.siai_directory_demands to service_role;
create index if not exists siai_directory_demands_owner_time on public.siai_directory_demands(owner,created_at desc);
