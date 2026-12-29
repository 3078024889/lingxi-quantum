'use client';
import {useEffect,useState,type FormEvent} from 'react';

type Demand={id:string;summary:string;state:'pending'|'published';task:string;region:string};
type Proposal={id:string;demand_id:string;product:string;response:string;source:string};
export function DemandReview(){
 const [items,setItems]=useState<Demand[]>([]),[proposals,setProposals]=useState<Proposal[]>([]);
 const [message,setMessage]=useState('正在读取审核队列…'),[busy,setBusy]=useState(false);
 async function load(){
  try{
   const res=await fetch('/api/siai/demand?review=1',{cache:'no-store'});
   if(!res.ok)throw new Error('queue');
   const data=await res.json();
   setItems(data.items);setProposals(data.proposals);
   setMessage(data.items.length?'':'暂无待审核记录。');
  }catch{setMessage('无法读取审核队列。');}
 }
 useEffect(()=>{void load();},[]);
 async function save(payload:Record<string,string>){
  setBusy(true);setMessage('正在保存…');
  try{
   const res=await fetch('/api/siai/demand',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
   if(!res.ok)throw new Error('update');
   await load();
  }catch{setMessage('保存失败。记录可能已被其他审核员处理，请刷新后重试。');}
  finally{setBusy(false);}
 }
 function publish(event:FormEvent<HTMLFormElement>,id:string){
  event.preventDefault();
  const summary=String(new FormData(event.currentTarget).get('summary')??'');
  void save({id,state:'published',summary});
 }
 return <section className="space-y-4">
  <p role="status">{message}</p>
  {items.map(item=><article key={item.id} className="siai-v3-panel space-y-3">
   <h2 className="font-bold">{item.task} · {item.region}</h2><p className="whitespace-pre-wrap">{item.summary}</p>
   {item.state==='pending'?<form className="grid gap-2" onSubmit={event=>publish(event,item.id)}>
    <label className="siai-v3-field">经脱敏的公开摘要<textarea name="summary" placeholder="只填写允许公开的需求内容" minLength={12} maxLength={500} required/></label>
    <div className="flex gap-2"><button className="siai-v3-button siai-v3-primary" disabled={busy}>发布摘要</button>
     <button type="button" className="siai-v3-button" disabled={busy} onClick={()=>save({id:item.id,state:'rejected'})}>不予公开</button></div>
   </form>:<>
    <h3 className="font-semibold">待核对的厂商方案</h3>
    {!proposals.some(p=>p.demand_id===item.id)&&<p>暂无方案。</p>}
    {proposals.filter(p=>p.demand_id===item.id).map(proposal=><section key={proposal.id} className="siai-v3-panel space-y-2">
     <strong>{proposal.product}</strong><p>{proposal.response}</p>
     <a className="underline" href={proposal.source} rel="noreferrer" target="_blank">核对官方证据 ↗</a>
     <button type="button" className="siai-v3-button siai-v3-primary ms-3" disabled={busy}
      onClick={()=>save({id:item.id,action:'approve-response',responseId:proposal.id})}>通过并公开</button>
    </section>)}
   </>}
  </article>)}
 </section>;
}
