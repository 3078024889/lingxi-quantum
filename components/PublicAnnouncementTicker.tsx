"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {usePreferredCurrency} from "@/components/CurrencyPreferenceProvider";
import {ALL_TOOLS_PASS_CATALOG} from "@/lib/tools/commerce/all-tools-pass";
import {LATEST_MINI_ANNOUNCEMENT,publicNoticeItems,toolPassAnnouncementHref} from "@/lib/release/public-announcements";
import styles from "./PublicAnnouncementTicker.module.css";

export default function PublicAnnouncementTicker(){
  const {lang}=useLingxiLang();
  const {currency,ready}=usePreferredCurrency();
  const zh=lang==="zh";
  const offer=ALL_TOOLS_PASS_CATALOG.find(plan=>plan.sku==="tool_pass_30d")!;
  const daily=new Intl.NumberFormat(zh?"zh-CN":"en-US",{style:"currency",currency}).format(offer.price/offer.days);
  const rechargeHref="/ai-wallet?currency="+currency+"#wallet-topup";
  const rechargeTitle=ready
    ? zh?"ToolPass "+offer.days+" 天日均 "+daily+" · 立即充值":"ToolPass "+offer.days+" days · "+daily+"/day · Top up"
    : zh?"ToolPass "+offer.days+" 天":"ToolPass "+offer.days+" days";
  const balanceTitle=zh?"余额 · 充值":"Balance / Top up";
  const latest={id:LATEST_MINI_ANNOUNCEMENT.id,title:zh?LATEST_MINI_ANNOUNCEMENT.titleZh:LATEST_MINI_ANNOUNCEMENT.titleEn,href:LATEST_MINI_ANNOUNCEMENT.href};
  const currentSince=Date.parse(LATEST_MINI_ANNOUNCEMENT.publishedAt);
  const [remote,setRemote]=useState<Array<{id:string;titleZh:string;titleEn:string;platform?:string;version?:string}>|null>(null);
  useEffect(()=>{
    let alive=true;
    fetch("/api/site-announcements",{cache:"no-store"})
      .then(async response=>response.ok?response.json():null)
      .then(value=>{
        if(!alive||!Array.isArray(value?.items))return;
        const clean=value.items.filter((item:unknown)=>Boolean(item&&typeof item==="object"&&typeof (item as {titleZh?:unknown}).titleZh==="string"));
        setRemote(clean.filter((item:{id?:string;titleZh:string;titleEn?:string;platform?:string;publishedAt?:string})=>
         typeof item.id==="string"&&Date.parse(item.publishedAt??"")>=currentSince&&item.platform!=="miniapp"&&!/小程序|mini[ -]?program/i.test(item.titleZh+" "+(item.titleEn??""))
        ).slice(0,3));
      }).catch(()=>{});
    return()=>{alive=false};
  },[currentSince]);
  const notices=remote?.length?remote.map(item=>({id:item.id,title:zh?item.titleZh:item.titleEn||item.titleZh,href:toolPassAnnouncementHref(item.version,lang,"ticker")??"/announcements#"+encodeURIComponent(item.id)})):
   publicNoticeItems(lang).filter(item=>Date.parse(item.createdAt)>=currentSince&&!item.version.startsWith("mini")).slice(0,3).map(item=>({...item,href:"/announcements"}));
  const items=[latest,{id:"toolpass-recharge",title:rechargeTitle,href:ready?rechargeHref:null},...notices];
  return <div className={styles.ticker} role="region" data-nosnippet="" aria-label={lang==="zh"?"灵犀场最新公告":"LINGXIFIELD latest notices"}>
    <span className={styles.label}>{lang==="zh"?"公告":"NEWS"}</span>
    <div className={styles.viewport}>
      <div className={styles.track}>
        {items.map(item=>item.href
          ? <Link className={styles.item} key={item.id} href={item.href}>{item.title}</Link>
          : <span className={styles.item} key={item.id}>{item.title}</span>)}
        <div className={styles.repeat} aria-hidden="true">
          {items.map(item=><span className={styles.item} key={item.id}>{item.title}</span>)}
        </div>
      </div>
    </div>
    {ready
      ? <Link href={rechargeHref} className={styles.recharge}>{balanceTitle}</Link>
      : <span className={styles.recharge}>{balanceTitle}</span>}
    <Link href="/announcements" className={styles.more}>{lang==="zh"?"全部公告":"All updates"} →</Link>
  </div>;
}
