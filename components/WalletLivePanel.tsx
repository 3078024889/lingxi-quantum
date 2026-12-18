"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import LxText from "@/components/LxText";
import WalletLedgerPanel from "@/components/WalletLedgerPanel";
import {BALANCE_TOPUP_AMOUNTS,customTopupAmount,MIN_CUSTOM_TOPUP,MAX_CUSTOM_TOPUP} from "@/lib/balance-topups";
import {allToolsPassOffer,type AllToolsPassSku} from "@/lib/tools/commerce/all-tools-pass";
import {detectMiniPaymentContext,openMiniWechatTopup} from "@/lib/mini/payment-client";

type Currency="CNY"|"USD";
type Balance={availableMinor:number;refundableMinor:number;refundHoldMinor:number};
type Withdrawal={id:string;currency:string;amount_minor:number;created_at:string;normalized_status:string};
type Summary={balances:Record<Currency,Balance>;withdrawals:Withdrawal[]};
type State={status:"loading"|"login"|"error"|"ready";summary?:Summary};
const money=(currency:Currency,amount:number)=>{
 if(!Number.isSafeInteger(amount))return "—";
 return new Intl.NumberFormat(currency==="CNY"?"zh-CN":"en-US",{style:"currency",currency}).format(amount/100);
};
function validBalance(value:unknown):value is Balance{
 if(!value||typeof value!=="object")return false;
 const b=value as Partial<Balance>;
 return [b.availableMinor,b.refundableMinor,b.refundHoldMinor].every(n=>typeof n==="number"&&Number.isSafeInteger(n));
}
function validSummary(value:unknown):value is Summary{
 if(!value||typeof value!=="object")return false;
 const v=value as Partial<Summary>;
 return !!v.balances&&validBalance(v.balances.CNY)&&validBalance(v.balances.USD)&&Array.isArray(v.withdrawals);
}
export default function WalletLivePanel(){
 const [data,setData]=useState<State>({status:"loading"});
 const [pass,setPass]=useState<AllToolsPassSku|null>(null);
 const [tab,setTab]=useState<"ledger"|"withdrawals">("ledger");
 const [providers,setProviders]=useState<{wechat:boolean;alipay:boolean;paypal:boolean;cnyBalanceTopupReady:boolean;usdBalanceTopupReady:boolean}|null>(null);
 const [topupCurrency,setTopupCurrency]=useState<Currency>("CNY");
 const [customAmount,setCustomAmount]=useState("");
 const [presetAmount,setPresetAmount]=useState<number|null>(null);
 const [miniContext,setMiniContext]=useState(false);
 const [miniCnyReady,setMiniCnyReady]=useState(false);
 const [miniTopupError,setMiniTopupError]=useState("");
 const [usdWalletCopied,setUsdWalletCopied]=useState(false);
 useEffect(()=>{
  const params = new URLSearchParams(window.location.search);
  setPass(allToolsPassOffer(params.get("pass")||"")?.sku??null);
  if(params.get("currency")==="USD")setTopupCurrency("USD");
 },[]);
 useEffect(()=>{
  let active=true;
  void detectMiniPaymentContext().then(async mini=>{
   if(!active)return;
   setMiniContext(mini);
   if(!mini)return;
   try{
    const response=await fetch("/api/wechat/mini/cny-topup/availability",{cache:"no-store",credentials:"same-origin"});
    const result=await response.json();
    if(active)setMiniCnyReady(response.ok&&result.enabled===true);
   }catch{if(active)setMiniCnyReady(false);}
  }).catch(()=>{if(active)setMiniContext(false);});
  return()=>{active=false;};
 },[]);
 useEffect(()=>{
  const controller=new AbortController();
  const load=async()=>{
   try{
    const response=await fetch("/api/money/summary",{
     method:"GET",cache:"no-store",credentials:"same-origin",signal:controller.signal,
     headers:{"Accept":"application/json"}
    });
    if(response.status===401){setData({status:"login"});return;}
    if(!response.ok)throw Error("MONEY_SUMMARY_UNAVAILABLE");
    const result:unknown=await response.json();
    if(!validSummary(result))throw Error("INVALID_BALANCE_SNAPSHOT");
    setData({status:"ready",summary:result});
   }catch{
    if(!controller.signal.aborted)setData({status:"error"});
   }
  };
  const loadProviders=async()=>{
   try{
    const response=await fetch("/api/pay/providers",{cache:"no-store",credentials:"same-origin",signal:controller.signal});
    if(!response.ok)return;
    const p=await response.json();
    if(!controller.signal.aborted)setProviders({wechat:p.wechat===true,alipay:p.alipay===true,paypal:p.paypal===true,cnyBalanceTopupReady:p.cnyBalanceTopupReady===true,usdBalanceTopupReady:p.usdBalanceTopupReady===true});
   }catch{}
  };
  const onVisible=()=>{if(miniContext&&document.visibilityState==="visible")void load();};
  void load();void loadProviders();
  document.addEventListener("visibilitychange",onVisible);
  return()=>{document.removeEventListener("visibilitychange",onVisible);controller.abort();};
 },[miniContext]);
 const walletQuery=new URLSearchParams({currency:topupCurrency});
 if(pass)walletQuery.set("pass",pass);
 const walletPath="/ai-wallet?"+walletQuery;
 const browserWalletUrl="https://lingxifield.com"+walletPath+"#wallet-topup";
 const resumePath=pass?"/tools/pass?"+new URLSearchParams({currency:topupCurrency,resume:pass}):walletPath;
 if(data.status==="loading")return <div role="status" aria-live="polite" className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-8">
  <LxText zh="正在安全读取账户余额…" en="Loading your secure account balance…"/>
 </div>;
 if(data.status==="login")return <div className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-8">
  <p><LxText zh="登录后查看真实余额与账本记录。" en="Sign in to view your real balance and ledger."/></p>
  <Link href={"/account?next="+encodeURIComponent(walletPath)} className="mt-5 inline-flex rounded-lg bg-[var(--lx-ink)] px-5 py-3 text-sm text-[var(--lx-bg)]">
   <LxText zh="登录账户" en="Sign in"/>
  </Link>
 </div>;
 if(data.status!=="ready"||!data.summary)return <section role="alert" className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-8">
  <p><LxText zh="余额账本暂时无法读取。为防止显示错误金额，当前不展示任何余额。" en="The balance service is unavailable. No unverified amount will be shown."/></p>
  <button type="button" onClick={()=>window.location.reload()} className="mt-4 rounded-xl border px-4 py-2">
   <LxText zh="重新读取" en="Retry"/>
  </button>
  <Link href="/account/orders" className="ml-4 underline"><LxText zh="订单记录" en="Orders"/></Link>
 </section>;
 const {balances,withdrawals}=data.summary;
 const pendingOffer=pass?allToolsPassOffer(pass):null;
 const orderMinor=pendingOffer?pendingOffer.price*100:0;
 const walletMinor=balances[topupCurrency].availableMinor;
 const shortfallMinor=Math.max(0,orderMinor-walletMinor);
 const suggestedTopup=(shortfallMinor/100).toFixed(2);
 const canUseSuggestedTopup=shortfallMinor>0&&customTopupAmount(suggestedTopup)!==null;
 const topupPayReady=topupCurrency==="CNY"?(miniContext?miniCnyReady:providers?.cnyBalanceTopupReady===true):providers?.usdBalanceTopupReady===true;
 const customValue=customTopupAmount(customAmount.trim());
 const customValueText=customValue===null?"":Number.isInteger(customValue)?String(customValue):customValue.toFixed(2);
 const topupSymbol=topupCurrency==="CNY"?"¥":"$";
 const topupHref=(productId:string)=>{
  const route=topupCurrency==="USD"?"/checkout-usd?":"/checkout?";
  return route+new URLSearchParams({productId,redirect:resumePath});
 };
 const topupSkuPrefix=topupCurrency==="USD"?"sasi-usd-balance-":"sasi-balance-";
 const customSkuPrefix=topupCurrency==="USD"?"sasi-usd-balance-custom-":"sasi-balance-custom-";
 const chargeAmount=presetAmount===null?customValueText:String(presetAmount);
 const destination=topupHref(presetAmount===null?customSkuPrefix+chargeAmount:topupSkuPrefix+presetAmount);
 const canContinue=topupPayReady&&chargeAmount!=="";
 const paymentNames=topupCurrency==="USD"?(providers?.paypal?["PayPal"]:[]):
  miniContext?(miniCnyReady?["WeChat Pay"]:[]):
   [providers?.wechat?"WeChat Pay":"",providers?.alipay?"Alipay":""].filter(Boolean);
 const openMiniCnyTopup=async(amount:string)=>{
  setMiniTopupError("");
  const opened=await openMiniWechatTopup(amount);
  if(!opened)setMiniTopupError("未能打开小程序人民币充值页，请返回小程序首页后重试。");
 };
 return <div className="lx26-wallet">
  <section className="lx26-wallet-overview">
   <h2 className="lx26-section-title"><LxText zh="资产总览" en="Balance overview" ja="資産概要" ko="잔액 개요" fr="Vue d'ensemble" de="Guthabenübersicht" es="Resumen de saldo" pt="Resumo do saldo" ar="نظرة عامة"/></h2>
   <div className="lx26-balance-grid">
    {(["CNY","USD"] as const).map(currency=>{
      const b=balances[currency];
      return <section key={currency} className={"lx26-balance-card "+(currency==="CNY"?"is-cny":"is-usd")} aria-label={currency}>
       <div className="lx26-balance-primary">
        <span className="lx26-currency-symbol" aria-hidden="true">{currency==="CNY"?"¥":"$"}</span>
        <span><small>{currency==="CNY"?<LxText zh="人民币余额" en="CNY balance"/>:<LxText zh="美元余额" en="USD balance"/>}</small><strong>{money(currency,b.availableMinor)}</strong></span>
       </div>
       <div className="lx26-balance-metrics">
        <span><small><LxText zh="可退金额" en="Refundable"/></small><b>{money(currency,b.refundableMinor)}</b></span>
        <span><small><LxText zh="退款占用" en="Refund hold"/></small><b>{money(currency,b.refundHoldMinor)}</b></span>
       </div>
      </section>;
    })}
   </div>
  </section>
  <section className="lx26-wallet-topup">
   <div id="wallet-topup" className="lx26-topup-selector">
    {pendingOffer&&<section className="mb-4 space-y-3 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-4" aria-label="ToolPass">
     <h2 className="font-semibold">ToolPass · {pendingOffer.days} <LxText zh="天" en="days"/></h2>
     <dl className="grid grid-cols-3 gap-2 text-sm">
      <div><dt><LxText zh="订单金额" en="Order total"/></dt><dd className="font-bold" dir="ltr">{money(topupCurrency,orderMinor)}</dd></div>
      <div><dt><LxText zh="可用余额" en="Available balance"/></dt><dd className="font-bold" dir="ltr">{money(topupCurrency,walletMinor)}</dd></div>
      <div><dt><LxText zh="还需充值" en="Shortfall"/></dt><dd className="font-bold" dir="ltr">{money(topupCurrency,shortfallMinor)}</dd></div>
     </dl>
     <div className="flex flex-wrap gap-4">
      {canUseSuggestedTopup&&<button type="button" className="min-h-11 underline" onClick={()=>{setPresetAmount(null);setCustomAmount(suggestedTopup);}}>
       <LxText zh="填入差额" en="Enter shortfall"/>
      </button>}
      <Link className="inline-flex min-h-11 items-center underline" href={resumePath}><LxText zh="返回工具包订单" en="Return to ToolPass order"/></Link>
     </div>
     <p className="text-sm"><LxText zh="到账后请返回订单并确认开通。" en="After funds arrive, return to the order and confirm purchase."/></p>
    </section>}
    <h2 className="lx26-section-title"><LxText zh="余额充值" en="Top up balance" ja="残高チャージ" ko="잔액 충전" fr="Recharger le solde" de="Guthaben aufladen" es="Recargar saldo" pt="Recarregar saldo" ar="شحن الرصيد"/></h2>
    <p><LxText zh="选择币种和充值金额" en="Choose a currency and amount" ja="通貨と金額を選択" ko="통화와 금액 선택" fr="Choisissez une devise et un montant" de="Währung und Betrag wählen" es="Elige moneda e importe" pt="Escolha a moeda e o valor" ar="اختر العملة والمبلغ"/></p>
    <div className="lx26-topup-currency" role="tablist" aria-label="Top-up currency">
     <button type="button" role="tab" aria-selected={topupCurrency==="CNY"} className={topupCurrency==="CNY"?"is-active":""} onClick={()=>{setTopupCurrency("CNY");setCustomAmount("");setPresetAmount(null);}}><LxText zh="人民币 CNY" en="Chinese yuan · CNY" ja="人民元 · CNY" ko="중국 위안 · CNY" fr="Yuan chinois · CNY" de="Chinesischer Yuan · CNY" es="Yuan chino · CNY" pt="Yuan chinês · CNY" ar="اليوان الصيني · CNY"/></button>
     <button type="button" role="tab" aria-selected={topupCurrency==="USD"} className={topupCurrency==="USD"?"is-active":""} onClick={()=>{setTopupCurrency("USD");setCustomAmount("");setPresetAmount(null);}}><LxText zh="美元 USD" en="US dollar · USD" ja="米ドル · USD" ko="미국 달러 · USD" fr="Dollar américain · USD" de="US-Dollar · USD" es="Dólar estadounidense · USD" pt="Dólar americano · USD" ar="الدولار الأمريكي · USD"/></button>
    </div>
    <h3 className="lx-wallet-field-title"><LxText zh="充值金额" en="Top-up amount" ja="チャージ金額" ko="충전 금액" fr="Montant de la recharge" de="Aufladebetrag" es="Importe de recarga" pt="Valor da recarga" ar="مبلغ الشحن"/></h3>
    <div className="lx26-topup-amounts">
     {BALANCE_TOPUP_AMOUNTS.map(amount=><button key={amount} type="button"
      aria-pressed={presetAmount===amount} disabled={!topupPayReady} className="lx26-topup-choice"
      onClick={()=>{setPresetAmount(amount);setCustomAmount(String(amount));setMiniTopupError("");}}>
      {topupSymbol}{amount}
     </button>)}
    </div>
    <div className="lx26-topup-custom">
     <label htmlFor="wallet-custom-amount"><LxText zh="自定义金额" en="Custom amount" ja="任意金額" ko="직접 입력" fr="Montant personnalisé" de="Eigener Betrag" es="Importe personalizado" pt="Valor personalizado" ar="مبلغ مخصص"/></label>
     <div className="lx26-topup-custom-row">
      <span aria-hidden="true">{topupSymbol}</span>
      <input id="wallet-custom-amount" data-testid="wallet-custom-amount-input" type="text" inputMode="decimal" autoComplete="off" maxLength={8}
       value={customAmount} onChange={event=>{setPresetAmount(null);setCustomAmount(event.target.value);setMiniTopupError("");}}
       aria-invalid={customAmount!==""&&customValue===null} placeholder="0.00" aria-describedby="wallet-custom-hint"/>
     </div>
     <p id="wallet-custom-hint"><LxText zh={"金额范围为 "+MIN_CUSTOM_TOPUP.toFixed(2)+"–"+MAX_CUSTOM_TOPUP.toLocaleString("en-US")+"，最多两位小数。"} en="Amount range 0.01–10,000, up to two decimal places." ja="0.01～10,000、小数第2位まで。" ko="0.01~10,000, 소수점 둘째 자리까지." fr="De 0,01 à 10 000, deux décimales maximum." de="0,01 bis 10.000, maximal zwei Nachkommastellen." es="De 0,01 a 10.000, hasta dos decimales." pt="De 0,01 a 10.000, até duas casas decimais." ar="من 0.01 إلى 10,000 وبحد أقصى منزلتين عشريتين."/></p>
    </div>
    {topupPayReady&&paymentNames.length>0&&<p className="lx26-topup-provider">
     <LxText zh="可用支付方式" en="Available payment methods" ja="利用可能な支払い方法" ko="사용 가능한 결제 수단" fr="Moyens de paiement disponibles" de="Verfügbare Zahlungsmethoden" es="Métodos de pago disponibles" pt="Métodos de pagamento disponíveis" ar="طرق الدفع المتاحة"/> · {paymentNames.map((name,index)=><span key={name}>{index>0?" / ":""}{name==="WeChat Pay"?<LxText zh="微信支付" en={name}/>:name==="Alipay"?<LxText zh="支付宝" en={name}/>:name}</span>)}
    </p>}
    {canContinue&&!(miniContext&&topupCurrency==="CNY")
      ?<Link data-testid="wallet-custom-topup" href={destination} className="lx26-topup-custom-action">
        <LxText zh="继续充值" en="Continue" ja="チャージへ進む" ko="충전 계속" fr="Continuer" de="Weiter" es="Continuar" pt="Continuar" ar="متابعة"/>
       </Link>
      :<button data-testid="wallet-custom-topup" type="button" disabled={!canContinue} className="lx26-topup-custom-action"
        onClick={()=>void openMiniCnyTopup(chargeAmount)}>
        <LxText zh="继续充值" en="Continue" ja="チャージへ進む" ko="충전 계속" fr="Continuer" de="Weiter" es="Continuar" pt="Continuar" ar="متابعة"/>
       </button>}
    {miniContext&&topupCurrency==="USD"&&topupPayReady&&<p className="lx26-topup-provider">
     <LxText zh="微信内打不开 PayPal 时，可以复制官网链接，在手机浏览器继续。" en="If PayPal does not open in WeChat, copy the website link and continue in your phone browser."/>
     {" "}<button type="button" className="underline" onClick={async()=>{
      try{await navigator.clipboard.writeText(browserWalletUrl);setUsdWalletCopied(true);}
      catch{setUsdWalletCopied(false);}
     }}>{usdWalletCopied?<LxText zh="已复制" en="Copied"/>:<LxText zh="复制官网链接" en="Copy website link"/>}</button>
     <span className="block select-all break-all">{browserWalletUrl}</span>
    </p>}
    {miniTopupError&&<p role="alert" className="lx26-topup-unavailable">{miniTopupError}</p>}
    {!topupPayReady&&<p role="status" className="lx26-topup-unavailable"><LxText zh={topupCurrency==="CNY"?(miniContext?"小程序人民币充值暂未开放，请稍后再试。":"人民币支付暂不可用，请稍后再试。"):"美元 PayPal 充值暂不可用，请稍后再试。"} en={topupCurrency==="CNY"?"CNY payment is temporarily unavailable.":"USD PayPal top-ups are temporarily unavailable."} ja={topupCurrency==="CNY"?"人民元決済は一時的に利用できません。":"USDのPayPalチャージは一時的に利用できません。"} ko={topupCurrency==="CNY"?"CNY 결제를 일시적으로 사용할 수 없습니다.":"USD PayPal 충전을 일시적으로 사용할 수 없습니다."} fr={topupCurrency==="CNY"?"Le paiement CNY est temporairement indisponible.":"Les recharges USD via PayPal sont temporairement indisponibles."} de={topupCurrency==="CNY"?"CNY-Zahlung ist vorübergehend nicht verfügbar.":"USD-Aufladungen über PayPal sind vorübergehend nicht verfügbar."} es={topupCurrency==="CNY"?"El pago en CNY no está disponible temporalmente.":"Las recargas USD con PayPal no están disponibles temporalmente."} pt={topupCurrency==="CNY"?"O pagamento em CNY está temporariamente indisponível.":"As recargas USD via PayPal estão temporariamente indisponíveis."} ar={topupCurrency==="CNY"?"الدفع بعملة CNY غير متاح مؤقتًا.":"شحن USD عبر PayPal غير متاح مؤقتًا."}/></p>}
   </div>
   <div className="lx26-wallet-quicklinks">
    <h2 className="lx26-section-title"><LxText zh="账户服务" en="Account services" ja="アカウントサービス" ko="계정 서비스" fr="Services du compte" de="Kontodienste" es="Servicios de cuenta" pt="Serviços da conta" ar="خدمات الحساب"/></h2>
    <nav className="lx-wallet-service-links" aria-label="Account services">
     <Link href="/account/orders"><LxText zh="订单与使用记录" en="Orders & history"/><span aria-hidden="true">›</span></Link>
     <Link href="/account/withdrawals"><LxText zh="退款与提现" en="Refunds & withdrawals"/><span aria-hidden="true">›</span></Link>
     <Link href="/account/support"><LxText zh="处理进度" en="Support progress"/><span aria-hidden="true">›</span></Link>
    </nav>
    <div className="lx-wallet-service-copy">
     <section className="lx-wallet-pass-card">
      <h3><LxText zh="购买工具包？" en="Buying ToolPass?" ja="ツールパスを購入しますか？" ko="ToolPass를 구매하시겠어요?" fr="Acheter ToolPass ?" de="ToolPass kaufen?" es="¿Quieres comprar ToolPass?" pt="Quer comprar o ToolPass?" ar="هل تريد شراء باقة الأدوات؟"/></h3>
      <p><LxText zh="先选择会员方案，余额不足时按实际差额和规则充值。到账后返回原订单确认购买。" en="Choose a plan first. If you need more funds, top up the difference and return to your order to confirm the purchase."/></p>
      <Link href={pendingOffer?resumePath:"/tools/pass?currency="+topupCurrency}><LxText zh={pendingOffer?"返回工具包订单":"选择工具包"} en={pendingOffer?"Return to ToolPass order":"Choose a ToolPass plan"}/> <span aria-hidden="true">→</span></Link>
     </section>
     <section>
      <h3><LxText zh="充值与会员开通" en="Top-ups and membership" ja="チャージと利用権" ko="충전 및 이용권" fr="Recharges et abonnement" de="Aufladung und Mitgliedschaft" es="Recargas y membresía" pt="Recargas e licença" ar="الشحن والعضوية"/></h3>
      <p><LxText zh="充值成功后余额会到账。工具包权益在购买成功后激活。" en="A completed top-up credits your wallet. ToolPass activates after a successful purchase." ja="チャージが完了すると残高に反映されます。ToolPassは購入後に有効になります。" ko="충전 완료 후 잔액에 반영되며, ToolPass는 구매 후 활성화됩니다." fr="La recharge alimente votre solde. ToolPass s’active après l’achat." de="Die Aufladung wird dem Guthaben gutgeschrieben. ToolPass wird nach dem Kauf aktiviert." es="La recarga se abona al saldo. ToolPass se activa tras la compra." pt="A recarga é creditada no saldo. O ToolPass é ativado após a compra." ar="يُضاف الشحن إلى رصيدك وتُفعّل الباقة بعد إتمام الشراء."/></p>
     </section>
     <section>
      <h3><LxText zh="到账与退款" en="Payments and refunds" ja="入金と返金" ko="입금 및 환불" fr="Paiements et remboursements" de="Zahlungen und Erstattungen" es="Pagos y reembolsos" pt="Pagamentos e reembolsos" ar="المدفوعات والاسترداد"/></h3>
      <p><LxText zh="如需查询到账或退款进度，请在订单记录中保留订单号，联系账户支持。" en="To follow up on a payment or refund, keep the order number from your history and contact account support."/></p>
     </section>
    </div>
   </div>
  </section>
  <section className="lx26-wallet-history" data-testid="wallet-history-panel">
   <div className="lx26-wallet-history-tabs" role="tablist" aria-label="Wallet history">
    <button type="button" role="tab" aria-selected={tab==="ledger"} className={tab==="ledger"?"is-active":""} onClick={()=>setTab("ledger")}><LxText zh="资金记录" en="Funds activity"/></button>
    <button type="button" role="tab" aria-selected={tab==="withdrawals"} className={tab==="withdrawals"?"is-active":""} onClick={()=>setTab("withdrawals")}><LxText zh="退款与提现" en="Refunds & withdrawals"/></button>
   </div>
   {tab==="ledger"?<div role="tabpanel" className="lx26-wallet-ledgers lx26-wallet-ledgers-single"><WalletLedgerPanel showCurrencyTabs/></div>:
    <div role="tabpanel" className="lx26-wallet-withdrawals">
      {withdrawals.length?withdrawals.map(r=><div className="lx26-withdrawal-row" key={r.id}><span><strong>{money(r.currency==="USD"?"USD":"CNY",Number(r.amount_minor))}</strong><small>{new Date(r.created_at).toLocaleDateString()}</small></span><span>{String(r.normalized_status||"—")}</span></div>):
       <div className="lx26-wallet-empty"><span aria-hidden="true">▤</span><h3><LxText zh="暂无记录" en="No records yet"/></h3><p><LxText zh="当前暂无退款或提现记录。" en="No refunds or withdrawals recorded."/></p></div>}
    </div>}
  </section>
 </div>;
}
