"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {detectMiniPaymentContext} from "@/lib/mini/payment-client";
import PaypalRegionNotice from "@/components/PaypalRegionNotice";
import LxText from "@/components/LxText";
import {SiteDiscoveryPanels} from "@/components/Footer";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {toolPassUiText} from "@/lib/tools/commerce/toolpass-premium-copy";
import {usePreferredCurrency} from "@/components/CurrencyPreferenceProvider";
import {ALL_TOOLS_PASS_CATALOG,allToolsPassOffer,type AllToolsPassSku} from "@/lib/tools/commerce/all-tools-pass";
import {trackToolEvent} from "@/lib/tools/analytics-client";
import {ToolPassCommercial,ToolPassPopular} from "./ToolPassCommercial";
import premium from "./ToolPassPremium.module.css";

type Language="zh"|"en"|"ja"|"ko"|"fr"|"de"|"es"|"pt"|"ar";
const COPY:Record<Language,{
 title:string;subtitle:string;free:string;new:string;week:string;month:string;quarter:string;year:string;
 days:string;buy:string;processing:string;success:string;login:string;insufficient:string;unavailable:string;
 balance:string;currency:string;wallet:string;scope:string;existing:string;refresh:string;confirmation:string;
 }> = {
 zh:{title:"全场实用工具通用包",subtitle:"一个通用包，使用现有及后续新增的全部实用工具。",free:"每个账户、每个 IP、每个工具，每天免费 1 次。上传并开始处理即计次，无须导出。",new:"新工具自动包含",week:"7 天",month:"30 天",quarter:"90 天",year:"365 天",days:"天",buy:"立即开通",processing:"正在确认购买…",success:"购买成功，通用包已生效",login:"请先登录",insufficient:"余额不足，请先充值",unavailable:"暂时无法购买，请重试",balance:"统一余额",currency:"计价币种",wallet:"前往充值",scope:"适用于 100+ 实用工具，不包含 SASI 原有按任务计费。正常人工使用不限次数；禁止自动化滥用。",existing:"当前有效期至",refresh:"刷新套餐状态",confirmation:"购买后将直接扣除所选币种的现有余额。购买时间可叠加延长有效期。"},
 en:{title:"All Practical Tools Pass",subtitle:"One pass for all current and future practical tools.",free:"One free use per account, IP and tool each day. Starting an uploaded file counts even without export.",new:"New tools included",week:"7 days",month:"30 days",quarter:"90 days",year:"365 days",days:"days",buy:"Choose plan",processing:"Confirming purchase…",success:"Purchased. Your pass is active.",login:"Sign in first",insufficient:"Insufficient balance. Top up first.",unavailable:"Purchase unavailable. Try again.",balance:"Unified balance",currency:"Billing currency",wallet:"Top up balance",scope:"Covers 100+ practical tools; SASI retains its task billing. Unlimited ordinary manual use, automated abuse prohibited.",existing:"Current pass valid until",refresh:"Refresh pass status",confirmation:"Your selected-currency wallet will be debited. Overlapping purchases extend your pass."},
 ja:{title:"全ツール共通パス",subtitle:"既存・今後の実用ツールが対象です。",free:"アカウント・IP・ツールごとに毎日1回無料。アップロードして処理開始時にカウントします。",new:"新ツールも対象",week:"7日",month:"30日",quarter:"90日",year:"365日",days:"日",buy:"このプランを選ぶ",processing:"購入確認中…",success:"購入が完了しました",login:"ログインしてください",insufficient:"残高が不足しています",unavailable:"購入できません。再試行してください",balance:"共通残高",currency:"通貨",wallet:"チャージ",scope:"100以上の実用ツールが対象。SASIは従来どおり個別課金。通常の手動利用に回数制限はなく、不正自動化は禁止です。",existing:"有効期限",refresh:"状態を更新",confirmation:"選択通貨の残高から引き落とします。既存期間に追加されます。"},
 ko:{title:"모든 실용 도구 이용권",subtitle:"현재 및 향후 실용 도구를 모두 이용하세요.",free:"계정, IP, 도구별 하루 1회 무료. 업로드 후 사용을 시작하면 내보내기 없이도 차감됩니다.",new:"신규 도구 포함",week:"7일",month:"30일",quarter:"90일",year:"365일",days:"일",buy:"이용권 선택",processing:"구매 확인 중…",success:"구매 완료",login:"먼저 로그인하세요",insufficient:"잔액이 부족합니다",unavailable:"구매할 수 없습니다. 다시 시도하세요",balance:"통합 잔액",currency:"통화",wallet:"충전",scope:"100개 이상의 실용 도구 포함. SASI 작업 요금은 별도입니다. 일반적인 수동 사용은 횟수 제한 없으며 자동 남용은 금지됩니다.",existing:"현재 만료일",refresh:"상태 새로고침",confirmation:"선택한 통화의 잔액이 차감되며 이용 기간은 연장됩니다."},
 fr:{title:"Pass outils pratiques",subtitle:"Un pass pour tous les outils actuels et futurs.",free:"Une utilisation gratuite par compte, IP et outil chaque jour. L'envoi et le début du traitement comptent sans export.",new:"Nouveaux outils inclus",week:"7 jours",month:"30 jours",quarter:"90 jours",year:"365 jours",days:"jours",buy:"Choisir ce pass",processing:"Confirmation…",success:"Achat confirmé",login:"Connectez-vous",insufficient:"Solde insuffisant",unavailable:"Achat indisponible. Réessayez.",balance:"Solde unique",currency:"Devise",wallet:"Recharger",scope:"Plus de 100 outils pratiques inclus. SASI conserve sa facturation par tâche. Usage manuel ordinaire illimité, abus automatisé interdit.",existing:"Valide jusqu'au",refresh:"Actualiser",confirmation:"Le solde dans la devise choisie sera débité. La durée se cumule."},
 de:{title:"Pass für alle Werkzeuge",subtitle:"Ein Pass für alle aktuellen und zukünftigen praktischen Werkzeuge.",free:"Ein kostenloser Einsatz pro Konto, IP und Werkzeug täglich. Hochladen und Starten zählt auch ohne Export.",new:"Neue Werkzeuge inklusive",week:"7 Tage",month:"30 Tage",quarter:"90 Tage",year:"365 Tage",days:"Tage",buy:"Pass auswählen",processing:"Kauf wird bestätigt…",success:"Kauf erfolgreich",login:"Bitte anmelden",insufficient:"Guthaben nicht ausreichend",unavailable:"Kauf derzeit nicht möglich",balance:"Gemeinsames Guthaben",currency:"Währung",wallet:"Guthaben aufladen",scope:"Über 100 praktische Werkzeuge, SASI-Aufgaben separat. Gewöhnliche manuelle Nutzung unbegrenzt, automatischer Missbrauch verboten.",existing:"Gültig bis",refresh:"Status aktualisieren",confirmation:"Das Guthaben der gewählten Währung wird belastet; Laufzeiten verlängern sich."},
 es:{title:"Pase para todas las herramientas",subtitle:"Un pase para las herramientas actuales y futuras.",free:"Un uso gratis por cuenta, IP y herramienta al día. Subir e iniciar el proceso cuenta aunque no exportes.",new:"Incluye nuevas herramientas",week:"7 días",month:"30 días",quarter:"90 días",year:"365 días",days:"días",buy:"Elegir plan",processing:"Confirmando compra…",success:"Compra completada",login:"Inicia sesión",insufficient:"Saldo insuficiente",unavailable:"Compra no disponible",balance:"Saldo unificado",currency:"Moneda",wallet:"Recargar",scope:"Incluye más de 100 herramientas. SASI conserva su cobro por tarea. Uso manual habitual ilimitado; abuso automatizado prohibido.",existing:"Válido hasta",refresh:"Actualizar estado",confirmation:"Se descontará el saldo de la moneda elegida y se ampliará la duración."},
 pt:{title:"Passe para todas as ferramentas",subtitle:"Um passe para ferramentas atuais e futuras.",free:"Uma utilização grátis por conta, IP e ferramenta ao dia. Enviar e iniciar conta mesmo sem exportar.",new:"Novas ferramentas incluídas",week:"7 dias",month:"30 dias",quarter:"90 dias",year:"365 dias",days:"dias",buy:"Escolher plano",processing:"Confirmando compra…",success:"Compra concluída",login:"Entre na sua conta",insufficient:"Saldo insuficiente",unavailable:"Compra indisponível",balance:"Saldo único",currency:"Moeda",wallet:"Adicionar saldo",scope:"Inclui mais de 100 ferramentas. O SASI continua por tarefa. Uso manual normal ilimitado; abuso automatizado proibido.",existing:"Válido até",refresh:"Atualizar estado",confirmation:"O saldo da moeda escolhida será debitado e a duração será ampliada."},
 ar:{title:"باقة جميع الأدوات",subtitle:"باقة واحدة لجميع الأدوات الحالية والقادمة.",free:"استخدام مجاني واحد يومياً لكل حساب وعنوان IP وأداة. يُحسب رفع الملف وبدء معالجته حتى دون تصدير.",new:"تشمل الأدوات الجديدة",week:"7 أيام",month:"30 يوماً",quarter:"90 يوماً",year:"365 يوماً",days:"يوم",buy:"اختر الباقة",processing:"جارٍ تأكيد الشراء…",success:"تم الشراء بنجاح",login:"سجّل الدخول أولاً",insufficient:"الرصيد غير كافٍ",unavailable:"الشراء غير متاح الآن",balance:"الرصيد الموحد",currency:"العملة",wallet:"شحن الرصيد",scope:"تشمل أكثر من 100 أداة عملية. تظل مهام SASI مدفوعة على حدة. الاستخدام اليدوي المعتاد غير محدود ويُمنع الاستخدام الآلي المسيء.",existing:"صالحة حتى",refresh:"تحديث الحالة",confirmation:"سيُخصم الرصيد بالعملة المختارة وستُمدد مدة الباقة."}
};
type Currency="CNY"|"USD";
type PaymentChoice="wallet"|"wechat"|"alipay"|"paypal";
type Offer=(typeof ALL_TOOLS_PASS_CATALOG)[number];

export default function AllToolsPassPage(){
 const {lang}=useLingxiLang();
 const c=COPY[(lang in COPY?lang:"en") as Language],rtl=lang==="ar",zh=lang==="zh";
 const dateLocale=({zh:"zh-CN",en:"en-US",ja:"ja-JP",ko:"ko-KR",fr:"fr-FR",de:"de-DE",es:"es-ES",pt:"pt-BR",ar:"ar-SA"} as Record<Language,string>)[lang as Language]||"en-US";
 const {currency:preferredCurrency,ready:currencyReady,setCurrency:setPreferredCurrency}=usePreferredCurrency();
 const [currency,setCurrency]=useState<Currency>("CNY");
 const orderCurrency=useRef<Currency|null>(null);
 useEffect(()=>{if(currencyReady&&!orderCurrency.current)setCurrency(preferredCurrency)},[currencyReady,preferredCurrency]);
 const [expiry,setExpiry]=useState<string|null>(null);
 const [selected,setSelected]=useState<Offer|null>(null);
 const [method,setMethod]=useState<PaymentChoice|null>(null);
 const [busy,setBusy]=useState(false);
 const [inMiniProgram,setInMiniProgram]=useState<boolean|null>(null);
 const [available,setAvailable]=useState(false);
 const [checkingPayment,setCheckingPayment]=useState(true);
 const [providers,setProviders]=useState({wechat:false,alipay:false,paypal:false});
 const [message,setMessage]=useState("");
 const [walletBalanceMinor,setWalletBalanceMinor]=useState<number|null>(null);
 const [balanceCurrency,setBalanceCurrency]=useState<Currency|null>(null);
 const [balanceStatus,setBalanceStatus]=useState<"loading"|"login"|"ready"|"error">("loading");
 const [verifiedCurrency,setVerifiedCurrency]=useState<Currency|null>(null);
 const latestRefresh=useRef(0);
 const modalRef=useRef<HTMLElement|null>(null);
 const closeRef=useRef<HTMLButtonElement|null>(null);
 const paymentBusyRef=useRef(false);
 const [notices,setNotices]=useState<Array<{id:string;titleZh:string;titleEn:string;publishedAt:string}>>([]);
 useEffect(()=>{let alive=true;fetch("/api/site-announcements",{cache:"no-store"})
  .then(r=>r.ok?r.json():null).then(data=>{if(!alive||!Array.isArray(data?.items))return;
   setNotices(data.items.filter((item:unknown)=>Boolean(item&&typeof item==="object"&&typeof (item as {id?:unknown}).id==="string")).slice(0,3));
  }).catch(()=>{});return()=>{alive=false};},[]);
 useEffect(()=>{let active=true;void detectMiniPaymentContext().then(value=>{if(active)setInMiniProgram(value);});return()=>{active=false;};},[]);
 const [request,setRequest]=useState<{sku:AllToolsPassSku;id:string}|null>(null);

 async function refresh(){
  const ticket=++latestRefresh.current;
  setCheckingPayment(true);
  setAvailable(false);setVerifiedCurrency(null);setWalletBalanceMinor(null);setBalanceCurrency(currency);setBalanceStatus("loading");
  // Wallet balance is optional for a gateway purchase and can load independently.
  void fetch("/api/money/summary",{cache:"no-store",credentials:"same-origin"})
   .then(async wallet=>{
    if(ticket!==latestRefresh.current)return;
    if(wallet.status===401){setBalanceStatus("login");return;}
    if(!wallet.ok)throw Error("WALLET_UNAVAILABLE");
    const account=await wallet.json();
    if(ticket!==latestRefresh.current)return;
    const actual=account?.balances?.[currency]?.availableMinor;
    if(typeof actual!=="number"||!Number.isSafeInteger(actual)||actual<0)throw Error("INVALID_BALANCE");
    setWalletBalanceMinor(actual);
    setBalanceStatus("ready");
   }).catch(()=>{if(ticket===latestRefresh.current)setBalanceStatus("error");});
  try {
   const [p,g]=await Promise.all([
    fetch("/api/tools/pass?currency="+currency,{cache:"no-store",credentials:"same-origin"}),
    fetch("/api/pay/providers",{cache:"no-store",credentials:"same-origin"}),
   ]);
   const data=p.ok?await p.json():null,channels=g.ok?await g.json():null;
   if(ticket!==latestRefresh.current)return;
   setExpiry(data?.expiresAt||null);
   setAvailable(data?.available===true);
   setProviders({wechat:channels?.wechat===true,alipay:channels?.alipay===true,paypal:channels?.paypal===true});
   setVerifiedCurrency(currency);
  }catch{if(ticket!==latestRefresh.current)return;setAvailable(false);setProviders({wechat:false,alipay:false,paypal:false});setWalletBalanceMinor(null);setVerifiedCurrency(null);}
  finally{if(ticket===latestRefresh.current)setCheckingPayment(false);}
 }
 useEffect(()=>{
  const params=new URLSearchParams(window.location.search);
  const offer=allToolsPassOffer(params.get("resume")||"");
  const requested=params.get("currency");
  if(requested!=="CNY"&&requested!=="USD")return;
  orderCurrency.current=requested;
  setCurrency(requested);
  if(offer)setSelected(offer);
 },[]);
 useEffect(()=>{void refresh()},[currency]);
 useEffect(()=>{paymentBusyRef.current=busy},[busy]);
 useEffect(()=>{
  if(!selected)return;
  const prior=document.activeElement instanceof HTMLElement?document.activeElement:null;
  closeRef.current?.focus();
  const handleKeys=(event:KeyboardEvent)=>{
   if(event.key==="Escape"){
    if(!paymentBusyRef.current){event.preventDefault();setSelected(null)}
    return;
   }
   if(event.key!=="Tab")return;
   const scope=modalRef.current;
   if(!scope)return;
   const focusable=Array.from(scope.querySelectorAll<HTMLElement>(
    'a[href],button:not([disabled]),select:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])'
   )).filter(element=>element.getClientRects().length>0);
   if(focusable.length===0){event.preventDefault();return}
   const first=focusable[0],last=focusable[focusable.length-1];
   if(event.shiftKey&&(document.activeElement===first||!scope.contains(document.activeElement))){event.preventDefault();last.focus()}
   else if(!event.shiftKey&&(document.activeElement===last||!scope.contains(document.activeElement))){event.preventDefault();first.focus()}
  };
  document.addEventListener("keydown",handleKeys);
  return()=>{document.removeEventListener("keydown",handleKeys);prior?.focus()};
 },[selected?.sku]);

 const shortage=selected&&verifiedCurrency===currency&&walletBalanceMinor!==null
  ?Math.max(0,selected.price*100-walletBalanceMinor):0;
 const paymentReady=available&&verifiedCurrency===currency;
 const checkingLabel=toolPassUiText(lang,"正在确认…","Checking…");
 const unavailableLabel=toolPassUiText(lang,"暂未开放","Unavailable");
 const choices=(currency==="CNY"?[
  {id:"wallet" as const,label:toolPassUiText(lang,"账户余额","Wallet balance"),ready:paymentReady},
  {id:"wechat" as const,label:toolPassUiText(lang,"微信支付","WeChat Pay"),ready:paymentReady&&providers.wechat},
  {id:"alipay" as const,label:toolPassUiText(lang,"支付宝","Alipay"),ready:paymentReady&&providers.alipay}
 ]:[
  {id:"wallet" as const,label:toolPassUiText(lang,"美元余额","USD wallet balance"),ready:paymentReady},
  {id:"paypal" as const,label:"PayPal",ready:paymentReady&&providers.paypal}
 ]).filter(choice=>inMiniProgram===false||choice.id==="wallet");
 const selectedChoice=choices.find(x=>x.id===method);
 function openOffer(offer:Offer){
  trackToolEvent("pass_offer_selected","toolpass",{quantity:offer.days});
  setSelected(offer);setMethod(null);setMessage("");setRequest(null);
  void refresh();
 }
 async function confirm(){
  if(!selected||busy)return;
  if(!selectedChoice?.ready){
   setMessage(toolPassUiText(lang,"当前支付方式暂不可用，请选择其他方式。","This payment option is currently unavailable."));
   return;
  }
  trackToolEvent("pass_checkout_started","toolpass",{quantity:selected.days});
  if(method==="wechat"||method==="alipay"){
   const query=new URLSearchParams({productId:selected.sku,redirect:"/tools/pass",method});
   window.location.assign("/checkout?"+query.toString());
   return;
  }
  setBusy(true);setMessage("");
  try{
   if(method==="paypal"){
    const response=await fetch("/api/pay/create",{
     method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",
     body:JSON.stringify({productId:selected.sku,returnPath:"/tools/pass"})
    });
    const data=await response.json().catch(()=>({}));
    if(response.status===401){window.location.assign("/account?next=%2Ftools%2Fpass");return;}
    if(!response.ok||!data.url)throw Error("PAYPAL_ORDER_UNAVAILABLE");
    const target=new URL(data.url);
    if(target.protocol!=="https:"||!/(^|\.)paypal\.com$/.test(target.hostname))
     throw Error("UNSAFE_PAYPAL_URL");
    window.location.assign(target.href);
    return;
   }
   const id=request?.sku===selected.sku?request.id:crypto.randomUUID();
   setRequest({sku:selected.sku,id});
   const response=await fetch("/api/tools/pass",{
    method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",
    body:JSON.stringify({sku:selected.sku,currency,requestId:id})
   });
   const data=await response.json().catch(()=>({}));
   if(response.ok&&data.ok){setMessage(c.success);setRequest(null);await refresh();setSelected(null);}
   else if(response.status===401)window.location.assign("/account?next=%2Ftools%2Fpass");
   else if(response.status===402)setMessage(c.insufficient);
   else setMessage(c.unavailable);
  }catch{setMessage(c.unavailable);}
  finally{setBusy(false);}
 }
 return <main dir={rtl?"rtl":"ltr"} className={premium.root}>
  <nav className={premium.breadcrumbs} aria-label={toolPassUiText(lang,"面包屑导航","Breadcrumb")}>
   <Link href={"/tools"+(zh?"":"?lang="+lang)}><LxText zh="实用工具" en="Tools"/></Link>
   <span aria-hidden="true"> / </span><span aria-current="page">ToolPass</span>
  </nav>
  <div className={premium.frame}>
   <section className={premium.hero} aria-labelledby="toolpass-membership-title">
    <div className={premium.heroCopy}>
     <h1 className={premium.title} id="toolpass-membership-title"><LxText zh="100+ 实用工具，一个工具包。" en="100+ practical tools. One ToolPass." ja="100以上の実用ツールを、ひとつのパスで。" ko="100개 이상의 실용 도구를 하나의 패스로." fr="Plus de 100 outils pratiques. Un seul pass." de="Über 100 praktische Tools. Ein ToolPass." es="Más de 100 herramientas. Un solo ToolPass." pt="Mais de 100 ferramentas. Um só ToolPass." ar="أكثر من 100 أداة عملية في باقة واحدة."/></h1>
     <p className={premium.lead}><LxText zh="PDF、图片、视频、音频、字幕和文档，一站处理。" en="Work with PDFs, images, video, audio, subtitles and documents in one place."/></p>
     <Link className={premium.primaryAction} href={"/tools"+(zh?"":"?lang="+lang)} onClick={()=>trackToolEvent("pass_tool_clicked","toolpass",{entry:"free"})}><LxText zh="先用免费额度" en="Try the free allowance"/> →</Link>
    </div>
   </section>
   <div className={premium.toolbar} id="pass-plans">
    <div><h2><LxText zh="选择工具包方案" en="Choose a ToolPass plan" ja="プランを選択" ko="이용권 선택" fr="Choisir un forfait" de="Pass auswählen" es="Elegir un plan" pt="Escolher um plano" ar="اختر خطة الباقة"/></h2>
    {expiry&&<p>{c.existing} · {new Date(expiry).toLocaleDateString(dateLocale)}</p>}</div>
    <label className="flex items-center gap-2 text-sm"><span className="text-[var(--lx-muted)]">{c.currency}</span>
     <select aria-label={c.currency} value={currency} onChange={e=>{const next=e.target.value as Currency;setCurrency(next);setPreferredCurrency(next);setSelected(null);setMessage("");}}>
      <option value="CNY">CNY ¥</option><option value="USD">USD $</option>
     </select>
    </label>
   </div>
   <div className={premium.plans} aria-label={toolPassUiText(lang,"工具包会员方案","ToolPass plans")}>
    {ALL_TOOLS_PASS_CATALOG.map((offer,i)=><section key={offer.sku} id={offer.sku} className={premium.plan+" "+(i===1?premium.planFeatured:"")}>
     <h3 className={premium.planDuration}>{[c.week,c.month,c.quarter,c.year][i]}</h3>
     <strong className={premium.planPrice}>{currency==="CNY"?"¥":"$"}{offer.price}</strong>
     <p className={premium.planDesc}><LxText zh="日均约" en="About" ja="1日あたり約" ko="하루 약" fr="Environ" de="Ca." es="Aprox." pt="Cerca de" ar="نحو"/> {new Intl.NumberFormat(dateLocale,{style:"currency",currency,minimumFractionDigits:2,maximumFractionDigits:2}).format(offer.price/offer.days)} / {c.days}</p>
     <button type="button" onClick={()=>openOffer(offer)} className={premium.planBuy+" "+(i===1?premium.planBuyFeatured:"")}>{zh?"开通 "+[c.week,c.month,c.quarter,c.year][i]:c.buy}</button>
    </section>)}
   </div>
   <p className={premium.subFooter}><LxText zh="有效期内不限次数手动使用权益范围内工具，套餐期限与适用范围以订单为准。" en="Unlimited manual use of eligible tools while your pass is active. See your order for the term and scope."/></p>
  </div>
  <ToolPassPopular lang={lang}/>
  <ToolPassCommercial lang={lang} currency={currency} locale={dateLocale}/>
  <h2 className={premium.sectionHeading}><LxText zh="账户余额与购买" en="Balance and purchase" ja="残高と購入" ko="잔액 및 구매" fr="Solde et achat" de="Guthaben und Kauf" es="Saldo y compra" pt="Saldo e compra" ar="الرصيد والشراء"/></h2>
  <section className={premium.lowerPanels}>
   <div className={premium.lowerCard}>

    <div className={premium.balanceBody}>
     <div><small>{toolPassUiText(lang,"账户余额","Account balance")} · {currency}</small>
      {walletBalanceMinor===null||balanceStatus!=="ready"||balanceCurrency!==currency?<p className={premium.balanceUnavailable} role="status">{
       balanceCurrency===currency&&balanceStatus==="login"?<Link href={"/account?next="+encodeURIComponent("/tools/pass?currency="+currency)}><LxText zh="登录后查看实际余额" en="Sign in to view your balance"/></Link>:
       balanceCurrency===currency&&balanceStatus==="error"?<LxText zh="余额暂时无法读取" en="Balance is temporarily unavailable"/>:
       <LxText zh="正在读取余额…" en="Loading balance…"/>
      }</p>:
       <strong>{currency==="CNY"?"¥":"$"}{(walletBalanceMinor/100).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}</strong>}</div>
     <Link href={`/ai-wallet?currency=${currency}#wallet-topup`} className={premium.rechargeAction}>{toolPassUiText(lang,"余额与充值","Balance & top up")}</Link>
     <Link href="/account/orders" className={premium.ordersAction}>{toolPassUiText(lang,"订单记录","Orders")}</Link>
    </div>
    <p className={premium.lowerFootnote}>{toolPassUiText(lang,"充值到账、账户明细与历史权益均以真实账户记录为准。","All funds, receipts and entitlements reflect verified account records.")}</p>
   </div>
   <section className={premium.lowerCard}>
    <h3><LxText zh="购买与使用说明" en="Purchase and use" ja="購入と利用" ko="구매 및 이용 안내" fr="Achat et utilisation" de="Kauf und Nutzung" es="Compra y uso" pt="Compra e utilização" ar="الشراء والاستخدام"/></h3>
    <p className={premium.lowerFootnote}><LxText zh="充值成功后余额会到账，工具包权益在购买成功后激活。期限、费用与使用范围以订单和权益说明为准。" en="A completed top-up credits your wallet. ToolPass activates after a successful purchase. Your order shows the term, price and included access."/></p>
    <p className={premium.lowerFootnote}>{c.scope}</p>
   </section>
  </section>
  <h2 className={premium.sectionHeading}><LxText zh="开通流程" en="How to activate" ja="利用開始の流れ" ko="활성화 절차" fr="Étapes d’activation" de="Aktivierung" es="Cómo activar" pt="Como ativar" ar="خطوات التفعيل"/></h2>
  <ol className={premium.steps}>
   <li><span aria-hidden="true">01</span><div><h3><LxText zh="选择方案" en="Choose a plan" ja="プランを選ぶ" ko="요금제 선택" fr="Choisir un forfait" de="Pass auswählen" es="Elegir un plan" pt="Escolher um plano" ar="اختر خطة"/></h3><p><LxText zh="确认使用周期和计价币种。" en="Choose the term and billing currency." ja="利用期間と請求通貨を選びます。" ko="이용 기간과 결제 통화를 선택하세요." fr="Choisissez la durée et la devise de facturation." de="Laufzeit und Abrechnungswährung auswählen." es="Elige la duración y la moneda de pago." pt="Escolha a duração e a moeda de pagamento." ar="اختر المدة وعملة الفوترة."/></p></div></li>
   <li><span aria-hidden="true">02</span><div><h3><LxText zh="确认订单" en="Confirm the order" ja="注文を確認" ko="주문 확인" fr="Confirmer la commande" de="Bestellung bestätigen" es="Confirmar el pedido" pt="Confirmar a encomenda" ar="أكد الطلب"/></h3><p><LxText zh="选择可用的支付方式，余额不足时可按需充值。" en="Select an available payment method or top up the wallet if needed." ja="使える支払方法を選び、必要に応じてチャージします。" ko="결제 수단을 선택하고 필요한 경우 잔액을 충전하세요." fr="Sélectionnez un moyen de paiement disponible ou rechargez le solde." de="Verfügbare Zahlungsart wählen oder bei Bedarf aufladen." es="Elige un medio de pago disponible o recarga el saldo." pt="Escolha um meio de pagamento disponível ou carregue o saldo." ar="اختر طريقة دفع متاحة أو اشحن الرصيد عند الحاجة."/></p></div></li>
   <li><span aria-hidden="true">03</span><div><h3><LxText zh="权益激活" en="Activate access" ja="利用権を有効化" ko="이용권 활성화" fr="Activer l’accès" de="Zugang aktivieren" es="Activar el acceso" pt="Ativar o acesso" ar="فعّل الوصول"/></h3><p><LxText zh="购买确认后，返回工具继续使用。" en="Return to the tools once purchase is confirmed." ja="購入確認後、ツールに戻って利用できます。" ko="구매가 확인되면 도구로 돌아가세요." fr="Retrouvez vos outils une fois l’achat confirmé." de="Nach der Kaufbestätigung zu den Werkzeugen zurückkehren." es="Vuelve a las herramientas cuando se confirme la compra." pt="Volte às ferramentas após a confirmação da compra." ar="عد إلى الأدوات بعد تأكيد الشراء."/></p></div></li>
  </ol>
  <section className={premium.lowerPanels} aria-label={toolPassUiText(lang,"使用帮助与公告","Help and announcements")}>
   <section className={premium.lowerCard}>
    <h2><LxText zh="常见问题" en="Frequently asked questions" ja="よくある質問" ko="자주 묻는 질문" fr="Questions fréquentes" de="Häufige Fragen" es="Preguntas frecuentes" pt="Perguntas frequentes" ar="الأسئلة الشائعة"/></h2>
    <dl className={premium.faq}>
     <div><dt><LxText zh="免费额度如何计算？" en="How does the free allowance work?"/></dt><dd><LxText zh="符合条件的工具每天可免费使用 1 次。上传并开始处理时计次，具体额度以工具页提示为准。" en="Eligible tools include one free use per day. Starting file processing counts toward the allowance. Check the tool page for details."/></dd></div>
     <div><dt><LxText zh="充值后是否已开通工具包？" en="Does a top-up activate ToolPass?" ja="チャージだけでToolPassは有効になりますか？" ko="충전하면 ToolPass가 활성화되나요?" fr="Une recharge active-t-elle ToolPass ?" de="Aktiviert eine Aufladung den ToolPass?" es="¿Una recarga activa ToolPass?" pt="Uma recarga ativa o ToolPass?" ar="هل يؤدي شحن الرصيد إلى تفعيل الباقة؟"/></dt><dd><LxText zh="需要完成工具包购买，系统确认后会激活对应权益。" en="Complete your ToolPass purchase to activate the membership." ja="ToolPassの購入を完了すると利用権が有効になります。" ko="ToolPass 구매를 완료하면 이용권이 활성화됩니다." fr="L’abonnement s’active une fois l’achat ToolPass terminé." de="Der ToolPass wird nach abgeschlossenem Kauf aktiviert." es="Completa la compra de ToolPass para activar la membresía." pt="Conclua a compra do ToolPass para ativar a licença." ar="أكمل شراء الباقة لتفعيل العضوية."/></dd></div>
     <div><dt><LxText zh="如何查看剩余会员时间？" en="Where can I check my remaining time?" ja="残りの利用期間はどこで確認できますか？" ko="남은 이용 기간은 어디서 확인하나요?" fr="Où consulter la durée restante ?" de="Wo sehe ich die verbleibende Laufzeit?" es="¿Dónde consulto el tiempo restante?" pt="Onde consulto o tempo restante?" ar="أين يمكنني معرفة المدة المتبقية؟"/></dt><dd><Link href="/account"><LxText zh="在账户内查看实际权益和有效期。" en="See your current membership and expiration date in your account." ja="アカウントで利用権と有効期限を確認できます。" ko="계정에서 이용권과 만료일을 확인하세요." fr="Consultez votre abonnement et sa date d’expiration dans votre compte." de="Laufzeit und Ablaufdatum stehen in Ihrem Konto." es="Consulta tu membresía y fecha de vencimiento en tu cuenta." pt="Consulte a licença e a data de expiração na sua conta." ar="راجع العضوية وتاريخ انتهائها في حسابك."/></Link></dd></div>
    </dl>
   </section>
   <div className={premium.lowerCard}>
    <div className={premium.lowerHeading}><div>
     <div><h2>{toolPassUiText(lang,"公告中心","Announcements")}</h2><p>{toolPassUiText(lang,"平台更新、工具上新与服务资讯","Updates, new tools and service notices")}</p></div>
     </div><Link className={premium.lowerLink} href="/announcements">{toolPassUiText(lang,"查看全部","View all")} ↗</Link></div>
    <div className={premium.noticeList}>
     {notices.length>0?notices.map(item=><Link key={item.id} href={"/announcements#"+encodeURIComponent(item.id)} className={premium.noticeRow}>
      <span className={premium.noticeBadge}>{toolPassUiText(lang,"更新","NEWS")}</span>
      <span className={premium.noticeTitle}>{zh?item.titleZh:item.titleEn||item.titleZh}</span>
      <time>{item.publishedAt&&Number.isFinite(Date.parse(item.publishedAt))?new Date(item.publishedAt).toLocaleDateString(dateLocale):""}</time>
     </Link>):<p className={premium.lowerFootnote}>{toolPassUiText(lang,"最新公告可在公告中心查看。","Visit announcements for platform updates.")}</p>}
    </div>
   </div>
  </section>
  <section className={premium.closing} aria-labelledby="pass-closing">
   <h2 id="pass-closing"><LxText zh="一个工具包，解决多种工作需求。" en="One pass for everyday file tasks."/></h2>
   <Link className={premium.outlineAction} href={"/tools"+(zh?"":"?lang="+lang)} onClick={()=>trackToolEvent("pass_tool_clicked","toolpass",{entry:"free"})}><LxText zh="免费体验" en="Try for free"/></Link>
   <a className={premium.primaryAction} href="#pass-plans"><LxText zh="开通工具包" en="Choose a ToolPass"/></a>
  </section>
  <div className={premium.discovery}><SiteDiscoveryPanels/></div>
  {message&&!selected&&<p role="status" className="mt-4 rounded-xl border border-[var(--lx-line)] p-4 text-sm">{message}</p>}
  {selected&&<div role="presentation" className={premium.overlay} onClick={()=>{if(!busy)setSelected(null)}}>
   <section ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="toolpass-checkout-title" aria-describedby="toolpass-checkout-desc" dir={rtl?"rtl":"ltr"} className={premium.modal} onClick={event=>event.stopPropagation()}>
    <div className={premium.modalTop}>
     <div><p className={premium.modalEyebrow}>TOOLPASS</p><h2 id="toolpass-checkout-title" className={premium.modalTitle}>{toolPassUiText(lang,"确认购买","Confirm purchase")}</h2></div>
     <button ref={closeRef} type="button" disabled={busy} className={premium.close} aria-label={toolPassUiText(lang,"关闭","Close")} onClick={()=>setSelected(null)}>×</button>
    </div>
    <div className={premium.summary}>
     <div className={premium.summaryIcon} aria-hidden="true">♛</div>
     <div className={premium.summaryInfo}>
      <strong>{toolPassUiText(lang,"工具包会员","ToolPass membership")} · {[c.week,c.month,c.quarter,c.year][ALL_TOOLS_PASS_CATALOG.findIndex(o=>o.sku===selected.sku)]}</strong>
      <p id="toolpass-checkout-desc">{toolPassUiText(lang,"解锁全场 100+ 实用工具（含后续新增）","All 100+ practical tools and new additions")}</p>
     </div>
     <strong className={premium.summaryPrice}>{currency==="CNY"?"¥":"$"}{selected.price}</strong>
    </div>
    <h3 className={premium.methodTitle}>{toolPassUiText(lang,"选择支付方式","Choose payment method")}</h3>
    <div>
     {choices.map(choice=><button type="button" key={choice.id} aria-pressed={method===choice.id} disabled={!choice.ready||busy}
      className={premium.payMethod} onClick={()=>{setMethod(choice.id);setMessage("");}}>
      <span aria-hidden="true" className={premium.radio}/>
      <span className={premium.payIcon} aria-hidden="true">{choice.id==="wallet"?"▣":choice.id==="wechat"?"微":choice.id==="alipay"?"支":"P"}</span>
      <span className={premium.payLabel}>{choice.label}{choice.id==="wallet"&&verifiedCurrency===currency&&walletBalanceMinor!==null?
       <small className="block text-xs text-[var(--lx-muted)]">{toolPassUiText(lang,"当前余额","Balance")}：{currency==="CNY"?"¥":"$"}{(walletBalanceMinor/100).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}</small>:null}</span>
      <span className={premium.payStatus}>{checkingPayment?checkingLabel:choice.ready?toolPassUiText(lang,"可使用","Available"):unavailableLabel}</span>
     </button>)}
     {currency==="CNY"&&inMiniProgram===false&&<button type="button" className={premium.payMethod} disabled={busy||!paymentReady||!providers.paypal}
      onClick={()=>{setCurrency("USD");setPreferredCurrency("USD");setMethod("paypal");setMessage("");}}>
      <span aria-hidden="true" className={premium.radio}/><span className={premium.payIcon}>P</span>
      <span className={premium.payLabel}>PayPal <small className="block text-xs text-[var(--lx-muted)]">USD</small></span>
      <span className={premium.payStatus}>{checkingPayment?checkingLabel:providers.paypal&&paymentReady?toolPassUiText(lang,"切换美元支付","Pay in USD"):unavailableLabel}</span>
     </button>}
    </div>
    {currency==="USD"&&inMiniProgram===false&&<PaypalRegionNotice/>}
    {inMiniProgram&&<p className={premium.modalNote}>{toolPassUiText(lang,"使用已连接账户的余额购买。余额不足时请先充值，再回到本订单。","Purchase with your linked account balance. Top up if needed, then return to this order.")}</p>}
    {shortage>0&&<p className={premium.modalNote}>
     {toolPassUiText(lang,"余额还差","Wallet shortfall")} {new Intl.NumberFormat(lang,{style:"currency",currency}).format(shortage/100)}
     {" · "}<Link className="underline" href={"/ai-wallet?"+new URLSearchParams({currency,pass:selected.sku})+"#wallet-topup"}>{c.wallet}</Link>
    </p>}
    {message&&<p role="alert" className="mt-3 text-sm text-amber-700">{message}</p>}
    <div className={premium.payFooter}>
     <div><span className="block text-xs text-[var(--lx-muted)]">{toolPassUiText(lang,"应付金额","Total")}</span><strong>{currency==="CNY"?"¥":"$"}{selected.price}</strong></div>
     <button type="button" onClick={()=>void confirm()} disabled={busy||!selectedChoice?.ready}>{busy?c.processing:toolPassUiText(lang,"立即支付","Pay now")}</button>
    </div>
    {checkingPayment?<p role="status" className={premium.modalNote}>{toolPassUiText(lang,"正在确认可用的支付方式。","Checking available payment methods.")}</p>:
     !choices.some(choice=>choice.ready)?<p role="status" className={premium.modalNote}>{toolPassUiText(lang,"暂时无法确认支付方式，请稍后重试。","Payment methods could not be confirmed. Please try again.")}</p>:
     !selectedChoice?.ready&&<p role="status" className={premium.modalNote}>{toolPassUiText(lang,"请选择支付方式后继续。","Choose a payment method to continue.")}</p>}
    <p className={premium.modalNote}><Link href={"/ai-wallet?"+new URLSearchParams({currency,pass:selected.sku})+"#wallet-topup"} className="underline underline-offset-4">{toolPassUiText(lang,"查看余额与充值","View balance & top up")}</Link></p>
   </section>
  </div>}
 </main>;
}
