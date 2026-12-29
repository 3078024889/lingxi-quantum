create table if not exists public.siai_demand_responses (
  id uuid primary key default gen_random_uuid(),
  demand_id uuid not null references public.siai_directory_demands(id) on delete cascade,
  author uuid not null references auth.users(id) on delete cascade,
  product text not null check (length(product) between 1 and 100),
  response text not null check (length(response) between 24 and 1000),
  source text not null check (length(source) between 12 and 400),
  created_at timestamptz not null default now(),
  unique (demand_id, author, product)
);
alter table public.siai_demand_responses enable row level security;
revoke all on public.siai_demand_responses from public, anon, authenticated;
grant select, insert on public.siai_demand_responses to service_role;

alter table public.siai_directory_demands
  add column if not exists selected_response uuid references public.siai_demand_responses(id) on delete set null;

create or replace function public.siai_publish_demand_response(p_demand uuid, p_response uuid)
returns uuid language sql volatile security invoker set search_path = '' as $$
  update public.siai_directory_demands d
  set state = 'answered', response = p.response, source = p.source,
      selected_response = p.id, reviewed_at = now()
  from public.siai_demand_responses p
  where d.id = p_demand and p.id = p_response and p.demand_id = d.id
    and d.state = 'published'
  returning d.id;
$$;
revoke all on function public.siai_publish_demand_response(uuid, uuid) from public, anon, authenticated;
grant execute on function public.siai_publish_demand_response(uuid, uuid) to service_role;
