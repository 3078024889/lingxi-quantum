import {NextRequest,NextResponse} from "next/server";
import {createAdminClient} from "@/lib/supabase/admin";
import {boundedRequestJson} from "@/lib/security/bounded-request-json";
import {enforceAbuseGuard} from "@/lib/security/abuse-guard";
import {analyticsRequestSite} from "@/lib/analytics/request-site";
import {createHash} from "node:crypto";
export const runtime="nodejs";
const ALLOWED=new Set(["tool_open","file_selected","process_started","process_completed","process_failed","export_clicked","pass_offer_selected","pass_tool_clicked","pass_checkout_started"]);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const cleanLabel=(v:unknown)=>typeof v==="string"&&/^[a-z0-9][a-z0-9_-]{0,47}$/i.test(v)?v.toLowerCase():null;
export async function POST(req:NextRequest){
 const host=analyticsRequestSite(req.headers,req.nextUrl.hostname);
 if(!host)return NextResponse.json({ok:false},{status:403});
 if(req.headers.get("dnt")==="1"||req.headers.get("sec-gpc")==="1"||/bot|crawler|spider|headless/i.test(req.headers.get("user-agent")||""))return new NextResponse(null,{status:204});
 try{
  const body=await boundedRequestJson(req,2048) as Record<string,unknown>;
  if(!body||!ALLOWED.has(String(body.eventType))||typeof body.toolId!=="string"||!/^[a-z][a-z0-9-]{1,80}$/.test(body.toolId)||typeof body.sessionId!=="string"||!UUID.test(body.sessionId))return NextResponse.json({ok:false},{status:400});
  const guard=await enforceAbuseGuard(req,{scope:"tool-usage",ipLimit:600,windowSeconds:3600});
  if(!guard.ok)return NextResponse.json({ok:false},{status:guard.status});
  const metadata:Record<string,number|string>={host};
  const src=body.metadata&&typeof body.metadata==="object"?body.metadata as Record<string,unknown>:{};
  for(const key of ["duration_ms","file_count","failed_count","quantity"]){const v=src[key];if(typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=86400000)metadata[key]=Math.floor(v)}
  if(body.eventType==="pass_tool_clicked"&&["compare","popular","directory","case","free"].includes(String(src.entry)))metadata.entry=String(src.entry);
  const attribution=body.attribution&&typeof body.attribution==="object"?body.attribution as Record<string,unknown>:{};
  const utm_source=cleanLabel(attribution.utm_source);
  if(utm_source){
   metadata.utm_source=utm_source;
   const campaign=cleanLabel(attribution.utm_campaign),content=cleanLabel(attribution.utm_content);
   if(campaign)metadata.utm_campaign=campaign;
   if(content)metadata.utm_content=content;
  }
  const day=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Shanghai"}).format(new Date());
  // Identical host+day hashing to /api/analytics/visit enables anonymous session joins.
  const session_id=createHash("sha256").update(day+":"+host+":"+body.sessionId).digest("hex");
  const {error}=await createAdminClient().from("tool_events").insert({user_id:null,session_id,tool_id:body.toolId,event_type:body.eventType,metadata});
  if(error)return NextResponse.json({ok:false},{status:503});
  return NextResponse.json({ok:true});
 }catch{return NextResponse.json({ok:false},{status:400})}
}
