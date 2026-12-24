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
import premium from "./ToolPassPremium.module.css";
import {MARKET_COMPARE,COMPARE_SOURCES} from "@/lib/tools/comparison-copy";

type Language="zh"|"en"|"ja"|"ko"|"fr"|"de"|"es"|"pt"|"ar";
const COPY:Record<Language,{
 title:string;subtitle:string;free:string;new:string;week:string;month:string;quarter:string;year:string;
 days:string;buy:string;processing:string;success:string;login:string;insufficient:string;unavailable:string;
 balance:string;currency:string;wallet:string;scope:string;existing:string;refresh:string;confirmation:string;
 }> = {
 zh:{title:"全场工具包",subtitle:"开通一次，现有和以后新增的全部工具都能用。",free:"每个工具每天免费使用 1 次。开始处理就算用掉这一次，不用等导出。",new:"新工具自动包含",week:"7 天",month:"30 天",quarter:"90 天",year:"365 天",days:"天",buy:"立即开通",processing:"正在确认购买…",success:"购买成功，工具包已开通",login:"请先登录",insufficient:"余额不够，请先充值",unavailable:"暂时无法购买，请重试",balance:"账户余额",currency:"付款币种",wallet:"前往充值",scope:"100+ 工具都能用（软件市场的商品单独购买）。正常使用不限次数；请勿用程序批量刷。",existing:"当前有效期至",refresh:"刷新套餐状态",confirmation:"购买后从你的余额里扣款。已经开通的，时间会往后顺延叠加。"},
 en:{title:"All Practical Tools Pass",subtitle:"One pass for all current and future practical tools.",free:"One free use per account, IP and tool each day. Starting an uploaded file counts even without export.",new:"New tools included",week:"7 days",month:"30 days",quarter:"90 days",year:"365 days",days:"days",buy:"Choose plan",processing:"Confirming purchase…",success:"Purchased. Your pass is active.",login:"Sign in first",insufficient:"Insufficient balance. Top up first.",unavailable:"Purchase unavailable. Try again.",balance:"Unified balance",currency:"Billing currency",wallet:"Top up balance",scope:"Covers 100+ practical tools; SASI retains its task billing. Unlimited ordinary manual use, automated abuse prohibited.",existing:"Current pass valid until",refresh:"Refresh pass status",confirmation:"Your selected-currency wallet will be debited. Overlapping purchases extend your pass."},
 ja:{title:"全ツール共通パス",subtitle:"既存・今後の実用ツールが対象です。",free:"アカウント・IP・ツールごとに毎日1回無料。アップロードして処理開始時にカウントします。",new:"新ツールも対象",week:"7日",month:"30日",quarter:"90日",year:"365日",days:"日",buy:"このプランを選ぶ",processing:"購入確認中…",success:"購入が完了しました",login:"ログインしてください",insufficient:"残高が不足しています",unavailable:"購入できません。再試行してください",balance:"共通残高",currency:"通貨",wallet:"チャージ",scope:"100以上の実用ツールが対象。SASIは従来どおり個別課金。通常の手動利用に回数制限はなく、不正自動化は禁止です。",existing:"有効期限",refresh:"状態を更新",confirmation:"選択通貨の残高から引き落とします。既存期間に追加されます。"},
 ko:{title:"모든 실용 도구 이용권",subtitle:"현재 및 향후 실용 도구를 모두 이용하세요.",free:"계정, IP, 도구별 하루 1회 무료. 업로드 후 사용을 시작하면 내보내기 없이도 차감됩니다.",new:"신규 도구 포함",week:"7일",month:"30일",quarter:"90일",year:"365일",days:"일",buy:"이용권 선택",processing:"구매 확인 중…",success:"구매 완료",login:"먼저 로그인하세요",insufficient:"잔액이 부족합니다",unavailable:"구매할 수 없습니다. 다시 시도하세요",balance:"통합 잔액",currency:"통화",wallet:"충전",scope:"100개 이상의 실용 도구 포함. SASI 작업 요금은 별도입니다. 일반적인 수동 사용은 횟수 제한 없으며 자동 남용은 금지됩니다.",existing:"현재 만료일",refresh:"상태 새로고침",confirmation:"선택한 통화의 잔액이 차감되며 이용 기간은 연장됩니다."},
 fr:{title:"Pass outils pratiques",subtitle:"Un pass pour tous les outils actuels et futurs.",free:"Une utilisation gratuite par compte, IP et outil chaque jour. L'envoi et le début du traitement comptent sans export.",new:"Nouveaux outils inclus",week:"7 jours",month:"30 jours",quarter:"90 jours",year:"365 jours",days:"jours",buy:"Choisir ce pass",processing:"Confirmation…",success:"Achat confirmé",login:"Connectez-vous",insufficient:"Solde insuffisant",unavailable:"Achat indisponible. Réessayez.",balance:"Solde unique",currency:"Devise",wallet:"Recharger",scope:"Plus de 100 outils pratiques inclus. SASI conserve sa facturation par tâche. Usage manuel ordinaire illimité, abus automatisé interdit.",existing:"Valide jusqu'au",refresh:"Actualiser",confirmation:"Le solde dans la devise choisie sera débité. La durée se cumule."},
 de:{title:"Pass für alle Werkzeuge",subtitle:"Ein Pass für alle aktuellen und zukünftigen praktischen Werkzeuge.",free:"Ein kostenloser Einsatz pro Konto, IP und Werkzeug täglich. Hochladen und Starten zählt auch ohne Export.",new:"Neue Werkzeuge inklusive",week:"7 Tage",month:"30 Tage",quarter:"90 Tage",year:"365 Tage",days:"Tage",buy:"Pass auswählen",processing:"Kauf wird bestätigt…",success:"Kauf erfolgreich",login:"Bitte anmelden",insufficient:"Guthaben nicht ausreichend",unavailable:"Kauf derzeit nicht möglich",balance:"Gemeinsames Guthaben",currency:"Währung",wallet:"Guthaben aufladen",scope:"Über 100 praktische Werkzeuge, SASI-Aufgaben separat. Gewöhnliche manuelle Nutzung unbegrenzt, automatischer Missbrauch verboten.",existing:"Gültig bis",refresh:"Status aktualisieren",confirmation:"Das Guthaben der gewählten Währung wird belastet; Laufzeiten verlängern sich."},
 es:{title:"Pase para todas las herramientas",subtitle:"Un pase para las herramientas actuales y futuras.",free:"Un uso gratis por cuenta, IP y herramienta al día. Subir e iniciar el proceso cuenta aunque no exportes.",new:"Incluye nuevas herramientas",week:"7 días",month:"30 días",quarter:"90 días",year:"365 días",days:"días",buy:"Elegir plan",processing:"Confirmando compra…",success:"Compra completada",login:"Inicia sesión",insufficient:"Saldo insuficiente",unavailable:"Compra no disponible",balance:"Saldo unificado",currency:"Moneda",wallet:"Recargar",scope:"Incluye más de 100 herramientas. SASI conserva su cobro por tarea. Uso manual habitual ilimitado; abuso automatizado prohibido.",existing:"Válido hasta",refresh:"Actualizar estado",confirmation:"Se descontará el saldo de la moneda elegida y se ampliará la duración."},
 pt:{title:"Passe para todas as ferramentas",subtitle:"Um passe para ferramentas atuais e futuras.",free:"Uma utilização grátis por conta, IP e ferramenta ao dia. Enviar e iniciar conta mesmo sem exportar.",new:"Novas ferramentas incluídas",week:"7 dias",month:"30 dias",quarter:"90 dias",year:"365 dias",days:"dias",buy:"Escolher plano",processing:"Confirmando compra…",success:"Compra concluída",login:"Entre na sua conta",insufficient:"Saldo insuficiente",unavailable:"Compra indisponível",balance:"Saldo único",currency:"Moeda",wallet:"Adicionar saldo",scope:"Inclui mais de 100 ferramentas. O SASI continua por tarefa. Uso manual normal ilimitado; abuso automatizado proibido.",existing:"Válido até",refresh:"Atualizar estado",confirmation:"O saldo da moeda escolhida será debitado e a duração será ampliada."},
 ar:{title:"باقة جميع الأدوات",subtitle:"باقة واحدة لجميع الأدوات الحالية والقادمة.",free:"استخدام مجاني واحد يومياً لكل حساب وعنوان IP وأداة. يُحسب رفع الملف وبدء معالجته حتى دون تصدير.",new:"تشمل الأدوات الجديدة",week:"7 أيام",month:"30 يوماً",quarter:"90 يوماً",year:"365 يوماً",days:"يوم",buy:"اختر الباقة",processing:"جارٍ تأكيد الشراء…",success:"تم الشراء بنجاح",login:"سجّل الدخول أولاً",insufficient:"الرصيد غير كافٍ",unavailable:"الشراء غير متاح الآن",balance:"الرصيد الموحد",currency:"العملة",wallet:"شحن الرصيد",scope:"تشمل أكثر من 100 أداة عملية. تظل مهام SASI مدفوعة على حدة. الاستخدام اليدوي المعتاد غير محدود ويُمنع الاستخدام الآلي المسيء.",existing:"صالحة حتى",refresh:"تحديث الحالة",confirmation:"سيُخصم الرصيد بالعملة المختارة وستُمدد مدة الباقة."}
};

// Free vs ToolPass comparison, plain language, nine languages. Prices unchanged.
const COMPARE:Record<Language,{heading:string;freeCol:string;passCol:string;rows:Array<[string,string,string]>}> = {
 zh:{heading:"免费和工具包，差在哪？",freeCol:"免费",passCol:"工具包",rows:[
  ["每天能用几次","每个工具每天免费 1 次","不限次，正常使用随便用"],
  ["能用哪些工具","100+ 工具都能试","100+ 工具全开，新工具自动加入"],
  ["批量处理","整批算 1 次","整批不限次"],
  ["文件隐私","多数工具本地处理不上传","同左"],
  ["到期怎么办","第二天免费次数恢复","不自动续费，到期不扣款；再买可叠加时长"],
  ["适合谁","偶尔处理一两个文件","每天办公、批量处理、赶工期"]]},
 en:{heading:"Free vs ToolPass",freeCol:"Free",passCol:"ToolPass",rows:[
  ["Uses per day","1 free use per tool","Unlimited ordinary use"],
  ["Tools included","Try all 100+ tools","All 100+ tools, new ones included"],
  ["Batch jobs","A whole batch counts once","Unlimited batches"],
  ["File privacy","Most tools run locally, no upload","Same"],
  ["When it ends","Free uses reset next day","No auto-renewal, no charge at expiry; renewals stack"],
  ["Best for","An occasional file or two","Daily work, batches and deadlines"]]},
 ja:{heading:"無料とToolPassの違い",freeCol:"無料",passCol:"ToolPass",rows:[
  ["1日の利用回数","各ツール毎日1回無料","通常利用は無制限"],
  ["対象ツール","100以上のツールを試せる","100以上すべて＋新ツールも対象"],
  ["一括処理","一括で1回分","一括も無制限"],
  ["ファイルのプライバシー","多くはローカル処理で送信なし","同じ"],
  ["期限後","翌日に無料回数が回復","自動更新なし、期限で課金なし。追加購入で延長"],
  ["向いている人","たまに1〜2ファイル","毎日・一括・急ぎの作業"]]},
 ko:{heading:"무료와 ToolPass 차이",freeCol:"무료",passCol:"ToolPass",rows:[
  ["하루 이용 횟수","도구마다 하루 1회 무료","일반 사용 무제한"],
  ["이용 도구","100개 이상 도구 체험","100개 이상 전부, 신규 도구 포함"],
  ["일괄 처리","전체 묶음이 1회","일괄도 무제한"],
  ["파일 개인정보","대부분 로컬 처리, 업로드 없음","동일"],
  ["만료 후","다음 날 무료 횟수 복구","자동 갱신 없음, 만료 시 과금 없음. 재구매 시 기간 누적"],
  ["추천 대상","가끔 파일 한두 개","매일 업무, 일괄, 마감 작업"]]},
 fr:{heading:"Gratuit ou ToolPass ?",freeCol:"Gratuit",passCol:"ToolPass",rows:[
  ["Usages par jour","1 usage gratuit par outil","Usage ordinaire illimité"],
  ["Outils inclus","Essayez les 100+ outils","Les 100+ outils, nouveautés incluses"],
  ["Traitement par lot","Un lot compte pour un usage","Lots illimités"],
  ["Confidentialité","La plupart traitent localement, sans envoi","Identique"],
  ["À l'expiration","Les usages gratuits reviennent le lendemain","Pas de renouvellement auto, aucun débit ; les achats se cumulent"],
  ["Pour qui","Un fichier de temps en temps","Travail quotidien, lots et délais"]]},
 de:{heading:"Gratis oder ToolPass?",freeCol:"Gratis",passCol:"ToolPass",rows:[
  ["Nutzungen pro Tag","1 Gratis-Nutzung pro Tool","Gewöhnliche Nutzung unbegrenzt"],
  ["Tools","Alle 100+ Tools testen","Alle 100+ Tools, neue inklusive"],
  ["Stapelverarbeitung","Ein Stapel zählt einmal","Unbegrenzte Stapel"],
  ["Datei-Privatsphäre","Meist lokal, ohne Upload","Gleich"],
  ["Nach Ablauf","Gratis-Nutzungen am nächsten Tag zurück","Keine Auto-Verlängerung, keine Abbuchung; Verlängerungen addieren sich"],
  ["Für wen","Gelegentlich eine Datei","Tägliche Arbeit, Stapel und Fristen"]]},
 es:{heading:"Gratis o ToolPass",freeCol:"Gratis",passCol:"ToolPass",rows:[
  ["Usos al día","1 uso gratis por herramienta","Uso habitual ilimitado"],
  ["Herramientas","Prueba las más de 100 herramientas","Todas, incluidas las nuevas"],
  ["Lotes","Un lote cuenta como un uso","Lotes ilimitados"],
  ["Privacidad","La mayoría procesa localmente, sin subir","Igual"],
  ["Al vencer","Los usos gratis vuelven al día siguiente","Sin renovación automática ni cargos; las compras se suman"],
  ["Para quién","Un archivo de vez en cuando","Trabajo diario, lotes y plazos"]]},
 pt:{heading:"Grátis ou ToolPass",freeCol:"Grátis",passCol:"ToolPass",rows:[
  ["Usos por dia","1 uso grátis por ferramenta","Uso normal ilimitado"],
  ["Ferramentas","Teste as mais de 100 ferramentas","Todas, incluindo as novas"],
  ["Lotes","Um lote conta como um uso","Lotes ilimitados"],
  ["Privacidade","A maioria processa localmente, sem enviar","Igual"],
  ["Ao expirar","Os usos grátis voltam no dia seguinte","Sem renovação automática nem cobrança; compras acumulam"],
  ["Para quem","Um arquivo de vez em quando","Trabalho diário, lotes e prazos"]]},
 ar:{heading:"المجاني مقابل الباقة",freeCol:"مجاني",passCol:"الباقة",rows:[
  ["مرات الاستخدام يومياً","مرة مجانية لكل أداة","استخدام عادي غير محدود"],
  ["الأدوات","جرّب أكثر من 100 أداة","كل الأدوات والأدوات الجديدة"],
  ["المعالجة الجماعية","الدفعة كلها تُحسب مرة","دفعات غير محدودة"],
  ["خصوصية الملفات","معظم الأدوات تعمل محلياً دون رفع","نفس الشيء"],
  ["بعد الانتهاء","تعود المرات المجانية في اليوم التالي","لا تجديد تلقائي ولا خصم؛ المشتريات تتراكم"],
  ["من يناسبه","ملف أو ملفان أحياناً","العمل اليومي والدفعات والمواعيد"]]}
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
 const unavailableLabel=toolPassUiText(lang,"暂时买不了","Unavailable");
 const choices=(currency==="CNY"?[
  {id:"wallet" as const,label:toolPassUiText(lang,"账户余额","Wallet balance"),ready:paymentReady},
  {id:"wechat" as const,label:toolPassUiText(lang,"微信支付","WeChat Pay"),ready:paymentReady&&providers.wechat},
  {id:"alipay" as const,label:toolPassUiText(lang,"支付宝","Alipay"),ready:paymentReady&&providers.alipay}
 ]:[
  {id:"wallet" as const,label:toolPassUiText(lang,"美元余额","USD wallet balance"),ready:paymentReady},
  {id:"paypal" as const,label:"PayPal",ready:paymentReady&&providers.paypal}
 ]).filter(choice=>inMiniProgram===false||choice.id==="wallet");
 const selectedChoice=choices.find(x=>x.id===method);
 // Default to direct payment (WeChat/Alipay/PayPal) so buying is one step, no top-up first.
 useEffect(()=>{
  if(!selected||method)return;
  const direct=choices.find(choice=>choice.id!=="wallet"&&choice.ready);
  const fallback=choices.find(choice=>choice.ready);
  const pick=direct||fallback;
  if(pick)setMethod(pick.id);
 },[selected?.sku,method,paymentReady,providers.wechat,providers.alipay,providers.paypal,inMiniProgram,currency]);

 function openOffer(offer:Offer){
  setSelected(offer);setMethod(null);setMessage("");setRequest(null);
  void refresh();
 }
 async function confirm(){
  if(!selected||busy)return;
  if(!selectedChoice?.ready){
   setMessage(toolPassUiText(lang,"当前支付方式暂不可用，请选择其他方式。","This payment option is currently unavailable."));
   return;
  }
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
  <div className={premium.frame}>
   <section className={premium.hero} aria-labelledby="toolpass-membership-title">
    <div className={premium.heroCopy}>

     <h1 className={premium.title} id="toolpass-membership-title">{zh?"工具包会员":c.title}<span>ToolPass</span></h1>
     <p className={premium.lead}>{toolPassUiText(lang,"畅享 100+ 实用工具，划算又高效","Unlock 100+ practical tools. One membership, more possibilities.")}</p>
     <p className={premium.lead}>{c.free}</p>
     <ul className={premium.benefits}>
      <li><span className={premium.check} aria-hidden="true">✓</span><b>{toolPassUiText(lang,"全站 100+ 工具","100+ practical tools")}</b><span>{toolPassUiText(lang,"一站畅用","All in one place")}</span></li>
      <li><span className={premium.check} aria-hidden="true">✓</span><b>{toolPassUiText(lang,"持续更新","Always evolving")}</b><span>{toolPassUiText(lang,"新工具同步加入","New tools included")}</span></li>
      <li><span className={premium.check} aria-hidden="true">✓</span><b>{toolPassUiText(lang,"高性价比","More value")}</b><span>{toolPassUiText(lang,"创作、办公与日常处理都适用","Built for work and everyday tasks")}</span></li>
     </ul>
    </div>
    <div className={premium.art} aria-hidden="true">
     <span className={premium.tool+" "+premium.toolPhoto}>▧</span>
     <span className={premium.tool+" "+premium.toolCut}>✂</span>
     <span className={premium.tool+" "+premium.toolPdf}>PDF</span>
     <span className={premium.tool+" "+premium.toolVideo}>▶</span>
     <div className={premium.box}><span className={premium.boxCrown}>♛</span><span className={premium.boxLabel}>100+ {toolPassUiText(lang,"工具","tools")}</span></div>
    </div>
   </section>
   <div className={premium.toolbar}>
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
     {i===1&&<span className={premium.planBadge}>{toolPassUiText(lang,"♛ 热门推荐","♛ Most popular")}</span>}
     <h2 className={premium.planDuration}>{i===0&&zh?"7 天体验":[c.week,c.month,c.quarter,c.year][i]}</h2>
     <strong className={premium.planPrice}>{currency==="CNY"?"¥":"$"}{offer.price}</strong>
     <p className={premium.planDesc}>{[toolPassUiText(lang,"短期使用 · 轻松上手","Try it for a week"),toolPassUiText(lang,"畅享全站工具","Access all tools"),toolPassUiText(lang,"更优惠 · 更省心","Even better value"),toolPassUiText(lang,"长期使用 · 超值之选","Ideal for long-term use")][i]}</p>
     <button type="button" onClick={()=>openOffer(offer)} className={premium.planBuy+" "+(i===1?premium.planBuyFeatured:"")}>{zh?"立即购买":c.buy}</button>
    </section>)}
   </div>
   <div className={premium.subFooter}>
    <span><b>∞</b>{toolPassUiText(lang,"100+ 实用工具随心用","100+ practical tools")}</span>
    <span><b>⟳</b>{toolPassUiText(lang,"新增工具持续更新","New tools always included")}</span>
    <span><b>ϟ</b>{toolPassUiText(lang,"即买即用 · 高效省心","Instant access after verified purchase")}</span>
   </div>
   <section className={premium.compare} aria-label={COMPARE[(lang in COMPARE?lang:"en") as Language].heading}>
    <h2>{COMPARE[(lang in COMPARE?lang:"en") as Language].heading}</h2>
    <table><thead><tr><th scope="col"></th><th scope="col">{COMPARE[(lang in COMPARE?lang:"en") as Language].freeCol}</th><th scope="col">{COMPARE[(lang in COMPARE?lang:"en") as Language].passCol}</th></tr></thead>
    <tbody>{COMPARE[(lang in COMPARE?lang:"en") as Language].rows.map(row=><tr key={row[0]}><th scope="row">{row[0]}</th><td>{row[1]}</td><td>{row[2]}</td></tr>)}</tbody></table>
   </section>
   <section className={premium.compare} aria-label={MARKET_COMPARE[(lang in MARKET_COMPARE?lang:"en") as Language].heading}>
    <h2>{MARKET_COMPARE[(lang in MARKET_COMPARE?lang:"en") as Language].heading}</h2>
    <p><strong>{MARKET_COMPARE[(lang in MARKET_COMPARE?lang:"en") as Language].anchor}</strong></p>
    <table><thead><tr><th scope="col">{MARKET_COMPARE[(lang in MARKET_COMPARE?lang:"en") as Language].taskCol}</th><th scope="col">{MARKET_COMPARE[(lang in MARKET_COMPARE?lang:"en") as Language].elsewhereCol}</th><th scope="col">{MARKET_COMPARE[(lang in MARKET_COMPARE?lang:"en") as Language].lingxiCol}</th></tr></thead>
    <tbody>{[...MARKET_COMPARE[(lang in MARKET_COMPARE?lang:"en") as Language].rows,MARKET_COMPARE[(lang in MARKET_COMPARE?lang:"en") as Language].total].map(row=><tr key={row[0]}><th scope="row">{row[0]}</th><td>{row[1]}</td><td>{row[2]}</td></tr>)}</tbody></table>
    <p>{MARKET_COMPARE[(lang in MARKET_COMPARE?lang:"en") as Language].footnote} {COMPARE_SOURCES.map(src=><span key={src.label}><a href={src.url} target="_blank" rel="noopener noreferrer">{src.label}</a>{" · "}</span>)}</p>
   </section>
  </div>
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
    <p className={premium.lowerFootnote}>{toolPassUiText(lang,"充值、消费和开通记录都可以在账户里查到。","Top-ups, spending and pass records are all in your account.")}</p>
   </div>
   <section className={premium.lowerCard}>
    <h3><LxText zh="购买与使用说明" en="Purchase and use" ja="購入と利用" ko="구매 및 이용 안내" fr="Achat et utilisation" de="Kauf und Nutzung" es="Compra y uso" pt="Compra e utilização" ar="الشراء والاستخدام"/></h3>
    <p className={premium.lowerFootnote}><LxText zh="充值成功后余额会到账，购买成功后工具包马上开通。期限和价格以你的订单为准。" en="A completed top-up adds to your balance. ToolPass starts right after purchase; your order shows the term and price."/></p>
    <p className={premium.lowerFootnote}>{c.scope}</p>
   </section>
  </section>
  <h2 className={premium.sectionHeading}><LxText zh="开通流程" en="How to activate" ja="利用開始の流れ" ko="활성화 절차" fr="Étapes d’activation" de="Aktivierung" es="Cómo activar" pt="Como ativar" ar="خطوات التفعيل"/></h2>
  <ol className={premium.steps}>
   <li><span aria-hidden="true">01</span><div><h3><LxText zh="选择方案" en="Choose a plan" ja="プランを選ぶ" ko="요금제 선택" fr="Choisir un forfait" de="Pass auswählen" es="Elegir un plan" pt="Escolher um plano" ar="اختر خطة"/></h3><p><LxText zh="确认使用周期和计价币种。" en="Choose the term and billing currency." ja="利用期間と請求通貨を選びます。" ko="이용 기간과 결제 통화를 선택하세요." fr="Choisissez la durée et la devise de facturation." de="Laufzeit und Abrechnungswährung auswählen." es="Elige la duración y la moneda de pago." pt="Escolha a duração e a moeda de pagamento." ar="اختر المدة وعملة الفوترة."/></p></div></li>
   <li><span aria-hidden="true">02</span><div><h3><LxText zh="确认订单" en="Confirm the order" ja="注文を確認" ko="주문 확인" fr="Confirmer la commande" de="Bestellung bestätigen" es="Confirmar el pedido" pt="Confirmar a encomenda" ar="أكد الطلب"/></h3><p><LxText zh="微信、支付宝或 PayPal 直接支付开通，无须先充值；也可用账户余额。" en="Pay directly with WeChat, Alipay or PayPal — no top-up needed first. Wallet balance also works." ja="使える支払方法を選び、必要に応じてチャージします。" ko="결제 수단을 선택하고 필요한 경우 잔액을 충전하세요." fr="Sélectionnez un moyen de paiement disponible ou rechargez le solde." de="Verfügbare Zahlungsart wählen oder bei Bedarf aufladen." es="Elige un medio de pago disponible o recarga el saldo." pt="Escolha um meio de pagamento disponível ou carregue o saldo." ar="اختر طريقة دفع متاحة أو اشحن الرصيد عند الحاجة."/></p></div></li>
   <li><span aria-hidden="true">03</span><div><h3><LxText zh="权益激活" en="Activate access" ja="利用権を有効化" ko="이용권 활성화" fr="Activer l’accès" de="Zugang aktivieren" es="Activar el acceso" pt="Ativar o acesso" ar="فعّل الوصول"/></h3><p><LxText zh="购买确认后，返回工具继续使用。" en="Return to the tools once purchase is confirmed." ja="購入確認後、ツールに戻って利用できます。" ko="구매가 확인되면 도구로 돌아가세요." fr="Retrouvez vos outils une fois l’achat confirmé." de="Nach der Kaufbestätigung zu den Werkzeugen zurückkehren." es="Vuelve a las herramientas cuando se confirme la compra." pt="Volte às ferramentas após a confirmação da compra." ar="عد إلى الأدوات بعد تأكيد الشراء."/></p></div></li>
  </ol>
  <section className={premium.lowerPanels} aria-label={toolPassUiText(lang,"使用帮助与公告","Help and announcements")}>
   <section className={premium.lowerCard}>
    <h2><LxText zh="常见问题" en="Frequently asked questions" ja="よくある質問" ko="자주 묻는 질문" fr="Questions fréquentes" de="Häufige Fragen" es="Preguntas frecuentes" pt="Perguntas frequentes" ar="الأسئلة الشائعة"/></h2>
    <dl className={premium.faq}>
     <div><dt><LxText zh="充值后是否已开通工具包？" en="Does a top-up activate ToolPass?" ja="チャージだけでToolPassは有効になりますか？" ko="충전하면 ToolPass가 활성화되나요?" fr="Une recharge active-t-elle ToolPass ?" de="Aktiviert eine Aufladung den ToolPass?" es="¿Una recarga activa ToolPass?" pt="Uma recarga ativa o ToolPass?" ar="هل يؤدي شحن الرصيد إلى تفعيل الباقة؟"/></dt><dd><LxText zh="需要完成工具包购买，系统确认后会激活对应权益。" en="Complete your ToolPass purchase to activate the membership." ja="ToolPassの購入を完了すると利用権が有効になります。" ko="ToolPass 구매를 완료하면 이용권이 활성화됩니다." fr="L’abonnement s’active une fois l’achat ToolPass terminé." de="Der ToolPass wird nach abgeschlossenem Kauf aktiviert." es="Completa la compra de ToolPass para activar la membresía." pt="Conclua a compra do ToolPass para ativar a licença." ar="أكمل شراء الباقة لتفعيل العضوية."/></dd></div>
     <div><dt><LxText zh="如何查看剩余会员时间？" en="Where can I check my remaining time?" ja="残りの利用期間はどこで確認できますか？" ko="남은 이용 기간은 어디서 확인하나요?" fr="Où consulter la durée restante ?" de="Wo sehe ich die verbleibende Laufzeit?" es="¿Dónde consulto el tiempo restante?" pt="Onde consulto o tempo restante?" ar="أين يمكنني معرفة المدة المتبقية؟"/></dt><dd><Link href="/account"><LxText zh="在账户内查看实际权益和有效期。" en="See your current membership and expiration date in your account." ja="アカウントで利用権と有効期限を確認できます。" ko="계정에서 이용권과 만료일을 확인하세요." fr="Consultez votre abonnement et sa date d’expiration dans votre compte." de="Laufzeit und Ablaufdatum stehen in Ihrem Konto." es="Consulta tu membresía y fecha de vencimiento en tu cuenta." pt="Consulte a licença e a data de expiração na sua conta." ar="راجع العضوية وتاريخ انتهائها في حسابك."/></Link></dd></div>
    <div><dt><LxText zh="会不会自动续费？" en="Does it auto-renew?" ja="自動更新されますか？" ko="자동 갱신되나요?" fr="Renouvellement automatique ?" de="Automatische Verlängerung?" es="¿Se renueva automáticamente?" pt="Renova automaticamente?" ar="هل يتجدد تلقائياً؟"/></dt><dd><LxText zh="不会。到期不扣款，想继续再买一次，时长可以叠加。" en="No. Nothing is charged at expiry. Buy again to extend; durations stack." ja="されません。期限で課金はなく、再購入で延長できます。" ko="아니요. 만료 시 과금되지 않으며 재구매하면 기간이 누적됩니다." fr="Non. Aucun débit à l'expiration ; rachetez pour prolonger, les durées se cumulent." de="Nein. Keine Abbuchung bei Ablauf; erneuter Kauf verlängert die Laufzeit." es="No. No se cobra al vencer; compra de nuevo para ampliar, las duraciones se suman." pt="Não. Nada é cobrado ao expirar; compre de novo para prolongar, as durações acumulam." ar="لا. لا يُخصم شيء عند الانتهاء؛ اشترِ مجدداً للتمديد وتتراكم المدد."/></dd></div>
     <div><dt><LxText zh="可以退款吗？" en="Can I get a refund?" ja="返金できますか？" ko="환불이 가능한가요?" fr="Remboursement possible ?" de="Rückerstattung möglich?" es="¿Puedo pedir un reembolso?" pt="Posso pedir reembolso?" ar="هل يمكن استرداد المبلغ؟"/></dt><dd><LxText zh="未消耗的充值本金可申请退回原支付方式；重复扣款或权益未到账请联系客服。" en="Unused top-up principal can be returned to the original payment method. For duplicate charges or missing access, contact support." ja="未使用のチャージ本金は元の支払方法へ返金申請できます。重複請求や利用権未反映はサポートへ。" ko="미사용 충전 원금은 원래 결제 수단으로 환불 신청할 수 있습니다. 중복 결제나 이용권 미반영은 고객지원에 문의하세요." fr="Le solde non utilisé peut être remboursé sur le moyen d'origine. Pour un double débit ou un accès manquant, contactez le support." de="Nicht verbrauchtes Guthaben kann auf die ursprüngliche Zahlungsart zurückerstattet werden. Bei Doppelabbuchung oder fehlendem Zugang hilft der Support." es="El saldo no usado puede devolverse al medio de pago original. Para cargos duplicados o acceso no activado, contacta con soporte." pt="O saldo não usado pode voltar ao meio de pagamento original. Para cobrança duplicada ou acesso não ativado, fale com o suporte." ar="يمكن إعادة الرصيد غير المستخدم إلى طريقة الدفع الأصلية. للخصم المكرر أو عدم تفعيل الوصول تواصل مع الدعم."/> <Link href="/refunds"><LxText zh="查看退款说明" en="Refund policy" ja="返金ポリシー" ko="환불 정책" fr="Politique de remboursement" de="Rückerstattungsrichtlinie" es="Política de reembolsos" pt="Política de reembolso" ar="سياسة الاسترداد"/></Link></dd></div>
     <div><dt><LxText zh="需要发票怎么办？" en="How do I get an invoice or receipt?" ja="領収書が必要な場合は？" ko="영수증이 필요하면?" fr="Besoin d'une facture ?" de="Rechnung benötigt?" es="¿Necesitas factura?" pt="Precisa de fatura?" ar="تحتاج إلى فاتورة؟"/></dt><dd><LxText zh="请把订单号发到 support@lingxifield.com，客服会协助处理。" en="Email your order number to support@lingxifield.com and support will help." ja="注文番号を support@lingxifield.com へ送ってください。" ko="주문 번호를 support@lingxifield.com 으로 보내주세요." fr="Envoyez votre numéro de commande à support@lingxifield.com." de="Senden Sie Ihre Bestellnummer an support@lingxifield.com." es="Envía tu número de pedido a support@lingxifield.com." pt="Envie o número do pedido para support@lingxifield.com." ar="أرسل رقم الطلب إلى support@lingxifield.com."/></dd></div>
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
