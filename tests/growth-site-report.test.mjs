import test from "node:test";
import assert from "node:assert/strict";
import {publicVisitPath} from "../lib/analytics/public-visit.ts";
import {growthSite,siteGrowthRecords,summarizeLandingPages} from "../lib/analytics/growth-site-report.ts";

const visit=(host,path,session_hash,occurred_at="2026-12-17T03:00:00Z")=>({
 host,path,session_hash,occurred_at,utm_source:null,utm_campaign:null,utm_content:null,referrer_host:null
});
const event=(session_id,metadata={})=>({session_id,tool_id:"pdf-compress",event_type:"tool_open",metadata,created_at:"2026-12-17T03:00:00Z"});

test("site filtering uses explicit event host or a historical session match",()=>{
 const visits=[visit("lingxifield.cn","/","cn"),visit("lingxifield.com","/","com")];
 const events=[event("cn"),event("com"),event("new",{host:"lingxifield.cn"}),event("unknown")];
 const china=siteGrowthRecords(visits,events,"lingxifield.cn");
 assert.deepEqual(china.visits,visits.slice(0,1));
 assert.deepEqual(china.events,[events[0],events[2]]);
 assert.equal(china.unknownEventHosts,1);
 assert.equal(siteGrowthRecords(visits,events,null).events.length,4);
 assert.equal(growthSite("foo.example"),null);
});

test("report aggregates only counts and keeps Beijing midnight boundaries",()=>{
 const visits=[
  visit("lingxifield.cn","/tools/pdf-compress","session-a","2026-12-16T15:59:00Z"),
  visit("lingxifield.cn","/tools/pdf-compress","session-a","2026-12-16T16:00:01Z"),
  visit("lingxifield.cn","/tools","session-b","2026-12-17T02:00:00Z")
 ];
 assert.deepEqual(summarizeLandingPages(visits,new Date("2026-12-17T04:00:00Z"),1),{
  daily:[{date:"2026-12-16",views:1},{date:"2026-12-17",views:2}],
  pages:[{path:"/tools/pdf-compress",views:2,sessions:1},{path:"/tools",views:1,sessions:1}]
 });
});

test("new public entries are counted without query strings or product identifiers",()=>{
 assert.equal(publicVisitPath("/solutions"),"/solutions");
 assert.equal(publicVisitPath("/ar/siai/cost-calculator"),"/ar/siai/cost-calculator");
 assert.equal(publicVisitPath("/en/siai/product/chatgpt"),"/siai/product");
 assert.equal(publicVisitPath(publicVisitPath("/en/siai/product/chatgpt")),"/siai/product");
 assert.equal(publicVisitPath("/siai/compare?compare=id"),null);
 assert.equal(publicVisitPath("/account/search-growth"),null);
});
