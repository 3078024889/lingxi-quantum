'use client';
import {useState} from 'react';
import type {SeoLocale} from '@/lib/seo/global-seo';

export function SubscribeTools({locale}:{locale:SeoLocale}) {
 const zh=locale==='zh', [theme,setTheme]=useState('light'), [width,setWidth]=useState('100%'), [status,setStatus]=useState('');
 const path='/api/public/siai-embed?'+new URLSearchParams({lang:zh?'zh':'en',theme});
 const url=(typeof window==='undefined'?'https://lingxifield.com':location.origin)+path;
 const html='<iframe title="LINGXIFIELD SIAI" src="'+url+'" width="'+width+'" height="360" loading="lazy" sandbox="allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" style="max-width:100%;border:0"></iframe>';
 return <>
  <div className="siai-v3-panel flex flex-wrap items-center gap-3"><LinkLike href="/siai/updates">{zh?'在站内查看资料更新':'Browse reviewed updates'}</LinkLike><LinkLike href="/siai/updates.xml">{zh?'免费 RSS 订阅':'Free RSS feed'}</LinkLike></div>
  <div className="grid gap-4 md:grid-cols-2">
   <section className="siai-v3-panel space-y-3"><h2 className="text-lg font-bold">{zh?'复制嵌入代码':'Embed setup'}</h2>
    <label className="siai-v3-field">{zh?'主题':'Theme'}<select value={theme} onChange={e=>setTheme(e.target.value)}><option value="light">{zh?'浅色':'Light'}</option><option value="dark">{zh?'深色':'Dark'}</option></select></label>
    <label className="siai-v3-field">{zh?'宽度':'Width'}<select value={width} onChange={e=>setWidth(e.target.value)}><option>100%</option><option>480</option><option>640</option></select></label>
    <textarea suppressHydrationWarning className="w-full rounded border p-2" readOnly aria-label={zh?'嵌入代码':'Embed code'} value={html} rows={4}/>
    <button type="button" className="siai-v3-button siai-v3-primary" onClick={async()=>{try{await navigator.clipboard.writeText(html);setStatus(zh?'已复制':'Copied');}catch{setStatus(zh?'请选中代码手动复制':'Select the code to copy it.');}}}>{zh?'复制嵌入代码':'Copy embed code'}</button><p role="status">{status}</p>
   </section>
   <section className="siai-v3-panel"><h2 className="text-lg font-bold">{zh?'组件预览':'Preview'}</h2><iframe src={path} title="LINGXIFIELD SIAI" sandbox="allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" height={360} width={width} style={{maxWidth:'100%'}}/></section>
  </div>
 </>;
}
function LinkLike({href,children}:{href:string;children:string}){
 return <a className="siai-v3-button" href={href}>{children}</a>;
}
