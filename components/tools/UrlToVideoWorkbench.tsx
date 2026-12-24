"use client";
/* 网页链接转竖屏视频（合规复活版）：
   - 只把「你自己的 / 已获授权的」公开网页标题、简介、封面做成推广短视频；
   - 不下载、不搬运他人视频，不绕过登录/付费墙/平台访问控制；
   - 读取网页走既有 /api/tools/promotion-source（服务端已按 url-to-video 计次，
     自带 SSRF 防护与滥用限流）；成片在浏览器本地用 Canvas 渲染，不上传素材。
   - 也可完全手动填写标题+上传封面，零联网。 */
import {useEffect,useRef,useState} from "react";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import {claimToolStart,ToolAccessError,toolAccessMessage} from "@/lib/tools/commerce/tool-start-client";
import VideoLongtailQuota from "@/components/tools/VideoLongtailQuota";

const T:Record<string,Record<LingxiLang,string>>={
 title:{zh:"把你的网页做成竖屏视频",en:"Turn your web page into a vertical video",ja:"あなたのウェブページを縦型動画に",ko:"내 웹페이지를 세로 영상으로",fr:"Transformez votre page web en vidéo verticale",de:"Ihre Webseite als Hochformat-Video",es:"Convierte tu página web en vídeo vertical",pt:"Transforme sua página em vídeo vertical",ar:"حوّل صفحتك إلى فيديو عمودي"},
 lead:{zh:"粘贴你自己或已获授权的公开网页链接，自动读取标题与简介，生成 720×1280 竖屏推广视频，适合抖音、小红书、视频号。也可以不填链接，手动写标题、上传封面图。",en:"Paste a public page you own or are licensed to promote. We read its title and summary and render a 720×1280 vertical promo video. Or skip the link and type a title and upload a cover.",ja:"自分が所有・許可を持つ公開ページのリンクを貼ると、タイトルと概要から720×1280の縦型宣伝動画を作ります。手動入力も可能です。",ko:"본인 소유이거나 사용 허가받은 공개 페이지 링크를 붙이면 제목과 요약을 읽어 720×1280 세로 홍보 영상을 만듭니다. 직접 입력도 가능합니다.",fr:"Collez une page publique que vous possédez ou pouvez promouvoir : titre et résumé deviennent une vidéo verticale 720×1280. Saisie manuelle possible.",de:"Fügen Sie eine eigene oder lizenzierte öffentliche Seite ein: Titel und Zusammenfassung werden ein 720×1280 Hochformat-Video. Manuelle Eingabe geht auch.",es:"Pega una página pública tuya o con licencia: su título y resumen se convierten en un vídeo vertical 720×1280. También puedes escribirlo a mano.",pt:"Cole uma página pública sua ou licenciada: título e resumo viram um vídeo vertical 720×1280. Também pode preencher manualmente.",ar:"الصق صفحة عامة تملكها أو لديك ترخيصها، وسنحوّل عنوانها وملخصها إلى فيديو عمودي 720×1280. يمكنك أيضًا الإدخال يدويًا."},
 rights:{zh:"我确认：这个网页和其中的文字、图片是我自己的，或我已取得权利人授权用于制作和发布推广视频。我不会用它下载、搬运他人的视频，也不会绕过登录、付费墙等访问控制。",en:"I confirm this page and its text/images are mine, or I hold the rights holder's permission to make and publish a promo video. I will not use this to download or repost others' videos, nor bypass logins or paywalls.",ja:"このページと文章・画像は自分のものか、権利者の許可を得ていることを確認します。他人の動画のダウンロード・転載やログイン・有料壁の回避には使いません。",ko:"이 페이지와 글·이미지가 본인 것이거나 권리자 허가를 받았음을 확인합니다. 타인의 영상 다운로드·재게시나 로그인·유료벽 우회에 사용하지 않습니다.",fr:"Je confirme que cette page et ses textes/images sont à moi ou que j'ai l'autorisation du titulaire des droits. Je ne téléchargerai pas les vidéos d'autrui et ne contournerai ni connexion ni paywall.",de:"Ich bestätige: Diese Seite samt Text/Bildern gehört mir oder ich habe die Erlaubnis des Rechteinhabers. Kein Herunterladen fremder Videos, kein Umgehen von Login/Paywall.",es:"Confirmo que esta página y sus textos/imágenes son míos o tengo permiso del titular. No descargaré vídeos ajenos ni eludiré inicios de sesión o muros de pago.",pt:"Confirmo que esta página e seus textos/imagens são meus ou tenho permissão do titular. Não baixarei vídeos de terceiros nem contornarei login/paywall.",ar:"أؤكد أن هذه الصفحة ونصوصها وصورها ملكي أو لدي إذن صاحب الحقوق. لن أستخدمها لتنزيل فيديوهات الآخرين أو تجاوز تسجيل الدخول أو جدران الدفع."},
 fetch:{zh:"读取网页标题",en:"Read page title",ja:"ページを読み取る",ko:"페이지 읽기",fr:"Lire la page",de:"Seite lesen",es:"Leer la página",pt:"Ler a página",ar:"قراءة الصفحة"},
 fetching:{zh:"读取中…",en:"Reading…",ja:"読み取り中…",ko:"읽는 중…",fr:"Lecture…",de:"Wird gelesen…",es:"Leyendo…",pt:"Lendo…",ar:"جارٍ القراءة…"},
 headline:{zh:"视频标题",en:"Video headline",ja:"動画タイトル",ko:"영상 제목",fr:"Titre de la vidéo",de:"Video-Titel",es:"Título del vídeo",pt:"Título do vídeo",ar:"عنوان الفيديو"},
 sub:{zh:"副标题 / 简介",en:"Subtitle / summary",ja:"サブタイトル",ko:"부제목",fr:"Sous-titre",de:"Untertitel",es:"Subtítulo",pt:"Subtítulo",ar:"العنوان الفرعي"},
 cover:{zh:"封面图（可选，本地不上传）",en:"Cover image (optional, stays on device)",ja:"カバー画像（任意）",ko:"커버 이미지(선택)",fr:"Image de couverture (optionnel)",de:"Titelbild (optional)",es:"Imagen de portada (opcional)",pt:"Imagem de capa (opcional)",ar:"صورة الغلاف (اختياري)"},
 style:{zh:"风格",en:"Style",ja:"スタイル",ko:"스타일",fr:"Style",de:"Stil",es:"Estilo",pt:"Estilo",ar:"الأسلوب"},
 dur:{zh:"时长",en:"Duration",ja:"長さ",ko:"길이",fr:"Durée",de:"Dauer",es:"Duración",pt:"Duração",ar:"المدة"},
 make:{zh:"生成视频",en:"Create video",ja:"動画を作成",ko:"영상 만들기",fr:"Créer la vidéo",de:"Video erstellen",es:"Crear vídeo",pt:"Criar vídeo",ar:"إنشاء الفيديو"},
 making:{zh:"生成中，请勿关闭页面…",en:"Rendering — keep this page open…",ja:"作成中…画面を閉じないでください",ko:"만드는 중… 페이지를 닫지 마세요",fr:"Rendu en cours, gardez la page ouverte…",de:"Wird erstellt — Seite offen lassen…",es:"Generando, no cierres la página…",pt:"Gerando, não feche a página…",ar:"جارٍ الإنشاء، لا تغلق الصفحة…"},
 download:{zh:"下载视频",en:"Download video",ja:"動画をダウンロード",ko:"영상 다운로드",fr:"Télécharger",de:"Video herunterladen",es:"Descargar vídeo",pt:"Baixar vídeo",ar:"تنزيل الفيديو"},
 needRights:{zh:"请先勾选上面的版权确认，再继续。",en:"Please tick the rights confirmation above first.",ja:"まず上の権利確認にチェックしてください。",ko:"먼저 위 권리 확인에 체크하세요.",fr:"Cochez d'abord la confirmation des droits ci-dessus.",de:"Bitte zuerst die Rechtebestätigung oben anhaken.",es:"Marca primero la confirmación de derechos.",pt:"Marque primeiro a confirmação de direitos.",ar:"يرجى تأكيد الحقوق أعلاه أولًا."},
 needTitle:{zh:"先填一个视频标题，或读取网页自动带出标题。",en:"Add a headline first, or read a page to fill it in.",ja:"タイトルを入力するか、ページを読み取ってください。",ko:"제목을 입력하거나 페이지를 읽어오세요.",fr:"Ajoutez un titre ou lisez une page.",de:"Titel eingeben oder Seite lesen.",es:"Añade un título o lee una página.",pt:"Adicione um título ou leia uma página.",ar:"أضف عنوانًا أو اقرأ صفحة أولًا."},
 fetchFail:{zh:"这个网页暂时读不到（可能需要登录、拒绝访问或不是公开页面）。你可以手动填写标题和简介，照样生成视频。",en:"That page could not be read (it may need a login, block access, or not be public). You can type the headline and summary manually instead.",ja:"このページは読み取れませんでした（ログイン必須・アクセス拒否など）。タイトルを手動入力すれば動画を作れます。",ko:"이 페이지를 읽을 수 없습니다(로그인 필요·접근 차단 등). 제목을 직접 입력하면 영상을 만들 수 있습니다.",fr:"Page illisible (connexion requise, accès bloqué ou non publique). Saisissez le titre manuellement.",de:"Seite nicht lesbar (Login nötig, Zugriff blockiert oder nicht öffentlich). Titel einfach manuell eingeben.",es:"No se pudo leer la página (login, bloqueo o no pública). Escribe el título a mano.",pt:"Não foi possível ler a página (login, bloqueio ou não pública). Digite o título manualmente.",ar:"تعذّرت قراءة الصفحة (قد تتطلب تسجيل دخول أو غير عامة). يمكنك إدخال العنوان يدويًا."},
 local:{zh:"成片在你的浏览器里生成，封面图不上传；视频底部会保留来源域名，方便观众找到原网页。",en:"Rendering happens in your browser; the cover never uploads. The source domain stays at the bottom so viewers can find the page.",ja:"動画はブラウザ内で生成され、カバーはアップロードされません。下部に出典ドメインが残ります。",ko:"영상은 브라우저에서 만들어지고 커버는 업로드되지 않습니다. 하단에 출처 도메인이 표시됩니다.",fr:"Rendu dans votre navigateur, couverture jamais envoyée. Le domaine source reste en bas de la vidéo.",de:"Erstellung im Browser, Titelbild wird nicht hochgeladen. Die Quell-Domain bleibt unten sichtbar.",es:"Se genera en tu navegador; la portada no se sube. El dominio de origen queda al pie.",pt:"Gerado no navegador; a capa não é enviada. O domínio de origem fica no rodapé.",ar:"يُنشأ الفيديو في متصفحك ولا تُرفع صورة الغلاف، ويبقى نطاق المصدر أسفل الفيديو."},
};
const STYLES=[{id:"ink",bg:"#101828",fg:"#ffffff",accent:"#f5c518"},{id:"paper",bg:"#faf7f0",fg:"#1a1a1a",accent:"#c0392b"},{id:"teal",bg:"#063f3a",fg:"#ffffff",accent:"#2ee6a8"}] as const;

function wrap(ctx:CanvasRenderingContext2D,text:string,maxW:number,maxLines:number){
 const words=text.split(/\s+/).filter(Boolean);const lines:string[]=[];let cur="";
 const push=(s:string)=>{if(lines.length<maxLines)lines.push(s)};
 for(const w of words.length?words:[text]){
  // CJK without spaces: fall back to per-character packing
  if(ctx.measureText(w).width>maxW){for(const ch of w){if(ctx.measureText(cur+ch).width>maxW){push(cur);cur=ch}else cur+=ch}continue}
  const next=cur?`${cur} ${w}`:w;
  if(ctx.measureText(next).width>maxW&&cur){push(cur);cur=w}else cur=next;
 }
 if(cur)push(cur);
 return lines.slice(0,maxLines);
}

export default function UrlToVideoWorkbench(){
 const {lang}=useLingxiLang();const t=(k:string)=>T[k]?.[lang]||T[k]?.en||k;
 const [url,setUrl]=useState(""),[agreed,setAgreed]=useState(false),[headline,setHeadline]=useState(""),[sub,setSub]=useState(""),[host,setHost]=useState("");
 const [style,setStyle]=useState<(typeof STYLES)[number]>(STYLES[0]),[seconds,setSeconds]=useState(8);
 const [busy,setBusy]=useState<""|"fetch"|"render">(""),[error,setError]=useState(""),[outUrl,setOutUrl]=useState(""),[outName,setOutName]=useState("url-video.webm");
 const coverRef=useRef<HTMLImageElement|null>(null);const fetchedClaim=useRef(false);
 useEffect(()=>()=>{if(outUrl)URL.revokeObjectURL(outUrl)},[outUrl]);

 async function readPage(){
  if(!agreed){setError(t("needRights"));return}
  setBusy("fetch");setError("");
  try{
   const res=await fetch("/api/tools/promotion-source",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({url:url.trim(),accessRequestId:crypto.randomUUID(),operationId:crypto.randomUUID()})});
   const data=await res.json().catch(()=>({}));
   if(!res.ok||typeof data.html!=="string")throw new Error(String(data.error||"WEBPAGE_UNAVAILABLE"));
   fetchedClaim.current=true; // server already counted this use
   const doc=new DOMParser().parseFromString(data.html,"text/html");
   const meta=(sel:string)=>doc.querySelector(sel)?.getAttribute("content")?.trim()||"";
   setHeadline(meta('meta[property="og:title"]')||doc.title.trim());
   setSub(meta('meta[property="og:description"]')||meta('meta[name="description"]'));
   try{setHost(new URL(data.url||url).hostname)}catch{setHost("")}
   const img=meta('meta[property="og:image"]');
   if(img){const im=new Image();im.crossOrigin="anonymous";im.onload=()=>{coverRef.current=im};im.onerror=()=>{coverRef.current=null};im.src=img}
  }catch(e){
   const code=e instanceof Error?e.message:"";
   setError(["LOGIN_REQUIRED","DAILY_TOOL_FREE_USED","TOOL_PASS_REQUIRED"].includes(code)?toolAccessMessage(lang,code):t("fetchFail"));
  }finally{setBusy("")}
 }

 function pickCover(file:File|undefined){
  if(!file)return;const im=new Image();const u=URL.createObjectURL(file);
  im.onload=()=>{coverRef.current=im};im.src=u;
 }

 async function render(){
  if(!agreed){setError(t("needRights"));return}
  if(!headline.trim()){setError(t("needTitle"));return}
  setBusy("render");setError("");
  try{
   if(!fetchedClaim.current)await claimToolStart("url-to-video");
   const canvas=document.createElement("canvas");canvas.width=720;canvas.height=1280;
   const ctx=canvas.getContext("2d");if(!ctx)throw new Error("canvas");
   const stream=canvas.captureStream(30);
   const mime=["video/mp4","video/webm;codecs=vp9","video/webm"].find(m=>typeof MediaRecorder!=="undefined"&&MediaRecorder.isTypeSupported(m))||"";
   const rec=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:6_000_000}:undefined);
   const chunks:Blob[]=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   const done=new Promise<Blob>(resolve=>{rec.onstop=()=>resolve(new Blob(chunks,{type:rec.mimeType||"video/webm"}))});
   const draw=(p:number)=>{
    ctx.fillStyle=style.bg;ctx.fillRect(0,0,720,1280);
    const cover=coverRef.current;
    if(cover){const s=Math.max(720/cover.width,640/cover.height);const w=cover.width*s,h=cover.height*s;ctx.save();ctx.beginPath();ctx.rect(0,0,720,640);ctx.clip();ctx.drawImage(cover,(720-w)/2,(640-h)/2,w,h);ctx.restore()}
    ctx.fillStyle=style.accent;ctx.fillRect(56,cover?690:300,120,10);
    ctx.fillStyle=style.fg;ctx.textBaseline="top";
    const rise=Math.min(1,p*3),dy=(1-rise)*40;ctx.globalAlpha=rise;
    ctx.font="700 64px system-ui,'PingFang SC','Microsoft YaHei',sans-serif";
    wrap(ctx,headline.trim(),608,4).forEach((line,i)=>ctx.fillText(line,56,(cover?730:340)+dy+i*80));
    ctx.globalAlpha=.85;ctx.font="400 36px system-ui,'PingFang SC','Microsoft YaHei',sans-serif";
    wrap(ctx,sub.trim(),608,3).forEach((line,i)=>ctx.fillText(line,56,(cover?1070:760)+i*50));
    ctx.globalAlpha=1;
    if(host){ctx.font="400 30px system-ui,sans-serif";ctx.globalAlpha=.75;ctx.fillText(host,56,1190);ctx.globalAlpha=1}
    ctx.fillStyle=style.accent;ctx.fillRect(0,1272,720*p,8);
   };
   rec.start(200);
   const t0=performance.now();
   await new Promise<void>(resolve=>{const tick=(now:number)=>{const p=Math.min(1,(now-t0)/(seconds*1000));draw(p);if(p<1)requestAnimationFrame(tick);else resolve()};requestAnimationFrame(tick)});
   rec.stop();const blob=await done;
   setOutName(`url-video.${blob.type.includes("mp4")?"mp4":"webm"}`);
   setOutUrl(URL.createObjectURL(blob));
  }catch(e){
   setError(e instanceof ToolAccessError?toolAccessMessage(lang,e.code):t("fetchFail"));
  }finally{setBusy("")}
 }

 const inputCls="w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2.5 text-sm";
 return <div className="space-y-4">
  <VideoLongtailQuota extra={{zh:t("local"),en:t("local")}}/>
  <div><h2 className="text-lg font-semibold">{t("title")}</h2><p className="mt-1 text-sm leading-6 text-[var(--lx-muted)]">{t("lead")}</p></div>
  <label className="flex items-start gap-2 rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-3 text-sm leading-6">
   <input type="checkbox" className="mt-1" checked={agreed} onChange={e=>setAgreed(e.target.checked)}/><span>{t("rights")}</span>
  </label>
  <div className="flex flex-wrap gap-2">
   <input className={`${inputCls} min-w-64 flex-1`} inputMode="url" placeholder="https://your-site.example/page" value={url} onChange={e=>setUrl(e.target.value)}/>
   <button type="button" disabled={busy!==""||!url.trim()} onClick={()=>void readPage()} className="rounded-xl border px-4 py-2.5 text-sm disabled:opacity-50">{busy==="fetch"?t("fetching"):t("fetch")}</button>
  </div>
  <label className="block text-sm">{t("headline")}<input className={`${inputCls} mt-1`} maxLength={120} value={headline} onChange={e=>setHeadline(e.target.value)}/></label>
  <label className="block text-sm">{t("sub")}<textarea className={`${inputCls} mt-1`} rows={2} maxLength={240} value={sub} onChange={e=>setSub(e.target.value)}/></label>
  <div className="grid gap-3 sm:grid-cols-3">
   <label className="text-sm">{t("cover")}<input type="file" accept="image/*" className="mt-1 block w-full text-sm" onChange={e=>pickCover(e.target.files?.[0])}/></label>
   <label className="text-sm">{t("style")}<span className="mt-1 flex gap-2">{STYLES.map(s=><button key={s.id} type="button" aria-label={s.id} onClick={()=>setStyle(s)} className={`h-9 w-9 rounded-full border-2 ${style.id===s.id?"border-[var(--lx-ink)]":"border-transparent"}`} style={{background:s.bg,boxShadow:`inset 0 0 0 3px ${s.accent}`}}/>)}</span></label>
   <label className="text-sm">{t("dur")}<select className={`${inputCls} mt-1`} value={seconds} onChange={e=>setSeconds(Number(e.target.value))}>{[5,8,12].map(s=><option key={s} value={s}>{s}s</option>)}</select></label>
  </div>
  <button type="button" disabled={busy!==""} onClick={()=>void render()} className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-50">{busy==="render"?t("making"):t("make")}</button>
  {error&&<p role="alert" className="rounded-xl border border-[var(--lx-danger)] p-3 text-sm text-[var(--lx-danger)]">{error}</p>}
  {outUrl&&<div className="space-y-2"><video src={outUrl} controls playsInline className="mx-auto w-full max-w-72 rounded-2xl border"/><a href={outUrl} download={outName} className="inline-block rounded-xl border px-4 py-2 text-sm">{t("download")}（{outName}）</a></div>}
 </div>;
}
