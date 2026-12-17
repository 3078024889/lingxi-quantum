"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {useParams} from "next/navigation";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import {sasiSoftwareUiText} from "@/lib/sasi-software/ui-copy";
import {usePreferredCurrency} from "@/components/CurrencyPreferenceProvider";
import styles from "./SasiMarketplaceProductDetail.module.css";
import PaypalRegionNotice from "./PaypalRegionNotice";
type Product={id:string;name:string;nameEn:string;priceRmb:number;priceUsd:number;note:string;noteEn:string;};
type Photo={id:string;kind:string;url:string};
const EXCERPT_LIMIT=320;
const COPERNICUS_LISTINGS=new Set([
 "57bc041c-0c40-495f-b827-3173637ac1b1",
 "0e5966a2-6d21-46c2-87e5-bdd7b135ed9c",
]);
const copernicusMarketCopy:Record<LingxiLang,{note:string;link:string}>={
 zh:{note:"哥白尼 SI 也已在 MetaTrader 5 的 MQL5 市场上线。软件面板支持九种语言。",link:"在 MQL5 查看哥白尼 SI"},
 en:{note:"Copernicus SI is also listed on the MQL5 Market for MetaTrader 5. The software panel supports nine languages.",link:"View Copernicus SI on MQL5"},
 ja:{note:"Copernicus SI は MetaTrader 5 向けの MQL5 マーケットでも公開されています。パネルは9言語に対応しています。",link:"MQL5 で Copernicus SI を見る"},
 ko:{note:"Copernicus SI는 MetaTrader 5용 MQL5 마켓에도 등록되어 있습니다. 소프트웨어 패널은 9개 언어를 지원합니다.",link:"MQL5에서 Copernicus SI 보기"},
 fr:{note:"Copernicus SI est également disponible sur le Market MQL5 pour MetaTrader 5. Le panneau du logiciel est disponible en neuf langues.",link:"Voir Copernicus SI sur MQL5"},
 de:{note:"Copernicus SI ist auch im MQL5 Market für MetaTrader 5 gelistet. Das Bedienfeld ist in neun Sprachen verfügbar.",link:"Copernicus SI auf MQL5 ansehen"},
 es:{note:"Copernicus SI también está disponible en el Mercado MQL5 para MetaTrader 5. El panel del software admite nueve idiomas.",link:"Ver Copernicus SI en MQL5"},
 pt:{note:"O Copernicus SI também está disponível no Mercado MQL5 para MetaTrader 5. O painel do software está disponível em nove idiomas.",link:"Ver Copernicus SI no MQL5"},
 ar:{note:"يتوفر Copernicus SI أيضًا في سوق MQL5 لمنصة MetaTrader 5. تدعم لوحة البرنامج تسع لغات.",link:"عرض Copernicus SI على MQL5"},
};
const tradingRisk:Record<LingxiLang,string>={
 zh:"自动交易可能造成亏损。请先在模拟账户测试，核对品种、参数和风险限制。",
 en:"Automated trading can incur losses. Test on a demo account and review instruments, settings and risk limits.",
 ja:"自動売買では損失が発生する可能性があります。デモ口座で試し、銘柄、設定、リスク上限を確認してください。",
 ko:"자동 거래로 손실이 발생할 수 있습니다. 데모 계정에서 테스트하고 거래 종목, 설정, 위험 한도를 확인하세요.",
 fr:"Le trading automatisé peut entraîner des pertes. Testez sur un compte de démonstration et vérifiez les instruments, les paramètres et les limites de risque.",
 de:"Automatisierter Handel kann zu Verlusten führen. Testen Sie mit einem Demokonto und prüfen Sie Instrumente, Einstellungen und Risikolimits.",
 es:"El trading automatizado puede generar pérdidas. Pruebe en una cuenta de demostración y revise los instrumentos, los ajustes y los límites de riesgo.",
 pt:"A negociação automatizada pode causar perdas. Teste em uma conta de demonstração e confira instrumentos, configurações e limites de risco.",
 ar:"قد يؤدي التداول الآلي إلى خسائر. اختبره في حساب تجريبي وراجع الأدوات والإعدادات وحدود المخاطر."
};
export default function SasiMarketplaceProductDetail({initialProduct}:{initialProduct:Product|null}){
 const params=useParams(),id=typeof params?.id==="string"?params.id:"";
 const {lang}=useLingxiLang(),zh=lang==="zh";
 const {currency}=usePreferredCurrency();
 const [product,setProduct]=useState<Product|null>(initialProduct),[availability,setAvailability]=useState({cny:false,usd:false}),[loading,setLoading]=useState(true);
 const [photos,setPhotos]=useState<Photo[]>([]);
 const [selectedPhoto,setSelectedPhoto]=useState<Photo|null>(null);
 const [lightboxOpen,setLightboxOpen]=useState(false);
 const [descriptionOpen,setDescriptionOpen]=useState(false);
 const [payBusy,setPayBusy]=useState(false),[payError,setPayError]=useState(""),[shared,setShared]=useState(false);
 useEffect(()=>{
  if(!id){setLoading(false);return}
  const controller=new AbortController();setLoading(true);setProduct(initialProduct);setAvailability({cny:false,usd:false});setPhotos([]);setSelectedPhoto(null);setLightboxOpen(false);setDescriptionOpen(false);
  fetch("/api/sasi/marketplace/product?id="+encodeURIComponent("sasi-market:"+id),
   {cache:"no-store",signal:controller.signal})
   .then(r=>r.ok?r.json():null)
   .then(data=>{if(controller.signal.aborted)return;setProduct(data?.product||initialProduct);setAvailability({cny:data?.availableCny===true,usd:data?.availableUsd===true})})
   .catch(()=>{})
   .finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return()=>controller.abort();
 },[id,initialProduct]);
 const ready=product?.id==="sasi-market:"+id&&(currency==="USD"?availability.usd:availability.cny);
 useEffect(()=>{setPayError("")},[currency,id]);
 useEffect(()=>{
  if(!id||!product)return;
  const controller=new AbortController();
  fetch("/api/sasi/marketplace/images?listingId="+encodeURIComponent(id),
   {cache:"no-store",signal:controller.signal})
   .then(r=>r.ok?r.json():null)
   .then(data=>{if(!controller.signal.aborted){const next:Photo[]=Array.isArray(data?.items?.[id])?data.items[id].slice(0,5):[];setPhotos(next);setSelectedPhoto(next.find(p=>p.kind==="cover")||next[0]||null)}})
   .catch(()=>{});
  return()=>controller.abort();
 },[id,product]);
 const cover=photos.find(p=>p.kind==="cover")||null;
 const details=photos.filter(p=>p.kind==="detail").slice(0,4);
 const activePhoto=selectedPhoto&&photos.some(p=>p.id===selectedPhoto.id)?selectedPhoto:cover;
 const galleryPhotos=[...(cover?[cover]:[]),...details].slice(0,5);
 const fullDescription=(zh?product?.note:product?.noteEn||product?.note)||"";
 const hasMore=fullDescription.length>EXCERPT_LIMIT||details.length>0;
 const excerpt=fullDescription.length>EXCERPT_LIMIT?fullDescription.slice(0,EXCERPT_LIMIT).trimEnd()+"…":fullDescription;
 const visibleDescription=descriptionOpen?fullDescription:excerpt;
 const cnyCheckoutHref=product?"/checkout?productId="+encodeURIComponent(product.id)+"&redirect=%2Faccount%2Fsoftware":"";
 const firstBreak=visibleDescription.match(/\r?\n[ \t]*\r?\n/);
 const firstParagraphEnd=firstBreak?.index??visibleDescription.length;
 const remainingDescription=visibleDescription.slice(firstParagraphEnd+(firstBreak?.[0].length??0));
 const payPaypal=async()=>{
  if(!product||!ready||payBusy)return;
  setPayBusy(true);setPayError("");
  try{
   const res=await fetch("/api/pay/create",{
    method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",
    body:JSON.stringify({productId:product.id,returnPath:"/account/software"})
   });
   const data=await res.json().catch(()=>({}));
   if(res.status===401){window.location.assign("/account?next="+encodeURIComponent(window.location.pathname));return}
   if(data.error==="SELF_PURCHASE_NOT_ALLOWED"){
    setPayError(sasiSoftwareUiText(lang,"你正在使用商品的卖家账户，不能购买自己的商品。","You are signed in as this product's seller and cannot buy your own product."));
    setPayBusy(false);return;
   }
   if(!res.ok||typeof data.url!=="string")throw Error("MARKET_PAYPAL_UNAVAILABLE");
   const target=new URL(data.url);
   if(target.protocol!=="https:"||!/(^|\.)paypal\.com$/.test(target.hostname))
    throw Error("INVALID_PAYPAL_REDIRECT");
   window.location.assign(target.href);
  }catch{setPayError(sasiSoftwareUiText(lang,"当前无法连接 PayPal，请稍后再试。","PayPal is currently unavailable."));setPayBusy(false)}
 };
 const share=async()=>{
  try{
   if(typeof navigator.share==="function")await navigator.share({title:product?.name||"SASI",url:window.location.href});
   else{await navigator.clipboard.writeText(window.location.href);setShared(true)}
  }catch{}
 };
 return <main dir={lang==="ar"?"rtl":"ltr"} className={styles.root}><div className={styles.container}>
  <Link className={styles.back} href="/sasi">{sasiSoftwareUiText(lang,"← 返回 SASI 智能软件","← Back to SASI Intelligent Software")}</Link>
  {loading&&!product?<p role="status" className={styles.empty}>{sasiSoftwareUiText(lang,"正在加载软件详情…","Loading software details…")}</p>:!product?
   <h1 className={styles.empty}>{sasiSoftwareUiText(lang,"软件尚未公开或正在审核","This software is not published yet")}</h1>:
   <>
    <div className={styles.intro}>
     <section className={styles.gallery} aria-label={sasiSoftwareUiText(lang,"软件主图","Software main image")}>
      <div className={styles.mainImage}>
       {activePhoto?<button type="button" className={styles.mainImageButton} onClick={()=>setLightboxOpen(true)} aria-label={sasiSoftwareUiText(lang,"放大查看商品图片","Enlarge product image")}><img src={activePhoto.url} alt={product.name} loading="eager" referrerPolicy="no-referrer"/></button>:
        <div className={styles.fallback}><strong>SASI</strong><small>INTELLIGENT SOFTWARE</small></div>}
      </div>
      {galleryPhotos.length>1&&<div className={styles.thumbs} aria-label={sasiSoftwareUiText(lang,"商品图片缩略图","Product image thumbnails")}>
       {galleryPhotos.map((photo,index)=><button key={photo.id} type="button" className={styles.thumb} aria-pressed={activePhoto?.id===photo.id} onClick={()=>setSelectedPhoto(photo)} aria-label={sasiSoftwareUiText(lang,index===0?"主图":"详情图 "+index,index===0?"Main image":"Detail image "+index)}><img src={photo.url} alt="" loading="lazy" referrerPolicy="no-referrer"/></button>)}
      </div>}

     </section>
     <section className={styles.purchase}>
      <small>SASI / VERIFIED SOFTWARE</small>
      <h1>{product.name}</h1>
      <p className={styles.headline}>{excerpt.slice(0,145)}</p>
      <nav className="flex flex-wrap gap-4 text-sm" aria-label={sasiSoftwareUiText(lang,"商品内容","Product information")}>
       <a className="underline" href="#sasi-product-full-details">{sasiSoftwareUiText(lang,"功能介绍","Features")}</a>
       <a className="underline" href="#sasi-product-licensing">{sasiSoftwareUiText(lang,"授权与交付","Licensing and delivery")}</a>
       <Link className="underline" href="/sasi/delivery">{sasiSoftwareUiText(lang,"安装与交付指南","Installation and delivery guide")}</Link>
      </nav>
      <div className={styles.prices}>
       <strong>{currency==="USD"?"$":"¥"}{(currency==="USD"?product.priceUsd:product.priceRmb).toLocaleString()}</strong>
       <span>{currency==="USD"?"¥"+product.priceRmb.toLocaleString():"USD $"+product.priceUsd.toLocaleString()}</span>
      </div>
      {loading?<p role="status" className={styles.disabled}>{sasiSoftwareUiText(lang,"正在确认支付渠道…","Checking payment options…")}</p>:ready?(currency==="USD"?
       <button type="button" onClick={()=>void payPaypal()} disabled={payBusy} className={styles.buy}>
        {payBusy?(sasiSoftwareUiText(lang,"正在连接…","Connecting…")):(sasiSoftwareUiText(lang,"PayPal 安全支付","Pay securely with PayPal"))}
       </button>:
       <Link className={styles.buy} href={cnyCheckoutHref}>
        {sasiSoftwareUiText(lang,"购买并安全交付","Buy and receive securely")}
       </Link>):
       <p className={styles.disabled}>{sasiSoftwareUiText(lang,"支付渠道尚未完成商户验证，暂未开放购买。","Checkout opens after merchant verification.")}</p>}
      {currency==="USD"&&<><PaypalRegionNotice/>{availability.cny&&product.id==="sasi-market:"+id&&
       <Link href={cnyCheckoutHref} className={styles.share}>{sasiSoftwareUiText(lang,"用人民币支付","Pay in CNY")} →</Link>}</>}
      {COPERNICUS_LISTINGS.has(id)&&<p className={styles.disabled}>{tradingRisk[lang]}</p>}
      {payError&&<p role="alert" className={styles.error}>{payError}</p>}
      <button type="button" onClick={()=>void share()} className={styles.share}>{shared?(sasiSoftwareUiText(lang,"链接已复制","Link copied")):(sasiSoftwareUiText(lang,"分享此软件","Share software"))} ↗</button>
      <div id="sasi-product-licensing" className={styles.deliveryInfo}><h3>{sasiSoftwareUiText(lang,"授权与交付","Licensing and delivery")}</h3>
       <ul>
        <li>{sasiSoftwareUiText(lang,"仅展示已通过审核的软件","Only reviewed and published software is listed")}</li>
        <li>{sasiSoftwareUiText(lang,"真实付款验证后，按订单授权下载","Downloads require confirmed payment and purchase authorization")}</li>
        <li>{sasiSoftwareUiText(lang,"软件更新与售后以商品说明及订单条款为准","Updates and support follow the listing and order terms")}</li>
       </ul>
      </div>
     </section>
    </div>
    <section className={styles.details} aria-labelledby="sasi-product-full-details">
     <h2 id="sasi-product-full-details">{sasiSoftwareUiText(lang,"软件详情","Software details")}</h2>
     <div id="sasi-product-expanded" className={styles.description}>
      {COPERNICUS_LISTINGS.has(id)?<>
       <p>{visibleDescription.slice(0,firstParagraphEnd)}</p>
       <div className="my-3">
        <p>{copernicusMarketCopy[lang].note}{" "}
         <a className="font-semibold underline underline-offset-4"
          href={`https://www.mql5.com/${zh?"zh":"en"}/market/product/211819`} target="_blank" rel="noopener noreferrer">
          {copernicusMarketCopy[lang].link}
         </a>
        </p>
       </div>
       {remainingDescription&&<p>{remainingDescription}</p>}
      </>:<p>{visibleDescription}</p>}
     </div>
     {descriptionOpen&&details.length>0&&<div className={styles.detailGrid} aria-label={sasiSoftwareUiText(lang,"详情图片","Detail images")}>
       {details.map((photo,index)=><div key={photo.id} className={styles.detailImage}>
        <img src={photo.url} alt={zh?"软件详情图 "+(index+1):"Software detail "+(index+1)} loading="lazy" referrerPolicy="no-referrer"/>
       </div>)}
      </div>}
     {hasMore&&<button type="button" className={styles.expand} aria-expanded={descriptionOpen}
      aria-controls="sasi-product-expanded" onClick={()=>setDescriptionOpen(v=>!v)}>
       {descriptionOpen?(sasiSoftwareUiText(lang,"收起详情","Show less")):(sasiSoftwareUiText(lang,"展开更多 · 查看完整图文","Show more · Full description and images"))}
      </button>}

    </section>
    {lightboxOpen&&activePhoto&&<div className={styles.lightbox} role="dialog" aria-modal="true" aria-label={sasiSoftwareUiText(lang,"商品图片预览","Product image preview")} onClick={()=>setLightboxOpen(false)}><button type="button" onClick={()=>setLightboxOpen(false)} aria-label={sasiSoftwareUiText(lang,"关闭图片","Close image")}>×</button><img src={activePhoto.url} alt={product.name} onClick={e=>e.stopPropagation()} referrerPolicy="no-referrer"/></div>}
   </>}
 </div></main>;
}
