import test from 'node:test';
import assert from 'node:assert/strict';
import {originProbeSource,probeExistingOrigin} from '../scripts/cloudflare/probe-existing-com-origin.mjs';

function fixture(fail=false){
 const production={id:'production',pattern:'lingxifield.com/*',script:'lingxifield-com-celestial-20261109'};
 const routes=[production],calls=[];let source='';
 const ok=result=>Response.json({success:true,result});
 const fetcher=async(url,options={})=>{
  url=String(url);calls.push({url,method:options.method??'GET'});
  if(url.endsWith('/zones?name=lingxifield.com'))return ok([{id:'zone',name:'lingxifield.com',status:'active'}]);
  if(url.endsWith('/settings'))return new Response('',{status:404});
  if(url.includes('/workers/scripts/')){
   if(options.method==='PUT'){source=await options.body.get('probe.mjs').text();assert.equal(options.body.get('metadata').includes('secret'),false)}
   return ok({});
  }
  if(url.endsWith('/workers/routes')){
   if(options.method==='POST'){routes.push({id:'ephemeral',...JSON.parse(options.body)});return ok({id:'ephemeral'})}
   return ok(routes.map(r=>({...r})));
  }
  if(url.endsWith('/workers/routes/ephemeral')&&options.method==='DELETE'){routes.splice(1,1);return ok({})}
  if(url.startsWith('https://lingxifield.com/__lingxi_origin_probe_')){
   if(fail)throw Error('NETWORK_TEST_FAILURE');
   return Response.json({checks:[{path:'/api/pay/providers',status:200,providers:{paypal:true}}]},{headers:{'x-lingxi-origin-probe':'123-1'}});
  }
  throw Error('UNEXPECTED_REQUEST_'+url);
 };
 return {fetcher,calls,routes,getSource:()=>source};
}

test('origin probe preserves the production route and removes its exact temporary resources',async()=>{
 const f=fixture(),result=await probeExistingOrigin({account:'account',token:'fixture-only-token',runId:'123-1',fetcher:f.fetcher,log:()=>{}});
 assert.equal(result.checks[0].providers.paypal,true);
 assert.equal(f.routes.length,1);assert.equal(f.routes[0].id,'production');
 assert.ok(f.calls.some(c=>c.url.endsWith('/workers/routes/ephemeral')&&c.method==='DELETE'));
 assert.ok(f.calls.some(c=>c.url.endsWith('/workers/scripts/lingxifield-origin-probe-123-1')&&c.method==='DELETE'));
 assert.equal(f.calls.some(c=>c.url.endsWith('/workers/routes/production')&&c.method!=='GET'),false);
 assert.ok(f.getSource().includes('redirect:"manual"'));
 assert.equal(f.getSource().includes('fixture-only-token'),false);
});

test('origin probe also cleans up when the public probe request fails',async()=>{
 const f=fixture(true);
 await assert.rejects(probeExistingOrigin({account:'account',token:'fixture-only-token',runId:'123-1',fetcher:f.fetcher,log:()=>{}}),/NETWORK_TEST_FAILURE/);
 assert.equal(f.routes.length,1);
 assert.ok(f.calls.some(c=>c.url.endsWith('/workers/scripts/lingxifield-origin-probe-123-1')&&c.method==='DELETE'));
});

test('worker reads only fixed public readiness endpoints and never forwards caller cookies',async()=>{
 const source=originProbeSource('123-1');
 const {default:worker}=await import('data:text/javascript,'+encodeURIComponent(source));
 const original=globalThis.fetch,calls=[];
 globalThis.fetch=async request=>{
  calls.push(request);return Response.json({wechat:true,alipay:true,paypal:true,secret:'MUST_NOT_APPEAR'});
 };
 try{
  const result=await worker.fetch(new Request('https://lingxifield.com/__lingxi_origin_probe_123-1',{headers:{cookie:'sensitive-session',authorization:'Bearer private'}}));
  const text=await result.text();assert.equal(text.includes('MUST_NOT_APPEAR'),false);
  assert.deepEqual(calls.map(r=>new URL(r.url).pathname),['/api/health','/api/pay/providers','/api/money/summary']);
  for(const request of calls){assert.equal(request.method,'GET');assert.equal(request.headers.has('cookie'),false);assert.equal(request.headers.has('authorization'),false)}
  assert.equal((await worker.fetch(new Request('https://lingxifield.com/api/pay/create',{method:'POST'}))).status,404);
 }finally{globalThis.fetch=original}
});

test('probe identifies disabled deployments without exposing response bodies or arbitrary headers',async()=>{
 const {default:worker}=await import('data:text/javascript,'+encodeURIComponent(originProbeSource('124-1')));
 const original=globalThis.fetch;let call=0;
 globalThis.fetch=async()=>new Response('PRIVATE_ERROR_BODY',{status:402,headers:{'x-vercel-error':++call===1?'DEPLOYMENT_DISABLED':'PRIVATE_HEADER_VALUE'}});
 try{
  const result=await worker.fetch(new Request('https://lingxifield.com/__lingxi_origin_probe_124-1'));
  const text=await result.text(),report=JSON.parse(text);
  assert.equal(report.checks[0].deploymentDisabled,true);
  assert.equal(report.checks[1].deploymentDisabled,false);
  assert(report.checks.every(check=>check.status===402));
  assert.equal(text.includes('PRIVATE_'),false);
 }finally{globalThis.fetch=original}
});
