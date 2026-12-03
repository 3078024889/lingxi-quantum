// Read public readiness from the existing DNS origin. Never sends a login cookie,
// changes a merchant flag, creates an order or replaces a production route.
import {pathToFileURL} from 'node:url';
export function originProbeSource(runId) {
 if(!/^\d+-\d+$/.test(runId))throw Error('INVALID_PROBE_ID');
 return `export default {async fetch(request){
  const url=new URL(request.url);
  if(request.method!=="GET"||url.hostname!=="lingxifield.com"||url.pathname!=="/__lingxi_origin_probe_${runId}")return new Response("Not found",{status:404});
  const checks=[];
  for(const path of ["/api/health","/api/pay/providers","/api/money/summary"]){
   try{
    const target=new URL(path,url.origin);
    const response=await fetch(new Request(target,{method:"GET",redirect:"manual",headers:{accept:"application/json","cache-control":"no-cache"},signal:AbortSignal.timeout(12000)}));
    const check={path,status:response.status,deploymentDisabled:response.headers.get("x-vercel-error")==="DEPLOYMENT_DISABLED"};
    if(path==="/api/pay/providers"&&response.status===200&&response.headers.get("content-type")?.includes("application/json")){
     const data=await response.json();
     check.providers=Object.fromEntries(["wechat","alipay","paypal","cnyBalanceTopupReady","usdBalanceTopupReady"].map(key=>[key,data[key]===true]));
    }
    checks.push(check);
   }catch{checks.push({path,status:0,error:"ORIGIN_NETWORK_UNAVAILABLE"})}
  }
  return Response.json({checks},{headers:{"cache-control":"no-store","x-lingxi-origin-probe":"${runId}"}});
 }};`;
}

export async function probeExistingOrigin({account,token,runId,fetcher=fetch,log=console.log}) {
 if(!account||!token)throw Error('CLOUDFLARE_ACCESS_NOT_CONFIGURED');
 const source=originProbeSource(runId),name=`lingxifield-origin-probe-${runId}`;
 const pattern=`lingxifield.com/__lingxi_origin_probe_${runId}`;
 const root='https://api.cloudflare.com/client/v4';
 async function api(path,options={}){
  const response=await fetcher(root+path,{...options,headers:{authorization:`Bearer ${token}`,...options.headers},signal:AbortSignal.timeout(30000)});
  const data=await response.json();
  if(!response.ok||data.success!==true)throw Error(`CF_PROBE_API_FAILED_${response.status}`);
  return data.result;
 }
 const zones=await api('/zones?name=lingxifield.com');
 const matches=zones.filter(z=>z.name==='lingxifield.com'&&z.status==='active');
 if(matches.length!==1)throw Error('COM_ZONE_NOT_UNIQUE');
 const zone=matches[0].id,routePath=`/zones/${zone}/workers/routes`;
 const before=await api(routePath);
 if(!before.some(r=>r.pattern==='lingxifield.com/*'&&r.script==='lingxifield-com-celestial-20261109'))throw Error('COM_PRODUCTION_ROUTE_CHANGED');
 if(before.some(r=>r.pattern===pattern||r.script===name))throw Error('PROBE_ALREADY_EXISTS');
 const existing=await fetcher(`${root}/accounts/${account}/workers/scripts/${name}/settings`,{headers:{authorization:`Bearer ${token}`},signal:AbortSignal.timeout(30000)});
 if(existing.status!==404)throw Error('PROBE_WORKER_NOT_CONFIRMED_ABSENT');
 let created=false,routeId;
 try{
  const body=new FormData();body.set('metadata',JSON.stringify({main_module:'probe.mjs',compatibility_date:'2026-11-06',bindings:[],observability:{enabled:false}}));
  body.set('probe.mjs',new Blob([source],{type:'application/javascript+module'}),'probe.mjs');
  await api(`/accounts/${account}/workers/scripts/${name}`,{method:'PUT',body});created=true;
  const added=await api(routePath,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({pattern,script:name})});routeId=added.id;
  if(!routeId)throw Error('PROBE_ROUTE_ID_MISSING');
  let report;
  for(let attempt=0;attempt<6;attempt++){
   const response=await fetcher('https://'+pattern,{headers:{accept:'application/json','cache-control':'no-cache'},redirect:'manual',signal:AbortSignal.timeout(45000)});
   if(response.status===200&&response.headers.get('x-lingxi-origin-probe')===runId){report=await response.json();break}
   await new Promise(resolve=>setTimeout(resolve,2000));
  }
  if(!Array.isArray(report?.checks))throw Error('ORIGIN_PROBE_DID_NOT_PROPAGATE');
  log('COM_EXISTING_DNS_ORIGIN '+JSON.stringify(report));
  return report;
 }finally{
  // Delete only this exact ephemeral probe. Keep every pre-existing route intact.
  try{
   if(created&&!routeId){
    const owned=(await api(routePath)).filter(r=>r.pattern===pattern&&r.script===name);
    if(owned.length>1)throw Error('PROBE_ROUTE_NOT_UNIQUE');
    routeId=owned[0]?.id;
   }
   if(routeId)await api(routePath+'/'+routeId,{method:'DELETE'});
  }
  finally{if(created)await api(`/accounts/${account}/workers/scripts/${name}`,{method:'DELETE'})}
  const after=await api(routePath),snapshot=routes=>JSON.stringify(routes.map(r=>({id:r.id,pattern:r.pattern,script:r.script??null})).sort((a,b)=>a.id.localeCompare(b.id)));
  if(snapshot(before)!==snapshot(after))throw Error('PRODUCTION_ROUTE_INVENTORY_CHANGED');
  log('ORIGIN_PROBE_REMOVED_PRODUCTION_ROUTES_PRESERVED');
 }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 await probeExistingOrigin({account:process.env.CLOUDFLARE_ACCOUNT_ID,token:process.env.CLOUDFLARE_API_TOKEN,runId:`${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT}`});
}
