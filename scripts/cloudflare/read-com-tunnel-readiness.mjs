// Read selected routing fields only. Never log tokens, credentials or origin headers.
const account=process.env.CLOUDFLARE_ACCOUNT_ID,token=process.env.CLOUDFLARE_API_TOKEN;
if(!account||!token)throw Error('CF_ACCESS_MISSING');
const root='https://api.cloudflare.com/client/v4';
async function get(path){
 const response=await fetch(root+path,{headers:{authorization:`Bearer ${token}`},signal:AbortSignal.timeout(30000)});
 const data=await response.json();
 if(!response.ok||data.success!==true)throw Error('CF_READ_FAILED_'+response.status);
 return data.result;
}
const zones=await get('/zones?name=lingxifield.com');
const zone=zones.filter(row=>row.name==='lingxifield.com'&&row.status==='active');
if(zone.length!==1)throw Error('COM_ZONE_NOT_UNIQUE');
for(const name of ['lingxifield.com','www.lingxifield.com','node-preview.lingxifield.com']){
 try{
 const rows=await get(`/zones/${zone[0].id}/dns_records?name=${name}`);
 console.log('COM_DNS',JSON.stringify(rows.filter(row=>['A','AAAA','CNAME'].includes(row.type)).map(row=>({id:row.id,name:row.name,type:row.type,content:row.content,proxied:row.proxied}))));
 }catch(error){console.log('COM_DNS_READ_UNAVAILABLE',name,error.message)}
}
const tunnels=await get(`/accounts/${account}/cfd_tunnel?name=lingxifield-com-node-ecs&is_deleted=false`);
const matched=tunnels.filter(row=>row.name==='lingxifield-com-node-ecs'&&!row.deleted_at);
if(matched.length!==1)throw Error('COM_TUNNEL_NOT_UNIQUE');
const tunnel=matched[0];
console.log('COM_TUNNEL',JSON.stringify({id:tunnel.id,name:tunnel.name,status:tunnel.status,remote:tunnel.remote_config}));
const configuration=await get(`/accounts/${account}/cfd_tunnel/${tunnel.id}/configurations`);
console.log('COM_TUNNEL_INGRESS',JSON.stringify((configuration.config?.ingress??[]).map(row=>({hostname:row.hostname??null,service:row.service,path:row.path??null,httpHostHeader:row.originRequest?.httpHostHeader??null}))));
try{
 const apps=await get(`/accounts/${account}/access/apps?per_page=100`);
 console.log('COM_ACCESS_DOMAINS',JSON.stringify(apps.map(row=>row.domain).filter(domain=>typeof domain==='string'&&domain.includes('lingxifield.com'))));
}catch(error){console.log('COM_ACCESS_INVENTORY_UNAVAILABLE',error.message)}
console.log('COM_TUNNEL_READ_ONLY_COMPLETED');
