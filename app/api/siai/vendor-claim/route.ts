import {NextRequest,NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createAdminClient} from '@/lib/supabase/admin';
import {analyticsRequestSite} from '@/lib/analytics/request-site';
import {boundedRequestJson} from '@/lib/security/bounded-request-json';
import {enforceAbuseGuard} from '@/lib/security/abuse-guard';
import {getSiaiCatalog} from '@/app/siai/catalog-data';
import {cleanSubmissionText as text,hasAccountSession,isSiaiReviewer,httpsEvidence,officialHost,submissionId} from '@/lib/siai/account-review';

export const dynamic='force-dynamic';
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const sameSite=(req:NextRequest)=>analyticsRequestSite(req.headers,req.nextUrl.hostname);
const columns='id,product,evidence,note,state,decision,domain_verified,submitted_at';

export async function GET(req:NextRequest){
 if(!hasAccountSession(req))return json({error:'LOGIN_REQUIRED'},401);
 try{
  const {data:{user}}=await createClient().auth.getUser();
  if(!user)return json({error:'LOGIN_REQUIRED'},401);
  const review=req.nextUrl.searchParams.get('review')==='1';
  if(review&&(!user.email_confirmed_at||!isSiaiReviewer(user.email)))return json({error:'FORBIDDEN'},403);
  const base=createAdminClient().from('siai_vendor_claim_receipts').select(columns);
  const {data,error}=await (review?base.eq('state','pending'):base.eq('applicant',user.id)).order('submitted_at',{ascending:false}).limit(30);
  return error?json({error:'CLAIM_UNAVAILABLE'},503):json({items:data});
 }catch{return json({error:'CLAIM_UNAVAILABLE'},503);}
}

export async function POST(req:NextRequest){
 if(!sameSite(req))return json({error:'INVALID_ORIGIN'},403);
 if(!hasAccountSession(req))return json({error:'LOGIN_REQUIRED'},401);
 try{
  const {data:{user}}=await createClient().auth.getUser();
  if(!user)return json({error:'LOGIN_REQUIRED'},401);
  if(!user.email_confirmed_at)return json({error:'CONFIRMED_ACCOUNT_REQUIRED'},403);
  let input:Record<string,unknown>;
  try{input=await boundedRequestJson(req,2600) as Record<string,unknown>;}catch{return json({error:'INVALID_CLAIM'},400);}
  const product=text(input?.product), evidence=text(input?.evidence), note=text(input?.note);
  const entry=getSiaiCatalog().rows.find(row=>row.id===product&&row.kind==='company');
  const urls=new Set([entry?.website,entry?.companySource,entry?.legalSource].flatMap(value=>{
   const url=value&&httpsEvidence(value);
   return url?[officialHost(url.hostname)]:[];
  }));
  const source=httpsEvidence(evidence);
  if(!entry||!source||!urls.has(officialHost(source.hostname))||evidence.length>400||note.length<12||note.length>600)return json({error:'INVALID_CLAIM'},400);
  const vendorDomains=new Set([entry.website,entry.companySource].flatMap(value=>{
   const url=value&&httpsEvidence(value);
   return url?[officialHost(url.hostname)]:[];
  }));
  const domainVerified=vendorDomains.has(user.email?.split('@').at(-1)?.toLowerCase()??'');
  const guard=await enforceAbuseGuard(req,{scope:'siai-vendor-account-claim',userId:user.id,accountLimit:8,ipLimit:40});
  if(!guard.ok)return json({error:guard.error},guard.status);
  const {data,error}=await createAdminClient().from('siai_vendor_claim_receipts')
   .insert({applicant:user.id,product,evidence,note,domain_verified:domainVerified}).select(columns).single();
  if(error?.code==='23505')return json({error:'CLAIM_ALREADY_PENDING'},409);
  return error?json({error:'CLAIM_UNAVAILABLE'},503):json(data,202);
 }catch{return json({error:'CLAIM_UNAVAILABLE'},503);}
}

export async function PATCH(req:NextRequest){
 if(!sameSite(req))return json({error:'INVALID_ORIGIN'},403);
 if(!hasAccountSession(req))return json({error:'LOGIN_REQUIRED'},401);
 try{
  const {data:{user}}=await createClient().auth.getUser();
  if(!user?.email_confirmed_at||!isSiaiReviewer(user.email))return json({error:'FORBIDDEN'},403);
  let input:Record<string,unknown>;
  try{input=await boundedRequestJson(req,1400) as Record<string,unknown>;}catch{return json({error:'INVALID_DECISION'},400);}
  const id=text(input?.id),state=text(input?.state),decision=text(input?.decision);
  if(!submissionId.test(id)||!['approved','rejected'].includes(state)||decision.length<6||decision.length>400)return json({error:'INVALID_DECISION'},400);
  const {data,error}=await createAdminClient().from('siai_vendor_claim_receipts')
   .update({state,decision,reviewed_at:new Date().toISOString()}).eq('id',id).eq('state','pending').select('id').maybeSingle();
  if(error?.code==='23505')return json({error:'PRODUCT_ALREADY_CLAIMED'},409);
  if(error||!data)return json({error:'CLAIM_UNAVAILABLE'},error?503:409);
  return json(data);
 }catch{return json({error:'CLAIM_UNAVAILABLE'},503);}
}
