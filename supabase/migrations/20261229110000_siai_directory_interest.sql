create table if not exists public.siai_directory_interest (
  id uuid primary key,
  site text not null check (site in ('lingxifield.cn','lingxifield.com')),
  kind text not null check (kind in ('search','official','detail','compare')),
  product text not null check (length(product) between 1 and 100),
  visitor text not null check (visitor ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now()
);
alter table public.siai_directory_interest enable row level security;
revoke all on public.siai_directory_interest from public, anon, authenticated;
grant insert, select, delete on public.siai_directory_interest to service_role;
create index if not exists siai_directory_interest_site_time
  on public.siai_directory_interest (site, created_at);
create index if not exists siai_directory_interest_time
  on public.siai_directory_interest (created_at);

create or replace function public.siai_interest_windows(p_site text, p_hours integer)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with valid as (
    select * from public.siai_directory_interest
    where site = p_site and p_hours in (24, 168, 720)
      and created_at > now() - make_interval(hours => 2 * p_hours)
      and created_at <= now()
  ), grouped as (
    select kind, product,
      count(distinct visitor) filter (where created_at > now() - make_interval(hours => p_hours)) as current_count,
      count(distinct visitor) filter (where created_at <= now() - make_interval(hours => p_hours)) as previous_count
    from valid group by grouping sets ((kind, product), (kind))
  )
  select jsonb_build_object('asOf', now(), 'rows', coalesce(jsonb_agg(to_jsonb(grouped)), '[]'::jsonb))
  from grouped;
$$;
revoke all on function public.siai_interest_windows(text, integer) from public, anon, authenticated;
grant execute on function public.siai_interest_windows(text, integer) to service_role;

do $retention$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('siai-interest-retention-v3', '25 3 * * *',
      $$delete from public.siai_directory_interest where created_at < now() - interval '65 days'$$);
  end if;
end;
$retention$;
