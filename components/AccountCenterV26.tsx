"use client";
import Link from "next/link";
import LxText from "@/components/LxText";
import LingxiMiniIcon, {type LingxiIconName} from "@/components/LingxiMiniIcon";
import {usePreferredCurrency, type PreferredCurrency} from "@/components/CurrencyPreferenceProvider";
import {LANG_NAMES, useLingxiLang, type LingxiLang} from "@/lib/lingxi-i18n";
import AccountProfileCard from "@/components/AccountProfileCard";
import ChangePasswordForm from "@/app/account/ChangePasswordForm";
import SwitchAccountButton from "@/app/account/SwitchAccountButton";
import SignOutButton from "@/app/account/SignOutButton";
import DeleteAccountButton from "@/app/account/DeleteAccountButton";
import styles from "./AccountCenter.module.css";

type TextPair = [zh: string, en: string];
type Action = [href: string, label: TextPair];
type Entry = { icon: LingxiIconName; title: TextPair; description: TextPair; actions: Action[]; primary?: boolean };
const benefits: Entry[] = [
 {icon:"wallet",title:["余额 · CNY / USD","Wallet · CNY / USD"],description:["人民币与美元余额、充值及账本","CNY and USD balances, top-ups and ledger"],actions:[["/ai-wallet",["余额与充值","Balance & top-up"]]],primary:true},
 {icon:"tools",title:["ToolPass 工具包","ToolPass"],description:["查看全场工具权益与会员到期时间","Tool access and membership expiry"],actions:[["/tools/pass",["查看方案","View plans"]]]},
 {icon:"orders",title:["订单与使用记录","Orders & usage"],description:["交易订单、任务及使用记录","Transactions, tasks and usage history"],actions:[["/account/orders",["订单记录","Order history"]]]},
 {icon:"products",title:["产品中心 · 我的软件","Products & my software"],description:["软件作品、授权与交付","Software, licensing and delivery"],actions:[["/products",["产品中心","Product center"]],["/account/software",["我的软件","My software"]]]},
];
const services: Entry[] = [
 {icon:"refund",title:["余额提现","Withdrawals"],description:["查看退款与提现进度","Refund and withdrawal status"],actions:[["/account/withdrawals",["余额提现","Withdrawals"]]]},
 {icon:"sasi",title:["SASI 智能软件","SASI Software"],description:["发现、管理与发布原创软件","Discover, manage and publish software"],actions:[["/sasi",["SASI 智能软件","SASI Software"]]]},
 {icon:"account",title:["我的问题","Support requests"],description:["问题、截图和处理进度","Requests, screenshots and progress"],actions:[["/account/support",["我的问题","Support requests"]]]},
 {icon:"orders",title:["消息与公告","Notifications"],description:["平台消息与版本更新","Announcements and release notes"],actions:[["/account/notifications",["消息与公告","Notifications"]]]},
];
const destinations: Entry[] = [
 {icon:"tools",title:["实用工具","Online tools"],description:["返回工具目录处理文件","Work on a file in the tool directory"],actions:[["/tools",["全部工具","All tools"]]]},
 {icon:"compare",title:["全球 SIAI 百强排行榜","Global SIAI Top 100"],description:["查询 AI 产品、价格与使用条件","AI products, pricing and access"],actions:[["/siai",["查看榜单","Browse rankings"]]]},
 {icon:"sasi",title:["SASI 智能软件市场","SASI marketplace"],description:["浏览软件商品、授权与交付资料","Browse software, licenses and delivery"],actions:[["/sasi",["浏览商品","Browse software"]]]},
];

function Copy({value}:{value:TextPair}) {
 return <LxText zh={value[0]} en={value[1]}/>;
}

function EntryHeading({entry}:{entry:Entry}) {
 return <div className={styles.entryHeading}>
  <LingxiMiniIcon name={entry.icon} size="title"/>
  <div><h3><Copy value={entry.title}/></h3><p><Copy value={entry.description}/></p></div>
 </div>;
}

export default function AccountCenterV26({email, initialName, paidOrderCount}:{email:string; initialName:string; paidOrderCount:number|null}) {
 const {lang, setLang, t} = useLingxiLang();
 const {currency, ready, setCurrency} = usePreferredCurrency();
 return <div className={styles.center} dir={lang === "ar" ? "rtl" : "ltr"}>
  <header className={styles.heading}>
   <h1><LxText zh="账户中心" en="Account Center" ja="アカウントセンター" ko="계정 센터" fr="Espace compte" de="Kontocenter" es="Centro de cuenta" pt="Centro da conta" ar="مركز الحساب"/></h1>
   <p><Copy value={["管理账户信息、会员权益、余额、订单与软件授权","Manage your profile, membership, wallets, orders and software licenses"]}/></p>
  </header>
  <div className={styles.profile}><AccountProfileCard email={email} initialName={initialName}/></div>
  <section aria-labelledby="account-benefits">
   <h2 id="account-benefits"><Copy value={["账户与权益","Account & benefits"]}/></h2>
   <div className={styles.four}>{benefits.map(entry=><article key={entry.title[1]} className={styles.card}>
    <EntryHeading entry={entry}/>
    {entry.icon==="orders" && paidOrderCount!==null && <p className={styles.count}><Copy value={["已支付订单","Paid orders"]}/> · {paidOrderCount}</p>}
    <div className={styles.actions}>{entry.actions.map(([href,label])=><Link key={href} className={entry.primary?styles.primary:styles.button} href={href}><Copy value={label}/></Link>)}</div>
   </article>)}</div>
  </section>
  <section aria-labelledby="account-services">
   <h2 id="account-services"><Copy value={["常用服务","Common services"]}/></h2>
   <div className={styles.four}>{services.map(entry=><Link key={entry.title[1]} className={styles.shortCard} href={entry.actions[0][0]}>
    <EntryHeading entry={entry}/><span aria-hidden="true">›</span>
   </Link>)}</div>
  </section>
  <section aria-labelledby="account-management">
   <h2 id="account-management"><Copy value={["账户管理","Account management"]}/></h2>
   <div className={styles.three}>
    <article className={styles.card}>
     <EntryHeading entry={{icon:"settings",title:["账户资料与设置","Profile & settings"],description:["账户安全、语言与偏好","Security, language and preferences"],actions:[]}}/>
     <div className={styles.actions}><Link className={styles.button} href="/account/settings"><Copy value={["账户设置","Account settings"]}/></Link></div>
    </article>
    <article className={styles.card}>
     <h3><Copy value={["语言与币种","Language & currency"]}/></h3>
     <p><Copy value={["选择界面语言与支付币种","Choose an interface language and payment currency"]}/></p>
     <div className={styles.preferences}>
      <label><Copy value={["语言","Language"]}/><select value={lang} onChange={event=>setLang(event.target.value as LingxiLang)}>{Object.entries(LANG_NAMES).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <label><Copy value={["支付币种","Payment currency"]}/><select value={ready?currency:""} disabled={!ready} onChange={event=>setCurrency(event.target.value as PreferredCurrency)}><option value="" hidden>…</option><option value="CNY">CNY · ¥</option><option value="USD">USD · $</option></select></label>
     </div>
    </article>
    <article className={styles.card}>
     <EntryHeading entry={{icon:"account",title:["帮助与支持","Help & support"],description:["退款说明、协议与反馈","Refund policy, terms and feedback"],actions:[]}}/>
     <div className={styles.legal}><Link href="/refunds">{t("refunds")}</Link><Link href="/terms">{t("terms")}</Link><Link href="/privacy">{t("privacy")}</Link></div>
     <Link className={styles.button} href="/account/support"><Copy value={["告诉我们","Contact support"]}/></Link>
    </article>
   </div>
  </section>
  <section aria-labelledby="account-continue">
   <h2 id="account-continue"><Copy value={["继续使用","Continue exploring"]}/></h2>
   <div className={styles.three}>{destinations.map(entry=><Link className={styles.shortCard} key={entry.actions[0][0]} href={entry.actions[0][0]}>
    <EntryHeading entry={entry}/><b className={styles.destination}><Copy value={entry.actions[0][1]}/> →</b>
   </Link>)}</div>
  </section>
  <section aria-label={lang==="zh"?"账户操作":"Account actions"} className={styles.security}><ChangePasswordForm/><SwitchAccountButton/><SignOutButton/><DeleteAccountButton/></section>
 </div>;
}
