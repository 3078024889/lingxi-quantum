"use client";
import {useMemo,useState} from "react";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import {parseJsonTolerant,sortJsonKeys,jsonToCsv,jsonStats} from "@/lib/tools/shared/json-repair";

/* JSON 格式化/修复极致版：免费不限次、本地处理。
   容错修复（单引号/无引号键/尾逗号/注释/Python字面量/缺逗号）并逐项报告；
   中文报错定位行列；树形折叠视图；复制/下载/转CSV/转义/键排序。 */
const T:Record<string,Record<LingxiLang,string>>={
 free:{zh:"免费不限次 · 本地处理，内容不上传",en:"Free, unlimited · processed locally, nothing uploaded",ja:"無料・無制限 · ローカル処理",ko:"무료 무제한 · 로컬 처리",fr:"Gratuit illimité · traitement local",de:"Kostenlos unbegrenzt · lokal",es:"Gratis ilimitado · proceso local",pt:"Grátis ilimitado · processo local",ar:"مجاني بلا حدود · معالجة محلية"},
 format:{zh:"格式化",en:"Format",ja:"整形",ko:"정렬",fr:"Formater",de:"Formatieren",es:"Formatear",pt:"Formatar",ar:"تنسيق"},
 minify:{zh:"压缩为一行",en:"Minify",ja:"圧縮",ko:"압축",fr:"Minifier",de:"Minifizieren",es:"Minificar",pt:"Minificar",ar:"ضغط"},
 repair:{zh:"修复并格式化",en:"Repair & format",ja:"修復して整形",ko:"복구 후 정렬",fr:"Réparer et formater",de:"Reparieren & formatieren",es:"Reparar y formatear",pt:"Reparar e formatar",ar:"إصلاح وتنسيق"},
 tree:{zh:"树形视图",en:"Tree view",ja:"ツリー表示",ko:"트리 보기",fr:"Vue arbre",de:"Baumansicht",es:"Vista de árbol",pt:"Vista em árvore",ar:"عرض شجري"},
 copy:{zh:"复制结果",en:"Copy result",ja:"結果をコピー",ko:"결과 복사",fr:"Copier",de:"Kopieren",es:"Copiar",pt:"Copiar",ar:"نسخ"},
 copied:{zh:"已复制",en:"Copied",ja:"コピー済み",ko:"복사됨",fr:"Copié",de:"Kopiert",es:"Copiado",pt:"Copiado",ar:"تم النسخ"},
 download:{zh:"下载 JSON",en:"Download JSON",ja:"JSON保存",ko:"JSON 다운로드",fr:"Télécharger JSON",de:"JSON herunterladen",es:"Descargar JSON",pt:"Baixar JSON",ar:"تنزيل JSON"},
 csv:{zh:"转 CSV 下载",en:"Download CSV",ja:"CSV保存",ko:"CSV 다운로드",fr:"Télécharger CSV",de:"CSV herunterladen",es:"Descargar CSV",pt:"Baixar CSV",ar:"تنزيل CSV"},
 sort:{zh:"按键名排序",en:"Sort keys",ja:"キー順に並べ替え",ko:"키 정렬",fr:"Trier les clés",de:"Schlüssel sortieren",es:"Ordenar claves",pt:"Ordenar chaves",ar:"ترتيب المفاتيح"},
 escape:{zh:"转义为字符串",en:"Escape as string",ja:"文字列にエスケープ",ko:"문자열로 이스케이프",fr:"Échapper en chaîne",de:"Als String escapen",es:"Escapar como texto",pt:"Escapar como texto",ar:"تهريب كنص"},
 unescape:{zh:"反转义",en:"Unescape",ja:"アンエスケープ",ko:"이스케이프 해제",fr:"Déséchapper",de:"Unescapen",es:"Desescapar",pt:"Desescapar",ar:"إلغاء التهريب"},
 valid:{zh:"格式正确",en:"Valid JSON",ja:"正しいJSONです",ko:"올바른 JSON",fr:"JSON valide",de:"Gültiges JSON",es:"JSON válido",pt:"JSON válido",ar:"JSON صحيح"},
 fixed:{zh:"已自动修复",en:"Auto-fixed",ja:"自動修復",ko:"자동 복구",fr:"Corrigé automatiquement",de:"Automatisch repariert",es:"Corregido automáticamente",pt:"Corrigido automaticamente",ar:"تم الإصلاح تلقائيًا"},
 keys:{zh:"个键",en:"keys",ja:"キー",ko:"개 키",fr:"clés",de:"Schlüssel",es:"claves",pt:"chaves",ar:"مفتاح"},
 depth:{zh:"层嵌套",en:"levels deep",ja:"階層",ko:"단계 깊이",fr:"niveaux",de:"Ebenen tief",es:"niveles",pt:"níveis",ar:"مستوى"},
 csvFail:{zh:"转 CSV 需要「对象数组」结构（例如 [{...},{...}]），这段内容不符合。",en:"CSV needs an array of objects like [{...},{...}].",ja:"CSVにはオブジェクト配列が必要です。",ko:"CSV는 객체 배열 구조가 필요합니다.",fr:"Le CSV exige un tableau d'objets.",de:"CSV braucht ein Array aus Objekten.",es:"CSV necesita una lista de objetos.",pt:"CSV precisa de uma lista de objetos.",ar:"CSV يحتاج مصفوفة كائنات."},
};
const FIX_NAMES:Record<string,Record<LingxiLang,string>>={
 singleQuote:{zh:"单引号改双引号",en:"single → double quotes",ja:"シングルクォート修正",ko:"작은따옴표 수정",fr:"guillemets simples corrigés",de:"einfache Anführungszeichen",es:"comillas simples",pt:"aspas simples",ar:"علامات اقتباس مفردة"},
 unquotedKey:{zh:"键名补引号",en:"quoted bare keys",ja:"キーに引用符追加",ko:"키에 따옴표 추가",fr:"clés sans guillemets",de:"Schlüssel ohne Anführungszeichen",es:"claves sin comillas",pt:"chaves sem aspas",ar:"مفاتيح بلا اقتباس"},
 trailingComma:{zh:"删尾随逗号",en:"removed trailing commas",ja:"末尾カンマ削除",ko:"끝 쉼표 제거",fr:"virgules finales retirées",de:"abschließende Kommas entfernt",es:"comas finales",pt:"vírgulas finais",ar:"فواصل أخيرة"},
 comment:{zh:"去掉注释",en:"removed comments",ja:"コメント削除",ko:"주석 제거",fr:"commentaires retirés",de:"Kommentare entfernt",es:"comentarios",pt:"comentários",ar:"تعليقات"},
 pythonLiteral:{zh:"True/False/None 改标准写法",en:"Python literals fixed",ja:"Pythonリテラル修正",ko:"파이썬 리터럴 수정",fr:"littéraux Python corrigés",de:"Python-Literale korrigiert",es:"literales Python",pt:"literais Python",ar:"قيم بايثون"},
 unquotedValue:{zh:"裸字符串补引号",en:"quoted bare strings",ja:"文字列に引用符追加",ko:"문자열에 따옴표 추가",fr:"chaînes sans guillemets",de:"Strings ohne Anführungszeichen",es:"textos sin comillas",pt:"textos sem aspas",ar:"نصوص بلا اقتباس"},
 missingComma:{zh:"补缺失逗号",en:"added missing commas",ja:"カンマ補完",ko:"쉼표 추가",fr:"virgules manquantes ajoutées",de:"fehlende Kommas ergänzt",es:"comas faltantes",pt:"vírgulas faltantes",ar:"فواصل مفقودة"},
 codeFence:{zh:"去掉代码块标记",en:"removed code fence",ja:"コードフェンス削除",ko:"코드 펜스 제거",fr:"bloc de code retiré",de:"Code-Zaun entfernt",es:"bloque de código",pt:"bloco de código",ar:"علامات الكود"},
 rawNewline:{zh:"字符串内换行转义",en:"escaped raw newlines",ja:"改行エスケープ",ko:"줄바꿈 이스케이프",fr:"sauts de ligne échappés",de:"Zeilenumbrüche escaped",es:"saltos de línea",pt:"quebras de linha",ar:"أسطر جديدة"},
};
const ERRORS:Record<string,Record<LingxiLang,string>>={
 EXPECTED_VALUE:{zh:"这里缺少一个值（冒号后面或逗号后面是空的）",en:"A value is missing here",ja:"値がありません",ko:"값이 없습니다",fr:"Valeur manquante",de:"Wert fehlt",es:"Falta un valor",pt:"Falta um valor",ar:"قيمة مفقودة"},
 EXPECTED_KEY:{zh:"这里应该是键名",en:"Expected a key name here",ja:"キー名が必要です",ko:"키 이름이 필요합니다",fr:"Nom de clé attendu",de:"Schlüsselname erwartet",es:"Se esperaba una clave",pt:"Esperava uma chave",ar:"يُتوقع اسم مفتاح"},
 EXPECTED_COLON:{zh:"键名后面缺少冒号",en:"Missing colon after the key",ja:"コロンがありません",ko:"콜론이 없습니다",fr:"Deux-points manquant",de:"Doppelpunkt fehlt",es:"Falta dos puntos",pt:"Faltam dois-pontos",ar:"نقطتان مفقودتان"},
 UNCLOSED_OBJECT:{zh:"大括号没有闭合，少了 }",en:"Unclosed brace, missing }",ja:"} が不足",ko:"} 누락",fr:"Accolade non fermée",de:"Fehlende }",es:"Falta }",pt:"Falta }",ar:"قوس غير مغلق"},
 UNCLOSED_ARRAY:{zh:"中括号没有闭合，少了 ]",en:"Unclosed bracket, missing ]",ja:"] が不足",ko:"] 누락",fr:"Crochet non fermé",de:"Fehlende ]",es:"Falta ]",pt:"Falta ]",ar:"قوس غير مغلق"},
 UNTERMINATED_STRING:{zh:"引号没有闭合",en:"Unterminated string",ja:"引用符が閉じていません",ko:"따옴표가 닫히지 않았습니다",fr:"Chaîne non terminée",de:"String nicht geschlossen",es:"Texto sin cerrar",pt:"Texto sem fechar",ar:"نص غير مغلق"},
 TRAILING_CONTENT:{zh:"JSON 后面还有多余内容",en:"Extra content after the JSON",ja:"JSONの後に余分な内容",ko:"JSON 뒤에 불필요한 내용",fr:"Contenu en trop après le JSON",de:"Zusätzlicher Inhalt nach JSON",es:"Contenido extra tras el JSON",pt:"Conteúdo extra após o JSON",ar:"محتوى زائد بعد JSON"},
 PARSE_ERROR:{zh:"这段内容还不是 JSON，请检查标点",en:"This is not JSON yet; check punctuation",ja:"JSONではありません",ko:"JSON이 아닙니다",fr:"Ce n'est pas du JSON",de:"Kein gültiges JSON",es:"No es JSON válido",pt:"Não é JSON válido",ar:"ليس JSON صالحًا"},
};
const t=(k:string,lang:LingxiLang)=>T[k]?.[lang]||T[k]?.en||k;
function Tree({value,name}:{value:unknown;name?:string}){
 const[open,setOpen]=useState(true);
 if(value===null||typeof value!=="object")
  return <div className="font-mono text-sm"><span className="opacity-60">{name?`${name}: `:""}</span>
   <span className={typeof value==="string"?"text-emerald-400":typeof value==="number"?"text-amber-400":"text-sky-400"}>
   {typeof value==="string"?`"${value}"`:String(value)}</span></div>;
 const entries=Array.isArray(value)?value.map((v,i)=>[String(i),v] as const):Object.entries(value);
 return <div className="font-mono text-sm">
  <button type="button" onClick={()=>setOpen(!open)} className="opacity-80">
   {open?"▾":"▸"} {name?`${name}: `:""}{Array.isArray(value)?`[${entries.length}]`:`{${entries.length}}`}</button>
  {open&&<div className="ml-5 border-l border-white/10 pl-3">
   {entries.map(([k,v])=><Tree key={k} name={k} value={v}/>)}</div>}
 </div>;
}
export default function JsonProWorkbench(){
 const{lang}=useLingxiLang();
 const[text,setText]=useState('{\n  "hello": "lingxi"\n}');
 const[showTree,setShowTree]=useState(false),[msg,setMsg]=useState("");
 const parsed=useMemo(()=>text.trim()?parseJsonTolerant(text):null,[text]);
 const stats=parsed?.ok?jsonStats(parsed.value):null;
 const apply=(fn:(v:unknown)=>string)=>{if(parsed?.ok)setText(fn(parsed.value))};
 const download=(name:string,content:string,type="application/json")=>{
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([content],{type}));
  a.download=name;a.click();URL.revokeObjectURL(a.href)};
 const btn="rounded-xl border border-white/20 px-4 py-2 text-sm disabled:opacity-40";
 return <section className="space-y-4" dir={lang==="ar"?"rtl":"ltr"}>
  <p className="rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-2 text-sm">{t("free",lang)}</p>
  <textarea value={text} onChange={e=>setText(e.target.value)} rows={14} spellCheck={false} dir="ltr"
   className="w-full rounded-xl border border-white/20 bg-transparent p-4 font-mono text-sm leading-6"/>
  {parsed?.ok&&<p className="text-sm text-emerald-400">✓ {t("valid",lang)}
   {stats?` · ${stats.keys} ${t("keys",lang)} · ${stats.depth} ${t("depth",lang)}`:""}
   {parsed.fixes.length>0&&<span className="text-amber-400"> · {t("fixed",lang)}：
    {parsed.fixes.map(f=>`${FIX_NAMES[f.kind]?.[lang]||f.kind}×${f.count}`).join("、")}</span>}</p>}
  {parsed&&!parsed.ok&&<div className="rounded-xl border border-red-400/40 bg-red-400/10 px-4 py-3 text-sm">
   <p className="text-red-400">{lang==="zh"?`第 ${parsed.line} 行第 ${parsed.column} 列`:`Line ${parsed.line}, column ${parsed.column}`}：
    {ERRORS[parsed.message]?.[lang]||ERRORS.PARSE_ERROR[lang]}</p>
   {parsed.context&&<p dir="ltr" className="mt-1 font-mono opacity-70">{parsed.context}</p>}</div>}
  <div className="flex flex-wrap gap-3">
   <button type="button" className="rounded-xl bg-emerald-600 px-5 py-2 text-sm text-white disabled:opacity-40" disabled={!parsed?.ok}
    onClick={()=>apply(v=>JSON.stringify(v,null,2))}>{parsed?.ok&&parsed.fixes.length?t("repair",lang):t("format",lang)}</button>
   <button type="button" className={btn} disabled={!parsed?.ok} onClick={()=>apply(v=>JSON.stringify(v))}>{t("minify",lang)}</button>
   <button type="button" className={btn} disabled={!parsed?.ok} onClick={()=>setShowTree(!showTree)}>{t("tree",lang)}</button>
   <button type="button" className={btn} disabled={!parsed?.ok} onClick={()=>apply(v=>JSON.stringify(sortJsonKeys(v),null,2))}>{t("sort",lang)}</button>
   <button type="button" className={btn} disabled={!parsed?.ok}
    onClick={async()=>{if(parsed?.ok){await navigator.clipboard.writeText(JSON.stringify(parsed.value,null,2)).catch(()=>{});setMsg(t("copied",lang))}}}>{t("copy",lang)}</button>
   <button type="button" className={btn} disabled={!parsed?.ok}
    onClick={()=>{if(parsed?.ok)download("data.json",JSON.stringify(parsed.value,null,2))}}>{t("download",lang)}</button>
   <button type="button" className={btn} disabled={!parsed?.ok} onClick={()=>{
    if(!parsed?.ok)return;const csv=jsonToCsv(parsed.value);
    if(csv)download("data.csv","\uFEFF"+csv,"text/csv");else setMsg(t("csvFail",lang))}}>{t("csv",lang)}</button>
   <button type="button" className={btn} onClick={()=>setText(JSON.stringify(text))}>{t("escape",lang)}</button>
   <button type="button" className={btn} onClick={()=>{try{const v=JSON.parse(text);if(typeof v==="string")setText(v)}catch{setMsg("")}}}>{t("unescape",lang)}</button>
   <span role="status" className="text-sm">{msg}</span>
  </div>
  {showTree&&parsed?.ok&&<div dir="ltr" className="max-h-96 overflow-auto rounded-xl border border-white/15 p-4"><Tree value={parsed.value}/></div>}
 </section>;
}
