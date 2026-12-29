import {NextRequest, NextResponse} from 'next/server';
import {revalidateTag} from 'next/cache';
import {createClient} from '@/lib/supabase/server';
import {createAdminClient} from '@/lib/supabase/admin';
import {analyticsRequestSite} from '@/lib/analytics/request-site';
import {boundedRequestJson} from '@/lib/security/bounded-request-json';
import {enforceAbuseGuard} from '@/lib/security/abuse-guard';
import {TASK_FACETS} from '@/lib/siai-home-facets';
import {getSiaiCatalog} from '@/app/siai/catalog-data';

export const dynamic = 'force-dynamic';
const json = (body: unknown, status=200) => NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const clean = (v:unknown) => typeof v==='string' ? v.trim().replace(/[\u0000-\u001f]/g,' ') : '';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const regions = ['CN','US','EU','Other'];
const safeOrigin = (req:NextRequest) => analyticsRequestSite(req.headers,req.nextUrl.hostname);
const moderator = (email?:string) => Boolean(email&&process.env.TOOL_ADMIN_EMAILS?.split(',').some(value=>value.trim().toLowerCase()===email.toLowerCase()));
const hasSession = (req:NextRequest) => req.cookies.getAll().some(({name,value})=>value&&/^sb-.+-auth-token(?:\.\d+)?$/.test(name));

export async function GET(req:NextRequest) {
 if(!hasSession(req))return json({error:'LOGIN_REQUIRED'},401);
 try {
  const {data:{user}}=await createClient().auth.getUser();
  if(!user)return json({error:'LOGIN_REQUIRED'},401);
  const review=req.nextUrl.searchParams.get('review')==='1';
  if(review&&(!user.email_confirmed_at||!moderator(user.email)))return json({error:'FORBIDDEN'},403);
  let query=createAdminClient().from('siai_directory_demands').select('id,summary,task,budget,region,state,response,created_at');
  query=review?query.eq('state','pending'):query.eq('owner',user.id);
  const {data,error}=await query.order('created_at',{ascending:false}).limit(30);
  return error?json({error:'DEMANDS_UNAVAILABLE'},503):json({items:data});
 }catch{return json({error:'DEMANDS_UNAVAILABLE'},503);}
}

export async function POST(req:NextRequest) {
 if(!safeOrigin(req))return json({error:'INVALID_ORIGIN'},403);
 if(!hasSession(req))return json({error:'LOGIN_REQUIRED'},401);
 try{
  const {data:{user}}=await createClient().auth.getUser();
  if(!user)return json({error:'LOGIN_REQUIRED'},401);
  const input=await boundedRequestJson(req,2048) as Record<string,unknown>;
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
  if(!user?.email_confirmed_at||!moderator(user.email))return json({error:'FORBIDDEN'},403);
  const input=await boundedRequestJson(req,4096) as Record<string,unknown>;
  const id=clean(input?.id), state=clean(input?.state), summary=clean(input?.summary), response=clean(input?.response), source=clean(input?.source);
  if(!uuid.test(id)||!['published','answered','resolved','rejected'].includes(state)||
     (state!=='rejected'&&(summary.length<12||summary.length>500))||response.length>1000||source.length>400)return json({error:'INVALID_REVIEW'},400);
  if(state==='answered'||state==='resolved'){
   const origin=new URL(source);
   if(!response||origin.protocol!=='https:'||origin.username||origin.password||origin.port||
      !getSiaiCatalog().rows.some(row=>new URL(row.website).hostname===origin.hostname))return json({error:'INVALID_EVIDENCE'},400);
  }
  const {data,error}=await createAdminClient().from('siai_directory_demands')
   .update({state,public_summary:state==='rejected'?null:summary,response:response||null,
     source:state==='answered'||state==='resolved'?source:null,reviewed_at:new Date().toISOString()})
   .eq('id',id).select('id').maybeSingle();
  if(error||!data)return json({error:'REVIEW_UNAVAILABLE'},error?503:404);
  revalidateTag('siai-directory-demands');
  return json(data);
 }catch{return json({error:'REVIEW_UNAVAILABLE'},503);}
}
