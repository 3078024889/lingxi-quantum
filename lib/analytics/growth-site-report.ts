import type {GrowthToolEvent,GrowthVisit} from "./growth-attribution";

export const GROWTH_SITES=["lingxifield.cn","lingxifield.com"] as const;
export type GrowthSite=typeof GROWTH_SITES[number];
export type GrowthSiteVisit=GrowthVisit&{host:string};

export function growthSite(value:unknown):GrowthSite|null{
 return GROWTH_SITES.find(host=>host===value)??null;
}

export function siteGrowthRecords(visits:GrowthSiteVisit[],events:GrowthToolEvent[],site:GrowthSite|null){
 if(!site)return {visits,events,unknownEventHosts:0};
 const siteBySession=new Map(visits.flatMap(row=>row.session_hash?[[row.session_hash,row.host] as const]:[]));
 let unknownEventHosts=0;
 const selectedEvents=events.filter(event=>{
  const host=growthSite(event.metadata?.host)??siteBySession.get(event.session_id??"");
  if(!host)unknownEventHosts++;
  return host===site;
 });
 return {visits:visits.filter(row=>row.host===site),events:selectedEvents,unknownEventHosts};
}

const dateLabel=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit"});

export function summarizeLandingPages(visits:GrowthSiteVisit[],now:Date,days:number){
 const daily=new Map<string,number>();
 for(let previous=days;previous>=0;previous--){
  daily.set(dateLabel.format(new Date(now.getTime()-previous*86400000)),0);
 }
 const pages=new Map<string,{views:number;sessions:Set<string>}>();
 for(const visit of visits){
  const epoch=Date.parse(visit.occurred_at);
  if(!Number.isFinite(epoch))continue;
  const day=dateLabel.format(epoch);
  if(daily.has(day))daily.set(day,(daily.get(day)??0)+1);
  const current=pages.get(visit.path)??{views:0,sessions:new Set<string>()};
  current.views++;
  if(visit.session_hash)current.sessions.add(visit.session_hash);
  pages.set(visit.path,current);
 }
 return {
  daily:[...daily].map(([date,views])=>({date,views})),
  pages:[...pages].sort(([pa,a],[pb,b])=>b.views-a.views||pa.localeCompare(pb)).slice(0,10)
   .map(([path,data])=>({path,views:data.views,sessions:data.sessions.size}))
 };
}

export function summarizeToolPassJourney(visits:readonly GrowthSiteVisit[],events:readonly GrowthToolEvent[]){
 const views=visits.filter(visit=>visit.path.split(/[?#]/,1)[0]==="/tools/pass").length;
 const clicks=events.filter(event=>event.event_type==="pass_tool_clicked");
 const selections=events.filter(event=>event.event_type==="pass_offer_selected");
 return {
  views,
  toolClicks:clicks.length,
  comparisonClicks:clicks.filter(event=>event.metadata?.entry==="compare").length,
  checkoutStarts:events.filter(event=>event.event_type==="pass_checkout_started").length,
  planSelections:[7,30,90,365].map(days=>({days,count:selections.filter(event=>event.metadata?.quantity===days).length})),
 };
}
