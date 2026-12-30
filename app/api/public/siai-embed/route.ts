import {getPublishedSiaiRows} from '@/app/siai/catalog-data';
import {interestSite,searchPositions,siaiInterest} from '@/lib/siai/interest';

export const dynamic = 'force-dynamic';
const esc=(text:string)=>text.replace(/[&<>"']/g,value=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[value]!));
export async function GET(req:Request){
 const url=new URL(req.url), zh=url.searchParams.get('lang')!=='en', dark=url.searchParams.get('theme')==='dark';
 const profiles=url.searchParams.get('mode')==='profiles';
 const [site,snapshot]=await Promise.all([interestSite(),siaiInterest()]);
 const base='https://'+site, path=(zh?'':'/en')+'/siai';
 const palette=dark?{background:'#111827',foreground:'#f1f5f9',link:'#9ac4ff'}:{background:'#fff',foreground:'#172b48',link:'#185ba8'};
 const all=getPublishedSiaiRows(), ranks=searchPositions(snapshot,all.map(row=>row.id),'current');
 const rows=all.slice().sort((a,b)=>profiles?(b.checkedAt??'').localeCompare(a.checkedAt??'')||a.name.localeCompare(b.name)
  :(ranks.get(a.id)?.rank??Infinity)-(ranks.get(b.id)?.rank??Infinity)||a.name.localeCompare(b.name)).slice(0,5);
 const title=profiles?(zh?'灵犀场 · 产品资料':'LINGXIFIELD · Product Profiles'):(zh?'灵犀场 · SIAI 百强':'LINGXIFIELD · SIAI Top 100');
 const doc='<!doctype html><html lang="'+(zh?'zh-CN':'en')+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><style>body{font:15px system-ui;margin:14px;background:'+palette.background+';color:'+palette.foreground+'}h1{font-size:20px}a{color:'+palette.link+'}small{display:block}li{margin-block:8px}</style></head><body><h1>'+title+'</h1><small>'+esc(snapshot.site)+' · '+(profiles?(zh?'资料核验更新':'Profile reviews'):(snapshot.asOf?esc(snapshot.asOf):zh?'搜索数据待采集':'Search data pending'))+'</small><ul>'+rows.map(row=>'<li><a target="_blank" rel="noopener noreferrer" href="'+base+path+'/product/'+encodeURIComponent(row.id)+'">'+esc(row.name)+'</a> · '+(profiles?esc(row.checkedAt??'—'):(ranks.get(row.id)?.rank??'—'))+'</li>').join('')+'</ul><a target="_blank" rel="noopener noreferrer" href="'+base+path+'">'+(zh?'查看完整资料':'Open the directory')+'</a></body></html>';
 return new Response(doc,{headers:{
  'Content-Type':'text/html; charset=utf-8','Cache-Control':'public, max-age=300','X-Robots-Tag':'noindex',
  'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; sandbox allow-popups allow-popups-to-escape-sandbox",
  'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
 }});
}
