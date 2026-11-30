// Read-only. Never print credentials, binding values, or production source code.
const token=process.env.CLOUDFLARE_API_TOKEN,account=process.env.CLOUDFLARE_ACCOUNT_ID;
if(!token||!account)throw Error('CLOUDFLARE_CONFIGURATION_MISSING');
const base='https://api.cloudflare.com/client/v4';
async function request(path){const response=await fetch(base+path,{headers:{authorization:'Bearer '+token},signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error('CF_READ_HTTP_'+response.status);return response;}
async function json(path){const result=await(await request(path)).json();if(!result.success)throw Error('CF_READ_REJECTED');return result.result;}
const zones=await json('/zones?name=lingxifield.com');
const zone=zones.find(z=>z.name==='lingxifield.com'&&z.status==='active');if(!zone)throw Error('COM_ZONE_NOT_FOUND');
const routes=(await json('/zones/'+zone.id+'/workers/routes')).filter(r=>r.pattern==='lingxifield.com/*'||r.pattern==='www.lingxifield.com/*');
console.log('COM_ACTIVE_ROUTES',JSON.stringify(routes.map(r=>({pattern:r.pattern,script:r.script}))));
try {
 const verifiedTunnel='44661624-fe87-4595-8fa9-6f3e03b29d44';
 try {
  const config=await json('/accounts/'+account+'/cfd_tunnel/'+verifiedTunnel+'/configurations');
  console.log('COM_VERIFIED_TUNNEL_CONFIG',JSON.stringify({routes:(config.config?.ingress||[]).map(r=>({hostname:r.hostname,service:r.service}))}));
 } catch(error){console.log('COM_VERIFIED_TUNNEL_READ_UNAVAILABLE',error.message);}
 const tunnels=await json('/accounts/'+account+'/cfd_tunnel?is_deleted=false');
 for(const tunnel of tunnels.filter(t=>(/lingxi|com/i.test(t.name||'')||t.id==='44661624-fe87-4595-8fa9-6f3e03b29d44'))){
  const config=await json('/accounts/'+account+'/cfd_tunnel/'+tunnel.id+'/configurations');
  console.log('COM_TUNNEL_INGRESS',JSON.stringify({name:tunnel.name,status:tunnel.status,routes:(config.config?.ingress||[]).map(r=>({hostname:r.hostname,service:r.service}))}));
 }
} catch(error){console.log('COM_TUNNEL_READ_UNAVAILABLE',error.message);}
const workers=new Set(routes.map(r=>r.script).filter(Boolean));
for(const name of workers){
 const path='/accounts/'+account+'/workers/scripts/'+encodeURIComponent(name);
 const settings=await json(path+'/settings');
 for(const binding of settings.bindings||[]){
  if(binding.type==='service'&&/^lingxifield-com-/.test(binding.service||'')&&workers.size<8)workers.add(binding.service);
 }
 console.log('COM_BINDING_NAMES',JSON.stringify({worker:name,bindings:(settings.bindings||[]).map(b=>({name:b.name,type:b.type,...(b.type==='service'?{service:b.service}:{} )})),hasAssets:!!settings.assets,compatibilityDate:settings.compatibility_date}));
 const response=await request(path+'/content/v2'),source=await response.text();
 const hosts=[...new Set([...source.matchAll(/https:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)].map(m=>m[1]))].filter(h=>/^(?:[a-z0-9-]+\.)*lingxifield\.(?:com|cn)$/.test(h)||h.endsWith('.trycloudflare.com')||h.endsWith('.workers.dev'));
 console.log('COM_SOURCE_SIGNALS',JSON.stringify({worker:name,characters:source.length,staticDelivery:source.includes('workers-static-assets'),originHostnames:hosts,hasAssetsFetch:source.includes('ASSETS.fetch'),hasLegacyGateway:source.includes('LEGACY_GATEWAY'),hasProxy:source.includes('proxy'),contentType:response.headers.get('content-type')}));
 const deployments=await json(path+'/deployments');
 console.log('COM_DEPLOYMENT_IDS',JSON.stringify({worker:name,deployments:(deployments.deployments||[]).slice(0,2).map(d=>({id:d.id,versions:d.versions}))}));
}
console.log('COM_ACTIVE_DELIVERY_AUDIT_COMPLETE_NO_CHANGES');
