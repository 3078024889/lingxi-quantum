"use client";
import {useEffect,useRef,useState} from "react";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";

/* 简繁转换极致版：免费不限次、本地转换（OpenCC 词组级，动态加载字典，
   不上传）。简→繁（台湾/香港用词）与繁→简，实时转换、互换、复制、下载。 */
type Mode="s2tw"|"s2hk"|"t2s"|"tw2s";
const MODES:{id:Mode;from:string;to:string}[]=[
 {id:"s2tw",from:"cn",to:"tw"},{id:"s2hk",from:"cn",to:"hk"},
 {id:"t2s",from:"t",to:"cn"},{id:"tw2s",from:"tw",to:"cn"},
];
const T:Record<string,Record<LingxiLang,string>>={
 free:{zh:"免费不限次 · 在你的浏览器本地转换，文字不上传",en:"Free, unlimited · converted locally, text never uploaded",ja:"無料・無制限 · ローカル変換",ko:"무료 무제한 · 로컬 변환",fr:"Gratuit illimité · conversion locale",de:"Kostenlos unbegrenzt · lokal umwandeln",es:"Gratis ilimitado · conversión local",pt:"Grátis ilimitado · conversão local",ar:"مجاني بلا حدود · تحويل محلي"},
 s2tw:{zh:"简体 → 繁体（台湾）",en:"Simplified → Traditional (Taiwan)",ja:"簡体字 → 繁体字（台湾）",ko:"간체 → 번체(대만)",fr:"Simplifié → Traditionnel (Taïwan)",de:"Vereinfacht → Traditionell (Taiwan)",es:"Simplificado → Tradicional (Taiwán)",pt:"Simplificado → Tradicional (Taiwan)",ar:"المبسطة → التقليدية (تايوان)"},
 s2hk:{zh:"简体 → 繁体（香港）",en:"Simplified → Traditional (Hong Kong)",ja:"簡体字 → 繁体字（香港）",ko:"간체 → 번체(홍콩)",fr:"Simplifié → Traditionnel (Hong Kong)",de:"Vereinfacht → Traditionell (Hongkong)",es:"Simplificado → Tradicional (Hong Kong)",pt:"Simplificado → Tradicional (Hong Kong)",ar:"المبسطة → التقليدية (هونغ كونغ)"},
 t2s:{zh:"繁体 → 简体",en:"Traditional → Simplified",ja:"繁体字 → 簡体字",ko:"번체 → 간체",fr:"Traditionnel → Simplifié",de:"Traditionell → Vereinfacht",es:"Tradicional → Simplificado",pt:"Tradicional → Simplificado",ar:"التقليدية → المبسطة"},
 tw2s:{zh:"台湾用词 → 简体",en:"Taiwan wording → Simplified",ja:"台湾用語 → 簡体字",ko:"대만 용어 → 간체",fr:"Usage taïwanais → Simplifié",de:"Taiwan-Wortschatz → Vereinfacht",es:"Uso taiwanés → Simplificado",pt:"Uso taiwanês → Simplificado",ar:"استخدام تايوان → المبسطة"},
 input:{zh:"把要转换的文字粘贴到这里…",en:"Paste text to convert…",ja:"変換する文章を貼り付け…",ko:"변환할 텍스트를 붙여넣으세요…",fr:"Collez le texte à convertir…",de:"Text zum Umwandeln einfügen…",es:"Pega el texto a convertir…",pt:"Cole o texto para converter…",ar:"الصق النص للتحويل…"},
 result:{zh:"转换结果",en:"Result",ja:"変換結果",ko:"변환 결과",fr:"Résultat",de:"Ergebnis",es:"Resultado",pt:"Resultado",ar:"النتيجة"},
 copy:{zh:"复制结果",en:"Copy result",ja:"結果をコピー",ko:"결과 복사",fr:"Copier",de:"Ergebnis kopieren",es:"Copiar resultado",pt:"Copiar resultado",ar:"نسخ النتيجة"},
 copied:{zh:"已复制",en:"Copied",ja:"コピー済み",ko:"복사됨",fr:"Copié",de:"Kopiert",es:"Copiado",pt:"Copiado",ar:"تم النسخ"},
 swap:{zh:"结果放回输入",en:"Use result as input",ja:"結果を入力へ",ko:"결과를 입력으로",fr:"Résultat en entrée",de:"Ergebnis als Eingabe",es:"Usar resultado",pt:"Usar resultado",ar:"استخدام النتيجة كمدخل"},
 download:{zh:"下载 TXT",en:"Download TXT",ja:"TXT保存",ko:"TXT 다운로드",fr:"Télécharger TXT",de:"TXT herunterladen",es:"Descargar TXT",pt:"Baixar TXT",ar:"تنزيل TXT"},
 loading:{zh:"正在准备转换词库（只下一次，之后秒开）…",en:"Preparing the dictionary (one-time download)…",ja:"辞書を準備中（初回のみ）…",ko:"사전 준비 중(최초 1회)…",fr:"Préparation du dictionnaire (une fois)…",de:"Wörterbuch wird vorbereitet (einmalig)…",es:"Preparando el diccionario (una vez)…",pt:"Preparando o dicionário (uma vez)…",ar:"جارٍ تجهيز القاموس (مرة واحدة)…"},
 failed:{zh:"词库没加载成功，请检查网络后刷新页面再试。",en:"The dictionary failed to load. Check your connection and refresh.",ja:"辞書の読み込みに失敗しました。再読み込みしてください。",ko:"사전을 불러오지 못했습니다. 새로고침하세요.",fr:"Échec du dictionnaire. Actualisez la page.",de:"Wörterbuch konnte nicht geladen werden. Seite neu laden.",es:"No se cargó el diccionario. Actualiza la página.",pt:"Falha no dicionário. Atualize a página.",ar:"فشل تحميل القاموس. حدّث الصفحة."},
 changed:{zh:"处不同",en:"characters changed",ja:"文字が変化",ko:"자 변경",fr:"caractères modifiés",de:"Zeichen geändert",es:"caracteres cambiados",pt:"caracteres alterados",ar:"حرف تغيّر"},
};
const t=(k:string,lang:LingxiLang)=>T[k]?.[lang]||T[k]?.en||k;
export default function ZhConvertWorkbench(){
 const{lang}=useLingxiLang();
 const[mode,setMode]=useState<Mode>("s2tw"),[input,setInput]=useState(""),[output,setOutput]=useState(""),
 [state,setState]=useState<"idle"|"loading"|"ready"|"failed">("idle"),[msg,setMsg]=useState("");
 const converters=useRef(new Map<Mode,(s:string)=>string>());
 useEffect(()=>{
  if(!input){setOutput("");return}
  let cancelled=false;
  (async()=>{
   try{
    let convert=converters.current.get(mode);
    if(!convert){
     setState("loading");
     const OpenCC=await import("opencc-js");
     const spec=MODES.find(m=>m.id===mode)!;
     convert=OpenCC.Converter({from:spec.from,to:spec.to});
     converters.current.set(mode,convert);
    }
    if(!cancelled){setOutput(convert(input));setState("ready")}
   }catch{if(!cancelled)setState("failed")}
  })();
  return()=>{cancelled=true};
 },[input,mode]);
 const changed=[...input].filter((c,i)=>c!==[...output][i]).length;
 const btn="rounded-xl border border-white/20 px-4 py-2 text-sm";
 return <section className="space-y-4" dir={lang==="ar"?"rtl":"ltr"}>
  <p className="rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-2 text-sm">{t("free",lang)}</p>
  <div className="flex flex-wrap gap-2">
   {MODES.map(m=><button key={m.id} type="button" onClick={()=>setMode(m.id)}
    className={`rounded-full px-4 py-2 text-sm ${mode===m.id?"bg-emerald-600 text-white":"border border-white/20"}`}>{t(m.id,lang)}</button>)}
  </div>
  <textarea value={input} onChange={e=>setInput(e.target.value)} rows={8} placeholder={t("input",lang)}
   className="w-full rounded-xl border border-white/20 bg-transparent p-4 leading-7"/>
  {state==="loading"&&<p className="text-sm opacity-70">{t("loading",lang)}</p>}
  {state==="failed"&&<p className="text-sm text-red-400">{t("failed",lang)}</p>}
  <label className="block text-sm font-semibold">{t("result",lang)}{output?` · ${changed} ${t("changed",lang)}`:""}</label>
  <textarea readOnly value={output} rows={8} className="w-full rounded-xl border border-white/20 bg-transparent p-4 leading-7"/>
  <div className="flex flex-wrap gap-3">
   <button type="button" className={btn} disabled={!output} onClick={async()=>{await navigator.clipboard.writeText(output).catch(()=>{});setMsg(t("copied",lang))}}>{t("copy",lang)}</button>
   <button type="button" className={btn} disabled={!output} onClick={()=>{setInput(output);setMode(mode.startsWith("s2")?"t2s":"s2tw")}}>{t("swap",lang)}</button>
   <button type="button" className={btn} disabled={!output} onClick={()=>{
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([output],{type:"text/plain;charset=utf-8"}));
    a.download="zh-convert.txt";a.click();URL.revokeObjectURL(a.href)}}>{t("download",lang)}</button>
   <span role="status" className="text-sm">{msg}</span>
  </div>
 </section>;
}
