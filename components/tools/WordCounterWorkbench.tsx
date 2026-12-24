"use client";
import {useMemo,useState} from "react";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import {textStats,TEXT_LIMITS} from "@/lib/tools/shared/text-stats";

/* 字数统计极致版：免费不限次、本地实时统计。汉字/英文词/字符/行段句/
   字节/阅读与朗读时长/高频字词/平台字数上限进度。 */
const T:Record<string,Record<LingxiLang,string>>={
 free:{zh:"免费不限次 · 粘贴即统计，文字只在你的浏览器里，不上传",en:"Free, unlimited · counts as you type, text never leaves your browser",ja:"無料・無制限 · 入力と同時に集計、送信なし",ko:"무료 무제한 · 입력 즉시 집계, 업로드 없음",fr:"Gratuit illimité · comptage en direct, aucun envoi",de:"Kostenlos unbegrenzt · live zählen, kein Upload",es:"Gratis ilimitado · conteo en vivo, sin subir",pt:"Grátis ilimitado · contagem ao vivo, sem enviar",ar:"مجاني بلا حدود · عدّ فوري دون رفع"},
 placeholder:{zh:"把文章、文案或作业粘贴到这里，立刻看到字数…",en:"Paste your article or copy here to count instantly…",ja:"文章を貼り付けるとすぐに数えます…",ko:"글을 붙여넣으면 바로 셉니다…",fr:"Collez votre texte pour compter…",de:"Text einfügen und sofort zählen…",es:"Pega tu texto para contar…",pt:"Cole seu texto para contar…",ar:"الصق نصك للعدّ فورًا…"},
 chars:{zh:"总字符",en:"Characters",ja:"総文字数",ko:"전체 문자",fr:"Caractères",de:"Zeichen",es:"Caracteres",pt:"Caracteres",ar:"الأحرف"},
 noSpace:{zh:"不含空格",en:"No spaces",ja:"空白除く",ko:"공백 제외",fr:"Sans espaces",de:"Ohne Leerzeichen",es:"Sin espacios",pt:"Sem espaços",ar:"بدون مسافات"},
 han:{zh:"汉字",en:"Han characters",ja:"漢字",ko:"한자",fr:"Caractères han",de:"Han-Zeichen",es:"Caracteres han",pt:"Caracteres han",ar:"أحرف صينية"},
 words:{zh:"英文单词",en:"English words",ja:"英単語",ko:"영어 단어",fr:"Mots anglais",de:"Englische Wörter",es:"Palabras en inglés",pt:"Palavras em inglês",ar:"كلمات إنجليزية"},
 lines:{zh:"行数",en:"Lines",ja:"行数",ko:"줄 수",fr:"Lignes",de:"Zeilen",es:"Líneas",pt:"Linhas",ar:"الأسطر"},
 paragraphs:{zh:"段落",en:"Paragraphs",ja:"段落",ko:"문단",fr:"Paragraphes",de:"Absätze",es:"Párrafos",pt:"Parágrafos",ar:"الفقرات"},
 sentences:{zh:"句子",en:"Sentences",ja:"文",ko:"문장",fr:"Phrases",de:"Sätze",es:"Frases",pt:"Frases",ar:"الجمل"},
 bytes:{zh:"UTF-8 字节",en:"UTF-8 bytes",ja:"UTF-8バイト",ko:"UTF-8 바이트",fr:"Octets UTF-8",de:"UTF-8-Bytes",es:"Bytes UTF-8",pt:"Bytes UTF-8",ar:"بايت UTF-8"},
 reading:{zh:"阅读约",en:"Reading ≈",ja:"読書約",ko:"읽기 약",fr:"Lecture ≈",de:"Lesen ≈",es:"Lectura ≈",pt:"Leitura ≈",ar:"القراءة ≈"},
 speaking:{zh:"朗读约",en:"Speaking ≈",ja:"朗読約",ko:"낭독 약",fr:"Lecture à voix haute ≈",de:"Vorlesen ≈",es:"Lectura en voz alta ≈",pt:"Leitura em voz alta ≈",ar:"القراءة بصوت ≈"},
 minutes:{zh:"分钟",en:"min",ja:"分",ko:"분",fr:"min",de:"Min.",es:"min",pt:"min",ar:"دقيقة"},
 topChars:{zh:"高频汉字",en:"Frequent characters",ja:"頻出漢字",ko:"자주 나온 한자",fr:"Caractères fréquents",de:"Häufige Zeichen",es:"Caracteres frecuentes",pt:"Caracteres frequentes",ar:"أحرف متكررة"},
 topWords:{zh:"高频英文词",en:"Frequent words",ja:"頻出英単語",ko:"자주 나온 단어",fr:"Mots fréquents",de:"Häufige Wörter",es:"Palabras frecuentes",pt:"Palavras frequentes",ar:"كلمات متكررة"},
 limits:{zh:"平台字数上限",en:"Platform limits",ja:"プラットフォーム上限",ko:"플랫폼 글자 제한",fr:"Limites des plateformes",de:"Plattform-Limits",es:"Límites de plataforma",pt:"Limites de plataforma",ar:"حدود المنصات"},
 clear:{zh:"清空",en:"Clear",ja:"クリア",ko:"지우기",fr:"Effacer",de:"Leeren",es:"Borrar",pt:"Limpar",ar:"مسح"},
 over:{zh:"已超",en:"over by",ja:"超過",ko:"초과",fr:"dépassé de",de:"überschritten um",es:"excede por",pt:"excede em",ar:"تجاوز بمقدار"},
};
const LIMIT_NAMES:Record<string,Record<LingxiLang,string>>={
 weibo:{zh:"微博",en:"Weibo",ja:"Weibo",ko:"웨이보",fr:"Weibo",de:"Weibo",es:"Weibo",pt:"Weibo",ar:"ويبو"},
 "xiaohongshu-title":{zh:"小红书标题",en:"Xiaohongshu title",ja:"小紅書タイトル",ko:"샤오홍슈 제목",fr:"Titre Xiaohongshu",de:"Xiaohongshu-Titel",es:"Título Xiaohongshu",pt:"Título Xiaohongshu",ar:"عنوان شياوهونغشو"},
 xiaohongshu:{zh:"小红书正文",en:"Xiaohongshu post",ja:"小紅書本文",ko:"샤오홍슈 본문",fr:"Post Xiaohongshu",de:"Xiaohongshu-Beitrag",es:"Publicación Xiaohongshu",pt:"Post Xiaohongshu",ar:"منشور شياوهونغشو"},
 "wechat-title":{zh:"公众号标题",en:"WeChat title",ja:"WeChatタイトル",ko:"위챗 제목",fr:"Titre WeChat",de:"WeChat-Titel",es:"Título WeChat",pt:"Título WeChat",ar:"عنوان ويتشات"},
 sms:{zh:"短信一条",en:"One SMS",ja:"SMS 1通",ko:"문자 1건",fr:"Un SMS",de:"Eine SMS",es:"Un SMS",pt:"Um SMS",ar:"رسالة SMS"},
 tweet:{zh:"X / 推文",en:"X post",ja:"Xポスト",ko:"X 게시물",fr:"Post X",de:"X-Beitrag",es:"Publicación X",pt:"Post X",ar:"منشور X"},
};
const t=(k:string,lang:LingxiLang)=>T[k]?.[lang]||T[k]?.en||k;
export default function WordCounterWorkbench(){
 const{lang}=useLingxiLang();
 const[text,setText]=useState("");
 const s=useMemo(()=>textStats(text),[text]);
 const cards:[string,number][]=[[t("chars",lang),s.chars],[t("noSpace",lang),s.charsNoSpace],[t("han",lang),s.han],
  [t("words",lang),s.englishWords],[t("lines",lang),s.lines],[t("paragraphs",lang),s.paragraphs],
  [t("sentences",lang),s.sentences],[t("bytes",lang),s.bytes]];
 return <section className="space-y-5" dir={lang==="ar"?"rtl":"ltr"}>
  <p className="rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-2 text-sm">{t("free",lang)}</p>
  <textarea value={text} onChange={e=>setText(e.target.value)} rows={10} placeholder={t("placeholder",lang)}
   className="w-full rounded-xl border border-white/20 bg-transparent p-4 leading-7"/>
  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
   {cards.map(([label,value])=><div key={label} className="rounded-xl border border-white/15 p-3 text-center">
    <div className="text-2xl font-bold">{value.toLocaleString()}</div><div className="text-xs opacity-70">{label}</div></div>)}
  </div>
  <p className="text-sm">{t("reading",lang)} {s.readingMinutes<1?"<1":s.readingMinutes.toFixed(1)} {t("minutes",lang)}
   {" · "}{t("speaking",lang)} {s.speakingMinutes<1?"<1":s.speakingMinutes.toFixed(1)} {t("minutes",lang)}</p>
  <div>
   <h3 className="mb-2 text-sm font-semibold">{t("limits",lang)}</h3>
   <div className="space-y-2">{TEXT_LIMITS.map(({id,limit})=>{
    const over=s.chars-limit;
    return <div key={id} className="flex items-center gap-3 text-sm">
     <span className="w-28 shrink-0">{LIMIT_NAMES[id][lang]||LIMIT_NAMES[id].en}</span>
     <div className="h-2 flex-1 rounded bg-white/10"><div className={`h-2 rounded ${over>0?"bg-red-500":"bg-emerald-500"}`} style={{width:`${Math.min(100,s.chars/limit*100)}%`}}/></div>
     <span className={over>0?"text-red-400":"opacity-70"}>{s.chars}/{limit}{over>0?` · ${t("over",lang)} ${over}`:""}</span></div>})}
   </div>
  </div>
  {(s.topChars.length>0||s.topWords.length>0)&&<div className="grid gap-4 sm:grid-cols-2 text-sm">
   {s.topChars.length>0&&<div><h3 className="mb-1 font-semibold">{t("topChars",lang)}</h3>
    <p>{s.topChars.map(([c,n])=>`${c}×${n}`).join("  ")}</p></div>}
   {s.topWords.length>0&&<div><h3 className="mb-1 font-semibold">{t("topWords",lang)}</h3>
    <p dir="ltr">{s.topWords.map(([w,n])=>`${w}×${n}`).join("  ")}</p></div>}
  </div>}
  {text&&<button type="button" onClick={()=>setText("")} className="rounded-xl border border-white/20 px-4 py-2 text-sm">{t("clear",lang)}</button>}
 </section>;
}
