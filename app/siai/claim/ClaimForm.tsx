'use client';
import {useState,type FormEvent} from 'react';
import {useSearchParams} from 'next/navigation';
import Link from 'next/link';
import {useLingxiLang} from '@/lib/lingxi-i18n';
import {vendorCopy} from '@/lingxifield-ai-market/lib/market-vendor-i18n';

const LOCALES=['zh','en','ja','ko','fr','de','es','pt','ar'];
type Kind='update'|'list';
const field='w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600';
export default function ClaimForm({products}:{products:{id:string;name:string}[]}){
 const search=useSearchParams(),{lang}=useLingxiLang();
 const preferred=search.get('lang')||lang;
 const locale=(LOCALES.includes(preferred)?preferred:lang) as Parameters<typeof vendorCopy>[0];
 const t=vendorCopy(locale);
 const text=(zh:string,en:string)=>locale==='zh'?zh:en;
 const [kind,setKind]=useState<Kind>(search.get('product')?'update':'list');
 const [existing,setExisting]=useState(search.get('product')||'');
 const [productName,setProductName]=useState(search.get('name')||'');
 const [officialSite,setOfficialSite]=useState('');
 const [submitterName,setSubmitterName]=useState('');
 const [workEmail,setWorkEmail]=useState('');
 const [evidenceUrl,setEvidenceUrl]=useState('');
 const [description,setDescription]=useState('');
 const [busy,setBusy]=useState(false),[success,setSuccess]=useState(false),[message,setMessage]=useState('');
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy||success)return;setBusy(true);setMessage('');
  try{
   const response=await fetch('/api/vendor/submit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestType:kind,projectId:kind==='update'?existing:'',productName,officialSite,submitterName,workEmail,evidenceUrl,description})});
   if(response.status!==202)throw new Error(t.failure);
   setSuccess(true);setMessage(t.success);
  }catch{setMessage(t.failure)}finally{setBusy(false)}
 }
 return <div lang={locale} dir={locale==='ar'?'rtl':'ltr'} className="siai-directory-stage space-y-4">
  <Link href="/siai" className="text-sm font-semibold text-blue-700 underline underline-offset-4">{t.back}</Link>
  <header><h1>{text('厂商认领 · 提交 SI/AI 平台',t.title)}</h1><p>{t.intro}</p></header>
  <ol className="siai-directory-cards" aria-label={text('审核流程','Review process')}>
   {[[text('提交厂商资料','Submit vendor information'),text('公司、官方域名、联系人及证明。','Company information, official domain, contacts and evidence.')],
     [text('产品字段核验','Verify product information'),text('审核价格、免费额度、地区、授权及官方来源。','Review pricing, free quotas, regions, licensing and official sources.')],
     [text('审核上线','Review and publish'),text('审核通过后进入站内产品目录。','Approved applications enter the directory.')]].map(([heading,detail],index)=><li className="siai-v3-panel" key={heading}><h3>{index+1}. {heading}</h3><p>{detail}</p></li>)}
  </ol>
  <div className="siai-v3-panel">
   <h2>{text('申请资料','Application details')}</h2>
   <form onSubmit={submit} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
    <label className="flex flex-col gap-2 text-sm font-semibold">{t.request}<select value={kind} onChange={e=>setKind(e.target.value as Kind)} className={field}><option value="update">{t.update}</option><option value="list">{t.list}</option></select></label>
    <label className="flex flex-col gap-2 text-sm font-semibold">{t.product} *<input name="productName" required maxLength={160} className={field} value={productName} onChange={e=>setProductName(e.target.value)}/></label>
    {kind==='update'&&<label className="flex flex-col gap-2 text-sm font-semibold">{text('已有厂商产品','Existing product')}<select className={field} value={existing} onChange={event=>{const id=event.target.value;setExisting(id);const name=products.find(product=>product.id===id)?.name;if(name)setProductName(name);}}><option value="">{text('选择现有产品','Select an existing product')}</option>{products.map(product=><option value={product.id} key={product.id}>{product.name}</option>)}</select></label>}
    <label className="flex flex-col gap-2 text-sm font-semibold">{t.website} *<input name="officialSite" type="url" required maxLength={1000} placeholder="https://" className={field} value={officialSite} onChange={e=>setOfficialSite(e.target.value)}/></label>
    <label className="flex flex-col gap-2 text-sm font-semibold">{t.name} *<input name="submitterName" required maxLength={120} className={field} value={submitterName} onChange={e=>setSubmitterName(e.target.value)}/></label>
    <label className="flex flex-col gap-2 text-sm font-semibold">{t.email} *<input name="workEmail" type="email" required maxLength={254} className={field} value={workEmail} onChange={e=>setWorkEmail(e.target.value)}/></label>
    <label className="flex flex-col gap-2 text-sm font-semibold">{t.evidence} *<input name="evidenceUrl" type="url" required maxLength={1000} placeholder="https://" className={field} value={evidenceUrl} onChange={e=>setEvidenceUrl(e.target.value)}/></label>
    <label className="flex flex-col gap-2 text-sm font-semibold sm:col-span-2">{t.description}<textarea rows={4} maxLength={1200} placeholder={t.descriptionHint} className={field} value={description} onChange={e=>setDescription(e.target.value)}/></label>
    <label className="text-sm leading-6 sm:col-span-2"><input type="checkbox" required/> {t.privacy}</label>
    <div className="flex flex-wrap items-center gap-4 sm:col-span-2"><button type="submit" disabled={busy||success} className="rounded-lg bg-blue-700 px-6 py-3 font-semibold text-white disabled:opacity-50">{busy?t.submitting:success?t.submitted:t.submit}</button><Link href="/account" className="text-sm text-blue-700 underline underline-offset-4">{t.accountAction}</Link></div>
    {message&&<p role="status" className="text-sm leading-7 sm:col-span-2">{message}{!success&&<> <a href="mailto:business@lingxifield.com" className="underline">business@lingxifield.com</a></>}</p>}
   </form>
  </div>
  <section><h2>{text('厂商权益','Vendor participation')}</h2><div className="siai-directory-cards">
   <article className="siai-v3-panel"><h3>{text('基础资料与自然榜单','Basic listing and organic rankings')}</h3><p>{text('基础资料可免费提交、认领与纠错。','Submit, claim or correct a basic listing for free.')}</p></article>
   <article className="siai-v3-panel"><h3>{text('品牌展示与合作','Brand partnerships')}</h3><p>{text('商业合作申请独立审核，公开展示须注明。','Partnership applications are reviewed separately and labelled when displayed.')}</p><a href="mailto:business@lingxifield.com">{text('咨询商业合作','Partnership enquiries')} →</a></article>
   <article className="siai-v3-panel"><h3>{text('合规需求统计','Privacy and demand metrics')}</h3><p>{text('热度只发布达到阈值的匿名汇总。','Published interest metrics are aggregated and subject to minimum thresholds.')}</p><Link href="/siai/methodology">{text('查看数据规则','See the data methodology')} →</Link></article>
  </div></section>
 </div>;
}
