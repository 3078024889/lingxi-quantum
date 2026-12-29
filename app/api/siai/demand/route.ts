import {NextRequest, NextResponse} from 'next/server';
import {revalidateTag} from 'next/cache';
import {createClient} from '@/lib/supabase/server';
import {createAdminClient} from '@/lib/supabase/admin';
import {analyticsRequestSite} from '@/lib/analytics/request-site';
import {boundedRequestJson} from '@/lib/security/bounded-request-json';
import {enforceAbuseGuard} from '@/lib/security/abuse-guard';
import {TASK_FACETS} from '@/lib/siai-home-facets';
import {getSiaiCatalog,getPublishedSiaiRows} from '@/app/siai/catalog-data';

export const dynamic = 'force-dynamic';
const json = (body: unknown, status=200) => NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const clean = (v:unknown) => typeof v==='string' ? v.trim().replace(/[\u0000-\u001f]/g,' ') : '';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const regions = ['CN','US','EU','Other'];
const safeOrigin = (req:NextRequest) => analyticsRequestSite(req.headers,req.nextUrl.hostname);
const moderator = (email?:string) => Boolean(email&&process.env.TOOL_ADMIN_EMAILS?.split(',').some(value=>value.trim().toLowerCase()===email.toLowerCase()));
const hasSession = (req:NextRequest) => req.cookies.getAll().some(({name,value})=>value&&/^sb-.+-auth-token(?:\.\d+)?$/.test(name));
const domain = (host:string) => host.toLowerCase().replace(/^www\./,'');
function officialUrl(value:string):URL|null {
 try {
  const parsed = new URL(value);
  return parsed.protocol === 'https:' && !parsed.username && !parsed.password && !parsed.port ? parsed : null;
 } catch { return null; }
}

export async function GET(req:NextRequest) {
 if(!hasSession(req))return json({error:'LOGIN_REQUIRED'},401);
 try {
  const {data:{user}}=await createClient().auth.getUser();
  if(!user)return json({error:'LOGIN_REQUIRED'},401);
  const review=req.nextUrl.searchParams.get('review')==='1';
  if(review&&(!user.email_confirmed_at||!moderator(user.email)))return json({error:'FORBIDDEN'},403);
  const db=createAdminClient();
  let query=db.from('siai_directory_demands').select('id,summary,public_summary,task,budget,region,state,response,created_at');
  query=review?query.in('state',['pending','published']):query.eq('owner',user.id);
  const {data,error}=await query.order('created_at',{ascending:false}).limit(30);
  if(error)return json({error:'DEMANDS_UNAVAILABLE'},503);
  const awaiting = review ? (data??[]).filter(item=>item.state==='published').map(item=>item.id) : [];
  if(!awaiting.length)return json({items:data,proposals:[]});
  const proposals=await db.from('siai_demand_responses').select('id,demand_id,product,response,source').in('demand_id',awaiting).order('created_at').limit(90);
  return proposals.error?json({error:'DEMANDS_UNAVAILABLE'},503):json({items:data,proposals:proposals.data});
 }catch{return json({error:'DEMANDS_UNAVAILABLE'},503);}
}

export async function POST(req:NextRequest) {
 if(!safeOrigin(req))return json({error:'INVALID_ORIGIN'},403);
 if(!hasSession(req))return json({error:'LOGIN_REQUIRED'},401);
 try{
  const {data:{user}}=await createClient().auth.getUser();
  if(!user)return json({error:'LOGIN_REQUIRED'},401);
  let input:Record<string,unknown>;
  try{input=await boundedRequestJson(req,4096) as Record<string,unknown>;}catch{return json({error:'INVALID_DEMAND'},400);}
  if(input?.action==='propose'){
   const demandId=clean(input.id), product=clean(input.product), response=clean(input.response), source=clean(input.source);
   const proof=officialUrl(source);
   if(!uuid.test(demandId)||response.length<24||response.length>1000||source.length>400||!proof)return json({error:'INVALID_RESPONSE'},400);
   const row=getPublishedSiaiRows().find(entry=>entry.id===product&&entry.kind==='company');
   const officialHosts=new Set([row?.website,row?.companySource].flatMap(value=>{
    const url=value&&officialUrl(value);
    return url?[domain(url.hostname)]:[];
   }));
   const workDomain=user.email?.split('@').at(-1)?.toLowerCase()??'';
   if(!user.email_confirmed_at||!officialHosts.has(workDomain)||!officialHosts.has(domain(proof.hostname)))return json({error:'VENDOR_DOMAIN_REQUIRED'},403);
   const guard=await enforceAbuseGuard(req,{scope:'siai-demand-response',userId:user.id,accountLimit:12,ipLimit:48});
   if(!guard.ok)return json({error:guard.error},guard.status);
   const db=createAdminClient();
   const demand=await db.from('siai_directory_demands').select('id').eq('id',demandId).eq('state','published').maybeSingle();
   if(demand.error)return json({error:'DEMANDS_UNAVAILABLE'},503);
   if(!demand.data)return json({error:'DEMAND_NOT_OPEN'},409);
   const {data,error}=await db.from('siai_demand_responses').insert({demand_id:demandId,author:user.id,product,response,source})
    .select('id').single();
   if(error?.code==='23505')return json({error:'RESPONSE_EXISTS'},409);
   return error?json({error:'DEMANDS_UNAVAILABLE'},503):json({id:data.id,state:'pending'},202);
  }
  const summary=clean(input?.summary), task=clean(input?.task), region=clean(input?.region), budget=clean(input?.budget);
  if(summary.length<12||summary.length>500||!TASK_FACETS.some(value=>value!=='all'&&value===task)||
     !regions.includes(region)||(budget&&!/^(USD|CNY|EUR) [0-9]{1,7}(?:\.[0-9]{1,2})?(?:\s?\/\s?(month|year|task))?$/i.test(budget))||
     typeof input?.commercial!=='boolean')return json({error:'INVALID_DEMAND'},400);
  const guard=await enforceAbuseGuard(req,{scope:'siai-demand',userId:user.id,accountLimit:6,ipLimit:36,windowSeconds:3600});
  if(!guard.ok)return json({error:guard.error},guard.status);
  const {data,error}=await createAdminClient().from('siai_directory_demands')
    .insert({owner:user.id,summary,task,region,budget,commercial:input.commercial}).select('id,state').single();
  return error?json({error:'DEMANDS_UNAVAILABLE'},503):json(data,202);
 }catch{return json({error:'DEMANDS_UNAVAILABLE'},503);}
}

export async function PATCH(req:NextRequest) {
 if(!safeOrigin(req))return json({error:'INVALID_ORIGIN'},403);
 if(!hasSession(req))return json({error:'LOGIN_REQUIRED'},401);
 try{
  const {data:{user}}=await createClient().auth.getUser();
  if(!user)return json({error:'LOGIN_REQUIRED'},401);
  let input:Record<string,unknown>;
  try{input=await boundedRequestJson(req,4096) as Record<string,unknown>;}catch{return json({error:'INVALID_REVIEW'},400);}
  const id=clean(input?.id), state=clean(input?.state), summary=clean(input?.summary), response=clean(input?.response), source=clean(input?.source);
  if(!uuid.test(id))return json({error:'INVALID_REVIEW'},400);
  const db=createAdminClient();
  if(input?.action==='helpful'){
   const {data,error}=await db.from('siai_directory_demands').update({state:'resolved'}).eq('id',id).eq('owner',user.id)
    .in('state',['answered','resolved']).select('id').maybeSingle();
   if(error||!data)return json({error:'REVIEW_UNAVAILABLE'},error?503:404);
   revalidateTag('siai-directory-demands');
   return json(data);
  }
  if(!user.email_confirmed_at||!moderator(user.email))return json({error:'FORBIDDEN'},403);
  if(input?.action==='approve-response'){
   const proposal=clean(input.responseId);
   if(!uuid.test(proposal))return json({error:'INVALID_REVIEW'},400);
   const {data,error}=await db.rpc('siai_publish_demand_response',{p_demand:id,p_response:proposal});
   if(error||!data)return json({error:'REVIEW_UNAVAILABLE'},error?503:409);
   revalidateTag('siai-directory-demands');
   return json({id:data});
  }
  if(!['published','answered','resolved','rejected'].includes(state)||
     (state!=='rejected'&&(summary.length<12||summary.length>500))||response.length>1000||source.length>400)return json({error:'INVALID_REVIEW'},400);
  if(state==='answered'||state==='resolved'){
   const origin=officialUrl(source);
   if(!response||!origin||
      !getSiaiCatalog().rows.some(row=>new URL(row.website).hostname===origin.hostname))return json({error:'INVALID_EVIDENCE'},400);
  }
  const {data,error}=await db.from('siai_directory_demands')
   .update({state,public_summary:state==='rejected'?null:summary,response:response||null,
     source:state==='answered'||state==='resolved'?source:null,reviewed_at:new Date().toISOString()})
   .eq('id',id).in('state',state==='published'||state==='rejected'?['pending']:['published','answered']).select('id').maybeSingle();
  if(error||!data)return json({error:'REVIEW_UNAVAILABLE'},error?503:404);
  revalidateTag('siai-directory-demands');
  return json(data);
 }catch{return json({error:'REVIEW_UNAVAILABLE'},503);}
}
