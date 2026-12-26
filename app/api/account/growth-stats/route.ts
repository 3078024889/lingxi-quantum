import {NextRequest,NextResponse} from "next/server";
import {moneyAdministrator} from "@/lib/money/operator-settings";
import {createAdminClient} from "@/lib/supabase/admin";
import {summarizeGrowthVisits,summarizeGrowthToolFunnel,type GrowthToolEvent} from "@/lib/analytics/growth-attribution";

import {growthSite,siteGrowthRecords,summarizeLandingPages,type GrowthSiteVisit,summarizeToolPassJourney} from "@/lib/analytics/growth-site-report";

export const dynamic="force-dynamic";
export const runtime="nodejs";
const privateHeaders={"Cache-Control":"private, no-store"};

/** Aggregate bounded source labels and anonymous completion events; never expose hashes or identities. */
export async function GET(req:NextRequest){
 try{
  if(!await moneyAdministrator())
   return NextResponse.json({error:"FORBIDDEN"},{status:403,headers:privateHeaders});
  const n=Number(req.nextUrl.searchParams.get("days")||7);
  const days=[7,30,90].includes(n)?n:7;
  const now=new Date();
  const since=new Date(now.getTime()-days*86400000).toISOString();
  const site=growthSite(req.nextUrl.searchParams.get("site"));
  const admin=createAdminClient();
  const [visitsResult,eventsResult]=await Promise.all([
   admin.from("site_page_views")
    .select("occurred_at,host,path,session_hash,utm_source,utm_campaign,utm_content,referrer_host",{count:"exact"})
    .gte("occurred_at",since).order("occurred_at",{ascending:false}).limit(10000),
   admin.from("tool_events")
    .select("session_id,tool_id,event_type,metadata,created_at",{count:"exact"})
    .gte("created_at",since).order("created_at",{ascending:false}).limit(20000)
  ]);
  if(visitsResult.error||!visitsResult.data||eventsResult.error||!eventsResult.data)throw new Error("GROWTH_STATS_UNAVAILABLE");
  const allVisits=visitsResult.data as GrowthSiteVisit[];
  const allEvents=eventsResult.data as GrowthToolEvent[];
  const visitsTotal=visitsResult.count??allVisits.length;
  const eventsTotal=eventsResult.count??allEvents.length;
  const {visits,events,unknownEventHosts}=siteGrowthRecords(allVisits,allEvents,site);
  const report=summarizeGrowthVisits(visits,site?visits.length:visitsTotal);
  const funnel=summarizeGrowthToolFunnel(visits,events,site?events.length:eventsTotal);
  return NextResponse.json({windowDays:days,generatedAt:now.toISOString(),...report,...funnel,
   site,unknownEventHosts,siteSampleIncomplete:Boolean(site&&(visitsTotal>allVisits.length||eventsTotal>allEvents.length)),
   ...summarizeLandingPages(visits,now,days),toolPassJourney:summarizeToolPassJourney(visits,events)},
   {headers:privateHeaders});
 }catch{
  return NextResponse.json({error:"GROWTH_STATS_UNAVAILABLE"},{status:503,headers:privateHeaders});
 }
}
