'use client';
import {useEffect,useState,type FormEvent} from 'react';
import Link from 'next/link';

type Claim={id:string;product:string;evidence:string;note:string;state:'pending'|'approved'|'rejected';decision?:string;domain_verified:boolean};
type Product={id:string;name:string};
export function ClaimReceipts({products=[],review=false,english=false}:{products?:Product[];review?:boolean;english?:boolean}){
 const [claims,setClaims]=useState<Claim[]>([]),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[signIn,setSignIn]=useState(false);
 const [ready,setReady]=useState(false);
 useEffect(()=>setReady(true),[]);
 const tr=(zh:string,en:string)=>english?en:zh;
 const labels={pending:tr('待审核','Pending review'),approved:tr('认领已通过','Claim approved'),rejected:tr('未通过，可补充证据后重新申请','Not approved. Add evidence and apply again.')};
 async function request(method:'GET'|'POST'|'PATCH',body?:Record<string,string>){
  setMessage('');setSignIn(false);setBusy(true);
  try{
   const res=await fetch('/api/siai/vendor-claim'+(review?'?review=1':''),{
    method,cache:'no-store',...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
   });
   if(res.status===401){setSignIn(true);return false;}
   if(!res.ok){setMessage(res.status===409?tr('该产品已有待处理或已批准的认领。','A claim already exists for this product.'):res.status===400?tr('请核对产品、官方证据链接及说明长度。','Check the product, official link and proof details.'):res.status===403?tr('请确认账户邮箱或审核权限。','Confirm your email or check reviewer access.'):tr('暂时无法读取或保存申请。','Application details are temporarily unavailable.'));return false;}
   const data=await res.json();
   if(method==='GET'){setClaims(data.items);if(!data.items.length)setMessage(tr('暂无认领申请。','No claims found.'));}
   else if(method==='POST'){setClaims(prev=>[data,...prev.filter(item=>item.id!==data.id)]);setMessage(tr('申请已提交。','Claim submitted.'));}
   else{setClaims(prev=>prev.filter(item=>item.id!==body?.id));setMessage('已保存审核决定。');}
   return true;
  }catch{setMessage(tr('请求未完成，请稍后重试。','The request could not finish. Try again later.'));return false;}finally{setBusy(false);}
 }
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const form=event.currentTarget;
  const {product,evidence,note}=Object.fromEntries(new FormData(form));
  if(await request('POST',{product:String(product),evidence:String(evidence),note:String(note)}))form.reset();
 }
 return <section id="claim-receipts" className="siai-v3-panel space-y-4">
  {!review&&<><h2 className="text-xl font-bold">{tr('认领现有产品','Claim an existing product')}</h2>
   <p>{tr('使用已确认邮箱的灵犀场账户提交。审核员会核对官方域名与证据，认领不影响自然排序。','Submit from an account with a confirmed email. Reviewers check official domains and evidence. Claims do not affect rankings.')}</p>
   <form className="grid gap-3 md:grid-cols-2" onSubmit={submit}>
    <label className="siai-v3-field">{tr('已收录产品','Listed product')}<select name="product" required defaultValue=""><option value="">{tr('请选择产品','Choose a product')}</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    <label className="siai-v3-field">{tr('官方证据链接','Official evidence URL')}<input name="evidence" required type="url" maxLength={400}/></label>
    <label className="siai-v3-field md:col-span-2">{tr('关系证明或补充说明','Evidence of your relationship with this vendor')}<textarea name="note" required minLength={12} maxLength={600} rows={2}/></label>
    <button className="siai-v3-button siai-v3-primary" disabled={!ready||busy}>{tr('提交认领申请','Submit claim')}</button>
    <button type="button" className="siai-v3-button" disabled={!ready||busy} onClick={()=>request('GET')}>{tr('查询我的认领状态','Check my claims')}</button>
   </form>
  </>}
  {review&&<button type="button" className="siai-v3-button" disabled={!ready||busy} onClick={()=>request('GET')}>读取待审核认领</button>}
  <p role="status">{message}{signIn&&<Link className="underline" href={"/account?"+new URLSearchParams({next:"/siai/claim"+(english?"?lang=en":"")+"#claim-receipts"})}>{tr('登录后继续','Sign in to continue')} →</Link>}</p>
  {claims.map(claim=><article className="siai-v3-panel space-y-2" key={claim.id}>
   <h3 className="font-semibold">{products.find(p=>p.id===claim.product)?.name||claim.product} · {labels[claim.state]}</h3>
   <p>{claim.domain_verified?tr('账户邮箱与官方域名匹配','Account email matches the official domain'):tr('关系需人工核验','Vendor relationship requires manual review')}</p>
   {claim.decision&&<p>{claim.decision}</p>}
   <small className="block">{claim.id}</small>
   {review&&<><p>{claim.note}</p><a href={claim.evidence} rel="noreferrer" target="_blank" className="underline">查看官方来源 ↗</a>
    <form className="grid gap-2" onSubmit={(ev)=>{
     ev.preventDefault();
     const state=(ev.nativeEvent as SubmitEvent).submitter?.getAttribute('value');
     const decision=String(new FormData(ev.currentTarget).get('decision')??'');
     if(state)void request('PATCH',{id:claim.id,state,decision});
    }}>
     <label className="siai-v3-field">需给申请者看的审核理由<input name="decision" required minLength={6} maxLength={400}/></label>
     <div className="flex gap-2"><button value="approved" className="siai-v3-button siai-v3-primary" disabled={busy}>审核通过</button><button value="rejected" className="siai-v3-button" disabled={busy}>拒绝申请</button></div>
    </form>
   </>}
  </article>)}
 </section>;
}
