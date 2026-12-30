'use client';
import {useState} from 'react';
import {TASK_FACETS,type TaskFacet} from '@/lib/siai-home-facets';
import {SIAI_FACET_WORDS} from '@/lib/siai-home-facet-labels';
import type {SeoLocale} from '@/lib/seo/global-seo';

export function SubscribeTools({locale}:{locale:SeoLocale}) {
 const zh=locale==='zh', [theme,setTheme]=useState('light'), [width,setWidth]=useState('100%'), [status,setStatus]=useState('');
 const [task,setTask]=useState<TaskFacet>('all');
 const [embedLanguage,setEmbedLanguage]=useState(zh?'zh':'en');
 const [embedMode,setEmbedMode]=useState('ranking');
 const feed='/siai/updates.xml?'+new URLSearchParams({lang:zh?'zh':'en',task});
 const path='/api/public/siai-embed?'+new URLSearchParams({lang:embedLanguage,theme,mode:embedMode});
 const url=(typeof window==='undefined'?'https://lingxifield.com':location.origin)+path;
 const html='<iframe title="LINGXIFIELD SIAI" src="'+url+'" width="'+width+'" height="360" loading="lazy" sandbox="allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" style="max-width:100%;border:0"></iframe>';
 return <>
  <section className="siai-v3-panel space-y-3">
   <h2 className="text-xl font-bold">{zh?'订阅已核验资料更新':'Subscribe to reviewed updates'}</h2>
   <div className="flex flex-wrap items-end gap-3">
    <label className="siai-v3-field">{zh?'订阅对象':'Subscription topic'}
     <select value={task} onChange={e=>setTask(TASK_FACETS.find(facet=>facet===e.target.value)??'all')}>
      {TASK_FACETS.map(facet=><option key={facet} value={facet}>{SIAI_FACET_WORDS[locale].taskLabels[facet]}</option>)}
     </select>
    </label>
    <LinkLike href={feed}>{zh?'打开 RSS 订阅':'Open RSS feed'}</LinkLike>
    <LinkLike href="/siai/updates">{zh?'在站内查看资料更新':'Browse reviewed updates'}</LinkLike>
   </div>
   <p className="siai-v3-note">{zh?'可在 RSS 阅读器里设置更新频率。':'Set your update frequency in your RSS reader.'}</p>
  </section>
  <h2 className="text-xl font-bold">{zh?'免费嵌入排行榜或产品资料':'Embed rankings or product profiles'}</h2>
  <div className="grid gap-4 md:grid-cols-2">
   <section className="siai-v3-panel space-y-3"><h2 className="text-lg font-bold">{zh?'复制嵌入代码':'Embed setup'}</h2>
    <label className="siai-v3-field">{zh?'组件类型':'Widget type'}<select value={embedMode} onChange={e=>setEmbedMode(e.target.value)}><option value="ranking">{zh?'今日热搜':'Search rankings'}</option><option value="profiles">{zh?'产品资料':'Product profiles'}</option></select></label>
    <label className="siai-v3-field">{zh?'组件语言':'Widget language'}<select value={embedLanguage} onChange={e=>setEmbedLanguage(e.target.value)}><option value="zh">简体中文</option><option value="en">English</option></select></label>
    <label className="siai-v3-field">{zh?'主题':'Theme'}<select value={theme} onChange={e=>setTheme(e.target.value)}><option value="light">{zh?'浅色':'Light'}</option><option value="dark">{zh?'深色':'Dark'}</option></select></label>
    <label className="siai-v3-field">{zh?'宽度':'Width'}<select value={width} onChange={e=>setWidth(e.target.value)}><option>100%</option><option>480</option><option>640</option></select></label>
    <textarea suppressHydrationWarning className="w-full rounded border p-2" readOnly aria-label={zh?'嵌入代码':'Embed code'} value={html} rows={4}/>
    <button type="button" className="siai-v3-button siai-v3-primary" onClick={async()=>{try{await navigator.clipboard.writeText(html);setStatus(zh?'已复制':'Copied');}catch{setStatus(zh?'请选中代码手动复制':'Select the code to copy it.');}}}>{zh?'复制嵌入代码':'Copy embed code'}</button><p role="status">{status}</p>
   </section>
   <section className="siai-v3-panel"><h2 className="text-lg font-bold">{zh?'组件预览':'Preview'}</h2><iframe src={path} title="LINGXIFIELD SIAI" sandbox="allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" height={360} width={width} style={{maxWidth:'100%'}}/></section>
  </div>
  <section className="siai-v3-panel space-y-3"><h2 className="text-xl font-bold">{zh?'公开资料与分发':'Open data and distribution'}</h2>
   <div className="flex flex-wrap gap-3"><LinkLike href="/siai">{zh?'公开产品资料':'Public product directory'}</LinkLike><LinkLike href="/llms.txt">llms.txt</LinkLike>
    <LinkLike href="/partners">{zh?'合作伙伴':'Partners'}</LinkLike></div>
  </section>
 </>;
}
function LinkLike({href,children}:{href:string;children:string}){
 return <a className="siai-v3-button" href={href}>{children}</a>;
}
