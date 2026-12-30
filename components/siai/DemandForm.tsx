'use client';
import {useState,type FormEvent} from 'react';
import Link from 'next/link';
import {TASK_FACETS} from '@/lib/siai-home-facets';
import {SIAI_FACET_WORDS} from '@/lib/siai-home-facet-labels';
import type {SeoLocale} from '@/lib/seo/global-seo';

type Receipt={id:string;summary?:string;state:string;response?:string|null};
export function DemandForm({locale,summary=""}:{locale:SeoLocale;summary?:string}) {
 const zh=locale==='zh', [items,setItems]=useState<Receipt[]>([]), [message,setMessage]=useState(''), [busy,setBusy]=useState(false), [login,setLogin]=useState(false);
 const states:Record<string,string>={pending:zh?'待审核':'Pending review',published:zh?'待回应':'Awaiting response',
  answered:zh?'已回应':'Answered',resolved:zh?'已解决':'Resolved',rejected:zh?'未通过审核':'Not approved'};
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setBusy(true);setLogin(false);setMessage('');
  const form=event.currentTarget, {summary,task,budget,region,commercial}=Object.fromEntries(new FormData(form));
  try{
   const res=await fetch('/api/siai/demand',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({summary,task,budget,region,commercial:commercial==='yes'})});
   if(res.status===401){setLogin(true);return;}
   if(!res.ok)throw new Error('submit');
   const data=await res.json() as Receipt;
   setItems(previous=>[{...data,summary:String(summary)},...previous]);form.reset();
  }catch{setMessage(zh?'暂时无法提交，请稍后重试。':'Submission is unavailable. Try again later.');}
  finally{setBusy(false);}
 }
 async function list(){
  setMessage('');setLogin(false);
  try{
   const res=await fetch('/api/siai/demand',{cache:'no-store'});
   if(res.status===401){setLogin(true);return;}
   if(!res.ok)throw new Error('read');
   const {items}=await res.json();setItems(items);
   if(!items.length)setMessage(zh?'你尚未提交需求。':'You have not submitted a request.');
  }catch{setMessage(zh?'暂时无法查询进度。':'Status lookup is unavailable.');}
 }
 async function helpful(id:string){
  setLogin(false);setMessage('');
  try {
   const res=await fetch('/api/siai/demand',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'helpful',id})});
   if(res.status===401){setLogin(true);return;}
   if(!res.ok)throw new Error('feedback');
   setItems(previous=>previous.map(item=>item.id===id?{...item,state:'resolved'}:item));
  }catch{setMessage(zh?'反馈暂未保存，请稍后重试。':'Feedback could not be saved. Try again later.');}
 }
 return <>
  <form className="siai-v3-panel grid gap-4 sm:grid-cols-2" onSubmit={submit}>
   <label className="siai-v3-field sm:col-span-2">{zh?'希望完成的任务':'Your task'}
    <textarea name="summary" defaultValue={summary} minLength={12} maxLength={500} rows={3} required placeholder={zh?'描述任务与必要条件，请勿填写联系方式。':'Describe the task and requirements. Omit contact information.'}/></label>
   <label className="siai-v3-field">{zh?'任务类型':'Task type'}<select name="task">{TASK_FACETS.filter(v=>v!=='all').map(v=><option key={v} value={v}>{SIAI_FACET_WORDS[locale].taskLabels[v]}</option>)}</select></label>
   <label className="siai-v3-field">{zh?'预算与币种':'Budget and currency'}<input name="budget" maxLength={60} placeholder="CNY 100 / month"/></label>
   <label className="siai-v3-field">{zh?'地区':'Region'}<select name="region"><option value="CN">{zh?'中国大陆':'Mainland China'}</option><option value="US">{zh?'美国':'United States'}</option><option value="EU">{zh?'欧盟':'European Union'}</option><option value="Other">{zh?'其他':'Other'}</option></select></label>
   <label className="siai-v3-field">{zh?'需要商用条件':'Commercial use required'}<select name="commercial"><option value="no">{zh?'不限':'Optional'}</option><option value="yes">{zh?'需要核验':'Required'}</option></select></label>
   <button className="siai-v3-button siai-v3-primary" disabled={busy}>{zh?(busy?'正在提交':'提交需求'):(busy?'Submitting':'Submit request')}</button>
   <button type="button" className="siai-v3-button" onClick={list}>{zh?'查看我的提交':'My requests'}</button>
  </form>
  <div role="status">{message}{login&&<Link className="underline" href="/account">{zh?'登录灵犀场后继续':'Sign in to continue'}</Link>}</div>
  {items.map(item=><article className="siai-v3-panel space-y-2" key={item.id}><strong>{states[item.state]||item.state}</strong><p>{item.summary}</p>
   {item.response&&<p>{item.response}</p>}<small className="block">{item.id}</small>
   {item.state==='answered'&&<button type="button" className="siai-v3-button" onClick={()=>helpful(item.id)}>{zh?'有用，需求已解决':'Helpful, mark as resolved'}</button>}
  </article>)}
 </>;
}
