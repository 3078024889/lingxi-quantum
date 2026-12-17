
create or replace function public.lingxi_tool_daily_limit(p_user_id uuid)
returns integer language sql stable security definer set search_path='' as $$
 select case when exists(
  select 1 from auth.users u cross join public.money_operator_settings s
  where u.id=p_user_id and u.email_confirmed_at is not null and s.id=true
   and exists(select 1 from unnest(s.admin_emails) email where lower(email)=lower(u.email))
 ) then 10 else 1 end;
$$;
revoke all on function public.lingxi_tool_daily_limit(uuid) from public,anon,authenticated;
grant execute on function public.lingxi_tool_daily_limit(uuid) to service_role;

create or replace function public.lingxi_claim_tool_use_device(
 p_request_id uuid,p_user_id uuid,p_device_hash text,p_tool_slug text,p_units integer
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_day date := (now() at time zone 'Asia/Shanghai')::date;
 v_existing public.lingxi_tool_use_events%rowtype;
 v_pass_until timestamptz;
 v_limit integer;
 v_used integer;
begin
 if p_request_id is null or p_user_id is null or p_device_hash is null or p_device_hash !~ '^[a-f0-9]{64}$'
  or p_tool_slug is null or p_tool_slug !~ '^[a-z0-9-]{1,96}$' or p_units is null or p_units<1 or p_units>1000 then
  return jsonb_build_object('ok',false,'error','INVALID_TOOL_USE');
 end if;
 v_limit:=public.lingxi_tool_daily_limit(p_user_id);
 perform pg_advisory_xact_lock(hashtextextended('lingxi-request:'||p_request_id::text,0));
 -- Administrators share one account-wide allowance across all devices.
 perform pg_advisory_xact_lock(hashtextextended('lingxi-account-device:'||p_tool_slug||':'||v_day::text||':'||p_user_id::text||':'||case when v_limit=10 then 'admin' else p_device_hash end,0));
 select * into v_existing from public.lingxi_tool_use_events where request_id=p_request_id;
 if found then
  if v_existing.user_id<>p_user_id or v_existing.device_hash is distinct from p_device_hash or v_existing.tool_slug<>p_tool_slug or v_existing.units<>p_units then
   return jsonb_build_object('ok',false,'error','IDEMPOTENCY_CONFLICT');
  end if;
  return jsonb_build_object('ok',true,'alreadyClaimed',true,'accessKind',v_existing.access_kind,'requestId',p_request_id);
 end if;
 select max(expires_at) into v_pass_until from public.lingxi_tool_passes
  where user_id=p_user_id and revoked_at is null and starts_at<=now() and expires_at>now();
 if v_pass_until is null then
  if p_units>v_limit then return jsonb_build_object('ok',false,'error','TOOL_PASS_REQUIRED');end if;
  select coalesce(sum(units),0) into v_used from public.lingxi_tool_use_events
   where tool_slug=p_tool_slug and usage_day=v_day and user_id=p_user_id
    and (v_limit=10 or device_hash=p_device_hash) and access_kind='daily_free';
  if v_used+p_units>v_limit then
   return jsonb_build_object('ok',false,'error','DAILY_TOOL_FREE_USED');
  end if;
 end if;
 insert into public.lingxi_tool_use_events(request_id,user_id,ip_hash,device_hash,tool_slug,units,access_kind,usage_day)
 values(p_request_id,p_user_id,null,p_device_hash,p_tool_slug,p_units,case when v_pass_until is null then 'daily_free' else 'pass' end,v_day);
 return jsonb_build_object('ok',true,'alreadyClaimed',false,'accessKind',case when v_pass_until is null then 'daily_free' else 'pass' end,'requestId',p_request_id,'usageDay',v_day,'passExpiresAt',v_pass_until,'dailyFreeLimit',v_limit);
end $$;
revoke all on function public.lingxi_claim_tool_use_device(uuid,uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.lingxi_claim_tool_use_device(uuid,uuid,text,text,integer) to service_role;

create or replace function public.lingxi_tool_use_status_device(p_user_id uuid,p_device_hash text,p_tool_slug text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_day date := (now() at time zone 'Asia/Shanghai')::date;
 v_limit integer; v_used integer; v_pass_until timestamptz;
begin
 if p_user_id is null or p_device_hash is null or p_device_hash !~ '^[a-f0-9]{64}$'
  or p_tool_slug is null or p_tool_slug !~ '^[a-z0-9-]{1,96}$' then
  return jsonb_build_object('ok',false,'error','INVALID_TOOL_USE');
 end if;
 v_limit:=public.lingxi_tool_daily_limit(p_user_id);
 select max(expires_at) into v_pass_until from public.lingxi_tool_passes
  where user_id=p_user_id and revoked_at is null and starts_at<=now() and expires_at>now();
 select coalesce(sum(units),0) into v_used from public.lingxi_tool_use_events
  where user_id=p_user_id and tool_slug=p_tool_slug and usage_day=v_day
   and (v_limit=10 or device_hash=p_device_hash) and access_kind='daily_free';
 return jsonb_build_object('ok',true,'allowed',v_pass_until is not null or v_used<v_limit,
  'passExpiresAt',v_pass_until,'dailyFreeLimit',v_limit,'dailyFreeRemaining',case when v_pass_until is not null then null else greatest(0,v_limit-v_used) end);
end $$;
revoke all on function public.lingxi_tool_use_status_device(uuid,text,text) from public,anon,authenticated;
grant execute on function public.lingxi_tool_use_status_device(uuid,text,text) to service_role;
