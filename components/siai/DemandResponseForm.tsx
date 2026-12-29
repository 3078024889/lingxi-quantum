'use client';
import {useState,type FormEvent} from 'react';
import Link from 'next/link';
import type {SeoLocale} from '@/lib/seo/global-seo';

export function DemandResponseForm({id,products,locale}:{id:string;products:{id:string;name:string}[];locale:SeoLocale}){
 const zh=locale==='zh';
 const [busy,setBusy]=useState(false),[sent,setSent]=useState(false),[login,setLogin]=useState(false),[status,setStatus]=useState('');
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const {product,response,source}=Object.fromEntries(new FormData(event.currentTarget));
  setBusy(true);setLogin(false);setStatus('');
  try{
   const res=await fetch('/api/siai/demand',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'propose',id,product,response,source})});
   if(res.status===401){setLogin(true);return;}
   if(res.status===403){setStatus(zh?'请使用已确认的厂商邮箱，或先完成产品认领，并附厂商官方来源。':'Use a confirmed work email or an approved product claim, and include an official source.');return;}
   if(res.status===409){setStatus(zh?'需求已结束，或你已经提交过该产品的方案。':'This request is closed or you already proposed this product.');return;}
   if(!res.ok)throw new Error('submit');
   setSent(true);setStatus(zh?'方案已提交，审核后公开。':'Proposal received and awaiting review.');
  }catch{setStatus(zh?'暂时无法提交。':'Submission unavailable.');}finally{setBusy(false);}
 }
 return <details className="siai-v3-panel">
  <summary>{zh?'厂商提交解决方案':'Submit a vendor solution'}</summary>
  <form className="mt-3 grid gap-3" onSubmit={submit}>
   <label className="siai-v3-field">{zh?'关联产品':'Product'}<select name="product" required defaultValue=""><option value="">{zh?'选择产品':'Choose a product'}</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
   <label className="siai-v3-field">{zh?'方案与适用条件':'Proposed solution and limits'}<textarea name="response" required minLength={24} maxLength={1000} rows={3}/></label>
   <label className="siai-v3-field">{zh?'官方证据链接':'Official evidence URL'}<input type="url" name="source" required maxLength={400}/></label>
   <button className="siai-v3-button siai-v3-primary justify-self-start" disabled={busy||sent}>{zh?'提交方案审核':'Send for review'}</button>
   <div role="status">{status}{login&&<Link className="underline" href="/account?next=%2Fsiai%2Fdemand">{zh?'登录后提交方案':'Sign in to submit'}</Link>}</div>
  </form>
 </details>;
}
