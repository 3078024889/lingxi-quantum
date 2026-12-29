'use client';
import {useEffect,useState} from 'react';
import type {SeoLocale} from '@/lib/seo/global-seo';

export function PlanEstimate({plans,locale}:{plans:{id:string;name:string;cents:number}[];locale:SeoLocale}){
 const [id,setId]=useState(plans[0]?.id??'');
 const [months,setMonths]=useState('12'), [accounts,setAccounts]=useState('1');
 const [ready,setReady]=useState(false);
 useEffect(()=>setReady(true),[]);
 const chosen=plans.find(plan=>plan.id===id), zh=locale==='zh';
 const units=Number(accounts), term=Number(months);
 const total=chosen&&units>=1&&units<=1000&&term>=1&&term<=120&&Number.isInteger(units)&&Number.isInteger(term)
  ?chosen.cents*units*term/100:null;
 if(!plans.length)return null;
 return <section className="siai-v3-panel grid gap-4 md:grid-cols-2">
  <fieldset disabled={!ready} className="space-y-3"><legend className="text-xl font-bold">{zh?'月订阅费用估算':'Monthly subscription estimate'}</legend>
   <label className="siai-v3-field">{zh?'套餐':'Plan'}<select aria-label={zh?'套餐':'Plan'} value={id} onChange={e=>setId(e.target.value)}>{plans.map(plan=><option key={plan.id} value={plan.id}>{plan.name} · USD {plan.cents/100}</option>)}</select></label>
   <label className="siai-v3-field">{zh?'订阅账号数':'Subscriptions'}<input value={accounts} onChange={e=>setAccounts(e.target.value)} type="number" min="1" max="1000" step="1"/></label>
   <label className="siai-v3-field">{zh?'使用月数':'Months'}<input value={months} onChange={e=>setMonths(e.target.value)} type="number" min="1" max="120" step="1"/></label>
  </fieldset>
  <div><h3 className="font-bold">{zh?'预计总支出':'Estimated total'}</h3><output className="siai-v3-price">{total===null?'—':new Intl.NumberFormat(locale,{style:'currency',currency:'USD',currencyDisplay:'code'}).format(total)}</output>
   <p className="siai-v3-muted">{zh?'按每月标价乘以账号数和月数。未计地区差异、税费或优惠。':'Monthly list price times subscriptions and months, before regional adjustments, taxes and discounts.'}</p></div>
 </section>;
}
