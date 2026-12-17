import Link from "next/link";
import {notFound} from "next/navigation";
import {getSiaiDirectoryRows} from "@/app/siai/catalog-data";
import {DirectoryFrame,facts} from "@/components/siai/DirectoryReference";
import {SIAI_ICON_BY_ID} from "@/lib/siai-brand-icon-ids";

import {languageAlternates,localePath,type SeoLocale} from "@/lib/seo/global-seo";
import {absolutePrimary} from "@/lib/seo/site-domains";
import {siaiLandingShouldIndex} from "@/lib/siai-seo-policy";
import {localizedProductSummary} from "../../lingxifield-ai-market/lib/market-product-locale";
import {localizedCatalogFact} from "../../lingxifield-ai-market/lib/market-fact-locale";
import type {SiaiHomeRow} from "@/components/SiaiRankingHome";

const text={
 zh:["AI 产品资料","擅长任务","免费额度","价格","地区可用","付款方式","代表模型","商用条件","官方来源","资料日期","待核验","加入对比","访问官网","相关对比","资料预览"],
 en:["AI product profile","Best suited for","Free allowance","Pricing","Availability","Payment","Models","Commercial terms","Official sources","Evidence date","Unverified","Add to comparison","Publisher website","Related comparisons","Source preview"],
 ja:["AI 製品情報","得意な作業","無料枠","価格","利用可能地域","支払い","モデル","商用条件","公式資料","確認日","未確認","比較に追加","公式サイト","関連する比較","資料プレビュー"],
 ko:["AI 제품 정보","주요 작업","무료 한도","가격","지원 지역","결제","모델","상업적 이용","공식 출처","확인 날짜","미확인","비교에 추가","공식 웹사이트","관련 비교","자료 미리보기"],
 fr:["Fiche du produit IA","Usages","Offre gratuite","Tarifs","Disponibilité","Paiement","Modèles","Conditions commerciales","Sources officielles","Date de vérification","À vérifier","Ajouter au comparatif","Site officiel","Comparaisons associées","Aperçu des sources"],
 de:["KI-Produktprofil","Einsatzbereiche","Kostenloses Kontingent","Preise","Verfügbarkeit","Zahlung","Modelle","Gewerbliche Nutzung","Offizielle Quellen","Prüfdatum","Ungeprüft","Zum Vergleich hinzufügen","Offizielle Website","Ähnliche Vergleiche","Quellenvorschau"],
 es:["Ficha del producto de IA","Usos","Cuota gratuita","Precios","Disponibilidad","Pago","Modelos","Condiciones comerciales","Fuentes oficiales","Fecha de verificación","Sin verificar","Añadir a la comparación","Sitio oficial","Comparaciones relacionadas","Vista previa de fuentes"],
 pt:["Perfil do produto de IA","Usos","Franquia gratuita","Preços","Disponibilidade","Pagamento","Modelos","Condições comerciais","Fontes oficiais","Data da verificação","Não verificado","Adicionar à comparação","Site oficial","Comparações relacionadas","Prévia de fontes"],
 ar:["ملف منتج الذكاء الاصطناعي","الاستخدامات","الحصة المجانية","الأسعار","التوفر","الدفع","النماذج","شروط الاستخدام التجاري","المصادر الرسمية","تاريخ التحقق","غير مؤكد","أضف إلى المقارنة","الموقع الرسمي","مقارنات ذات صلة","معاينة المصادر"]
} as const;

export function profilePath(id:string,locale:SeoLocale="zh"){
 return localePath(locale,"/siai/product/"+encodeURIComponent(id));
}
function profileRow(id:string){return getSiaiDirectoryRows().rows.find(row=>row.id===id);}
function profileValue(row:SiaiHomeRow,locale:SeoLocale,key:(typeof facts)[number][1]){
 if(locale==="zh")return row[key];
 if(key==="strength")return localizedProductSummary(row.id,locale)||row.strength;
 const evidence=row.previewEnglish?.[key];
 if(evidence)return evidence;
 return key==="free"||key==="models"||key==="price"?localizedCatalogFact(row.id,locale,key,row[key]):row[key];
}

export function profileMetadata(id:string,locale:SeoLocale){
 const row=profileRow(id);
 if(!row)return {robots:{index:false,follow:true}};
 const canonical=absolutePrimary(profilePath(id,locale));
 const languages=Object.fromEntries(Object.entries(languageAlternates(profilePath(id))).map(([language,path])=>[language,absolutePrimary(path)]));
 return {title:row.name+"｜"+text[locale][0]+"｜LINGXIFIELD",description:profileValue(row,locale,"strength"),
  robots:{index:siaiLandingShouldIndex()&&row.recordStatus!=="source_preview",follow:true},alternates:{canonical,languages}};
}

export function ProductProfile({id,locale}:{id:string;locale:SeoLocale}){
 const catalog=getSiaiDirectoryRows().rows;
 const row=catalog.find(item=>item.id===id);
 if(!row)notFound();
 const words=text[locale];
 const icon=SIAI_ICON_BY_ID[id];
 const related=catalog.filter(item=>item.id!==id&&item.category===row.category&&item.recordStatus!=="source_preview").slice(0,3);
 const compare=(ids:string[])=>"/siai/compare?"+new URLSearchParams({compare:ids.join(","),lang:locale});
 const sources=facts.flatMap(([,key,source],i)=>{
  const href=source?row[source]:null;
  return href?.startsWith("https://")?[{key,href,label:words[i+1]}]:[];
 });
 const panel="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-5";
 return <DirectoryFrame title={row.name} locale={locale} icon={icon&&<img className="size-14 rounded-xl bg-white p-2 md:size-20" src={"/siai-brand-icons/"+icon+".svg"} alt=""/>}>
  <section className="flex flex-wrap items-center gap-4">
   <p className="text-lg text-[var(--lx-muted)]">{row.company}{row.recordStatus==="source_preview"?" · "+words[14]:""}</p>
   <Link className="rounded-xl border border-[var(--lx-line)] px-4 py-2 font-semibold" href={compare([id])}>{words[11]}</Link>
   <a className="underline" href={row.website} target="_blank" rel="noreferrer">{words[12]} ↗</a>
  </section>
  <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]">
   <dl className="grid gap-4 sm:grid-cols-2">{facts.map(([,key],i)=><div key={key} className={panel+(key==="strength"?" sm:col-span-2":"")}>
    <dt className="mb-2 font-bold">{words[i+1]}</dt><dd className="whitespace-pre-line break-words">{profileValue(row,locale,key)||words[10]}</dd>
   </div>)}</dl>
   <aside className="space-y-4">
    <section className={panel}><h2 className="text-xl font-bold">{words[8]}</h2>
     <p className="my-2 text-sm">{words[9]} · {row.checkedAt?<time dateTime={row.checkedAt}>{row.checkedAt}</time>:words[10]}</p>
     {sources.length?<ul className="grid gap-2">{sources.map(source=><li key={source.key}><a className="underline" href={source.href} target="_blank" rel="noreferrer">{source.label} ↗</a></li>)}</ul>:<p>{words[10]}</p>}
    </section>
    {related.length>0&&<section className={panel}><h2 className="text-xl font-bold">{words[13]}</h2>
     <ul className="mt-3 grid gap-2">{related.map(item=><li key={item.id} className="flex flex-wrap items-center justify-between gap-2">
      <Link className="underline" href={profilePath(item.id,locale)}>{item.name}</Link>
      <Link className="text-sm underline" href={compare([id,item.id])}>{words[11]}</Link>
     </li>)}</ul>
    </section>}
   </aside>
  </div>
 </DirectoryFrame>;
}
