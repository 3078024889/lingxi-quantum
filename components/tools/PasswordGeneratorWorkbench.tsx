"use client";
import {useEffect,useMemo,useState} from "react";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import {generatePasswordWith,generatePassphrase,passwordStrength} from "@/lib/tools/shared/password-generator";

/* 密码生成器极致版：免费不限次、纯本地加密随机，不走工具包门控。
   长度/字符集/排除易混/强度熵值与破解时长/批量/易记口令短语。 */
const T:Record<string,Record<LingxiLang,string>>={
 free:{zh:"免费不限次 · 在你的浏览器本地生成，不上传、不保存",en:"Free, unlimited · generated locally, never uploaded or saved",ja:"無料・無制限 · ローカル生成、送信・保存なし",ko:"무료 무제한 · 로컬 생성, 업로드·저장 없음",fr:"Gratuit illimité · local, aucun envoi ni stockage",de:"Kostenlos unbegrenzt · lokal, kein Upload",es:"Gratis ilimitado · local, sin subir ni guardar",pt:"Grátis ilimitado · local, sem enviar nem salvar",ar:"مجاني بلا حدود · محلي، لا رفع ولا حفظ"},
 length:{zh:"长度",en:"Length",ja:"長さ",ko:"길이",fr:"Longueur",de:"Länge",es:"Longitud",pt:"Comprimento",ar:"الطول"},
 lower:{zh:"小写字母",en:"Lowercase",ja:"小文字",ko:"소문자",fr:"Minuscules",de:"Kleinbuchstaben",es:"Minúsculas",pt:"Minúsculas",ar:"أحرف صغيرة"},
 upper:{zh:"大写字母",en:"Uppercase",ja:"大文字",ko:"대문자",fr:"Majuscules",de:"Großbuchstaben",es:"Mayúsculas",pt:"Maiúsculas",ar:"أحرف كبيرة"},
 digits:{zh:"数字",en:"Digits",ja:"数字",ko:"숫자",fr:"Chiffres",de:"Ziffern",es:"Dígitos",pt:"Dígitos",ar:"أرقام"},
 symbols:{zh:"符号",en:"Symbols",ja:"記号",ko:"기호",fr:"Symboles",de:"Symbole",es:"Símbolos",pt:"Símbolos",ar:"رموز"},
 ambiguous:{zh:"排除易混字符（l I O 0 1）",en:"Exclude look-alikes (l I O 0 1)",ja:"紛らわしい文字を除外",ko:"혼동 문자 제외",fr:"Exclure les caractères ambigus",de:"Verwechselbare Zeichen ausschließen",es:"Excluir caracteres ambiguos",pt:"Excluir caracteres ambíguos",ar:"استبعاد المحارف المتشابهة"},
 generate:{zh:"换一个",en:"Generate",ja:"生成",ko:"생성",fr:"Générer",de:"Generieren",es:"Generar",pt:"Gerar",ar:"إنشاء"},
 copy:{zh:"复制",en:"Copy",ja:"コピー",ko:"복사",fr:"Copier",de:"Kopieren",es:"Copiar",pt:"Copiar",ar:"نسخ"},
 copied:{zh:"已复制",en:"Copied",ja:"コピー済み",ko:"복사됨",fr:"Copié",de:"Kopiert",es:"Copiado",pt:"Copiado",ar:"تم النسخ"},
 batch:{zh:"批量生成",en:"Batch",ja:"一括生成",ko:"일괄 생성",fr:"Lot",de:"Stapel",es:"Lote",pt:"Lote",ar:"دفعة"},
 copyAll:{zh:"复制全部",en:"Copy all",ja:"すべてコピー",ko:"모두 복사",fr:"Tout copier",de:"Alle kopieren",es:"Copiar todo",pt:"Copiar tudo",ar:"نسخ الكل"},
 passphrase:{zh:"易记口令短语",en:"Memorable passphrase",ja:"覚えやすいパスフレーズ",ko:"기억하기 쉬운 암호구",fr:"Phrase secrète mémorable",de:"Merkbare Passphrase",es:"Frase de paso memorable",pt:"Frase secreta memorável",ar:"عبارة مرور سهلة التذكر"},
 words:{zh:"单词数",en:"Words",ja:"単語数",ko:"단어 수",fr:"Mots",de:"Wörter",es:"Palabras",pt:"Palavras",ar:"الكلمات"},
 strength:{zh:"强度",en:"Strength",ja:"強度",ko:"강도",fr:"Force",de:"Stärke",es:"Fortaleza",pt:"Força",ar:"القوة"},
 bits:{zh:"位熵",en:"bits of entropy",ja:"ビットのエントロピー",ko:"비트 엔트로피",fr:"bits d'entropie",de:"Bit Entropie",es:"bits de entropía",pt:"bits de entropia",ar:"بت إنتروبيا"},
 crack:{zh:"离线暴力破解预计",en:"Offline brute force ≈",ja:"オフライン総当たり約",ko:"오프라인 무차별 대입 약",fr:"Force brute hors ligne ≈",de:"Offline-Brute-Force ≈",es:"Fuerza bruta sin conexión ≈",pt:"Força bruta offline ≈",ar:"التخمين دون اتصال ≈"},
 years:{zh:"年",en:"years",ja:"年",ko:"년",fr:"ans",de:"Jahre",es:"años",pt:"anos",ar:"سنة"},
 instant:{zh:"很快（太弱）",en:"very fast (too weak)",ja:"すぐ（弱すぎ）",ko:"매우 빠름(약함)",fr:"très rapide (trop faible)",de:"sehr schnell (zu schwach)",es:"muy rápido (débil)",pt:"muito rápido (fraco)",ar:"سريع جدًا (ضعيف)"},
 levels:{zh:"很弱|弱|中等|强|极强",en:"Very weak|Weak|Fair|Strong|Excellent",ja:"非常に弱い|弱い|普通|強い|非常に強い",ko:"매우 약함|약함|보통|강함|매우 강함",fr:"Très faible|Faible|Moyen|Fort|Excellent",de:"Sehr schwach|Schwach|Mittel|Stark|Exzellent",es:"Muy débil|Débil|Regular|Fuerte|Excelente",pt:"Muito fraca|Fraca|Regular|Forte|Excelente",ar:"ضعيفة جدًا|ضعيفة|متوسطة|قوية|ممتازة"},
 tip:{zh:"每个网站用不同的密码，存进密码管理器；不要把密码发给任何人。",en:"Use a different password per site and store it in a password manager. Never share it.",ja:"サイトごとに違うパスワードを使い、管理アプリに保存しましょう。",ko:"사이트마다 다른 비밀번호를 쓰고 비밀번호 관리자에 저장하세요.",fr:"Un mot de passe différent par site, gardé dans un gestionnaire.",de:"Pro Seite ein eigenes Passwort, im Passwortmanager speichern.",es:"Una contraseña distinta por sitio, guardada en un gestor.",pt:"Uma senha diferente por site, guardada num gestor.",ar:"كلمة مرور مختلفة لكل موقع، واحفظها في مدير كلمات مرور."},
};
const t=(k:string,lang:LingxiLang)=>T[k]?.[lang]||T[k]?.en||k;
const btn="rounded-xl border border-white/20 px-4 py-2 text-sm";
export default function PasswordGeneratorWorkbench(){
 const{lang}=useLingxiLang();
 const[length,setLength]=useState(20),[lower,setLower]=useState(true),[upper,setUpper]=useState(true),
 [digits,setDigits]=useState(true),[symbols,setSymbols]=useState(true),[amb,setAmb]=useState(true),
 [password,setPassword]=useState(""),[batch,setBatch]=useState<string[]>([]),[batchCount,setBatchCount]=useState(10),
 [words,setWords]=useState(4),[msg,setMsg]=useState("");
 const options=useMemo(()=>({length,lower,upper,digits,symbols,excludeAmbiguous:amb}),[length,lower,upper,digits,symbols,amb]);
 useEffect(()=>{setPassword(generatePasswordWith(options))},[options]);
 const strength=passwordStrength(password,options);
 const copy=async(text:string)=>{try{await navigator.clipboard.writeText(text);setMsg(t("copied",lang))}catch{setMsg("")}};
 const check=(label:string,value:boolean,set:(v:boolean)=>void)=>(
  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={value} onChange={e=>set(e.target.checked)}/>{label}</label>);
 return <section className="space-y-5" dir={lang==="ar"?"rtl":"ltr"}>
  <p className="rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-2 text-sm">{t("free",lang)}</p>
  <div className="flex flex-wrap items-center gap-3">
   <input aria-label="password" readOnly value={password} dir="ltr" onFocus={e=>e.target.select()}
    className="min-w-64 flex-1 rounded-xl border border-white/20 bg-transparent p-4 font-mono text-lg"/>
   <button type="button" className={btn} onClick={()=>setPassword(generatePasswordWith(options))}>{t("generate",lang)}</button>
   <button type="button" className={btn} onClick={()=>void copy(password)}>{t("copy",lang)}</button>
  </div>
  <div>
   <div className="mb-1 flex justify-between text-sm"><span>{t("strength",lang)}：{t("levels",lang).split("|")[strength.level]} · {strength.bits} {t("bits",lang)}</span>
   <span>{t("crack",lang)} {strength.crackYears<1?t("instant",lang):`${strength.crackYears>1e12?">1e12":Math.round(strength.crackYears).toLocaleString()} ${t("years",lang)}`}</span></div>
   <div className="h-2 rounded bg-white/10"><div className="h-2 rounded bg-emerald-500 transition-all" style={{width:`${(strength.level+1)*20}%`}}/></div>
  </div>
  <label className="flex items-center gap-3 text-sm">{t("length",lang)} {length}
   <input type="range" min={8} max={64} value={length} onChange={e=>setLength(Number(e.target.value))} className="flex-1"/>
   <input type="number" min={8} max={128} value={length} onChange={e=>setLength(Math.min(128,Math.max(8,Number(e.target.value)||8)))} className="w-20 rounded-lg border border-white/20 bg-transparent p-2"/></label>
  <div className="flex flex-wrap gap-x-5 gap-y-2">
   {check(t("lower",lang),lower,setLower)}{check(t("upper",lang),upper,setUpper)}
   {check(t("digits",lang),digits,setDigits)}{check(t("symbols",lang),symbols,setSymbols)}
   {check(t("ambiguous",lang),amb,setAmb)}
  </div>
  <div className="flex flex-wrap items-center gap-3">
   <button type="button" className={btn} onClick={()=>setBatch(Array.from({length:batchCount},()=>generatePasswordWith(options)))}>{t("batch",lang)}</button>
   <input type="number" min={2} max={100} value={batchCount} onChange={e=>setBatchCount(Math.min(100,Math.max(2,Number(e.target.value)||2)))} className="w-20 rounded-lg border border-white/20 bg-transparent p-2"/>
   {batch.length>0&&<button type="button" className={btn} onClick={()=>void copy(batch.join("\n"))}>{t("copyAll",lang)}</button>}
  </div>
  {batch.length>0&&<textarea readOnly rows={Math.min(10,batch.length)} value={batch.join("\n")} dir="ltr" className="w-full rounded-xl border border-white/20 bg-transparent p-3 font-mono text-sm"/>}
  <div className="flex flex-wrap items-center gap-3">
   <button type="button" className={btn} onClick={()=>setPassword(generatePassphrase(words))}>{t("passphrase",lang)}</button>
   <label className="flex items-center gap-2 text-sm">{t("words",lang)}
    <input type="number" min={3} max={8} value={words} onChange={e=>setWords(Math.min(8,Math.max(3,Number(e.target.value)||4)))} className="w-16 rounded-lg border border-white/20 bg-transparent p-2"/></label>
  </div>
  <p role="status" aria-live="polite" className="text-sm">{msg}</p>
  <p className="text-sm opacity-70">{t("tip",lang)}</p>
 </section>;
}
