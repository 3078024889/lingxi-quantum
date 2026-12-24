"use client";
/* 视频画面 AI 痕迹抽样（极致版）：均匀抽 5 帧（旧版 3 帧）、带缩略图与
   中位分/波动范围、友好报错（不再把英文工程错误原样抛给用户）、
   结果回传父组件做批量汇总。仍如实声明：只抽样画面，不查动作与声音，
   不能断定整段视频真伪。模型与图片检测共用同一本机分类器，不重复下载。 */
import {useState} from "react";
import type {LingxiLang} from "@/lib/lingxi-i18n";
import {loadClassifier} from "@/components/tools/OptionalAIImageAnalysis";
import {syntheticScore,indicatorText,indicatorPercent} from "@/lib/media/ai-indicator-bands";

type Row={second:number;fakeScore:number|null;thumb:string};
const MAX_BYTES=250*1024*1024;
const T:Record<string,Record<LingxiLang,string>>={
 title:{zh:"视频画面 AI 痕迹抽样",en:"AI-trace sampling of video frames",ja:"動画フレームのAI痕跡サンプリング",ko:"영상 프레임 AI 흔적 샘플링",fr:"Échantillonnage des images de la vidéo",de:"Stichproben der Videobilder",es:"Muestreo de fotogramas del vídeo",pt:"Amostragem de quadros do vídeo",ar:"فحص عينة من إطارات الفيديو"},
 lead:{zh:"在视频里均匀抽取 5 个画面逐个分析，寻找可能的 AI 生成痕迹。只看画面，不查动作和声音；首次使用需联网准备检测模型，之后保存在浏览器。",en:"Samples 5 evenly spaced frames and checks each for possible AI-generation traces. Picture only — motion and audio are not assessed. First use downloads the detector model, then it is cached.",ja:"動画から均等に5フレームを抽出して分析します。映像のみで動き・音声は対象外。初回はモデル取得が必要です。",ko:"영상에서 균등하게 5개 프레임을 뽑아 분석합니다. 화면만 검사하며 움직임·소리는 제외됩니다. 첫 사용 시 모델을 받습니다.",fr:"Échantillonne 5 images réparties dans la vidéo. Image seule : ni mouvement ni audio. Premier usage : téléchargement du modèle.",de:"Analysiert 5 gleichmäßig verteilte Bilder. Nur Bild, keine Bewegung/kein Ton. Beim ersten Mal wird das Modell geladen.",es:"Analiza 5 fotogramas repartidos por el vídeo. Solo imagen, sin movimiento ni audio. El primer uso descarga el modelo.",pt:"Analisa 5 quadros distribuídos pelo vídeo. Só imagem, sem movimento nem áudio. O primeiro uso baixa o modelo.",ar:"يحلل 5 إطارات موزعة على الفيديو. الصورة فقط دون الحركة والصوت، ويُزَّل النموذج أول مرة."},
 run:{zh:"分析 5 个画面",en:"Analyze 5 frames",ja:"5フレームを分析",ko:"5개 프레임 분석",fr:"Analyser 5 images",de:"5 Bilder analysieren",es:"Analizar 5 fotogramas",pt:"Analisar 5 quadros",ar:"تحليل 5 إطارات"},
 busy:{zh:"抽帧与分析中…",en:"Sampling and analyzing…",ja:"抽出・分析中…",ko:"추출·분석 중…",fr:"Échantillonnage et analyse…",de:"Bilder werden analysiert…",es:"Analizando…",pt:"Analisando…",ar:"جارٍ التحليل…"},
 median:{zh:"5 帧中位参考分",en:"Median of 5 frames",ja:"5フレーム中央値",ko:"5프레임 중앙값",fr:"Médiane des 5 images",de:"Median der 5 Bilder",es:"Mediana de 5 fotogramas",pt:"Mediana dos 5 quadros",ar:"وسيط الإطارات الخمسة"},
 range:{zh:"波动范围",en:"range",ja:"範囲",ko:"범위",fr:"plage",de:"Spanne",es:"rango",pt:"variação",ar:"النطاق"},
 unclear:{zh:"暂时无法明确判断",en:"No clear conclusion",ja:"明確に判定できません",ko:"명확히 판단할 수 없음",fr:"Conclusion incertaine",de:"Keine klare Aussage",es:"Sin conclusión clara",pt:"Sem conclusão clara",ar:"لا نتيجة واضحة"},
 note:{zh:"只抽样了 5 个画面。分数是参考分档，不能证明整段视频的真伪；请结合上方来源签名、发布账号与原始出处一起核对，不要凭分数指控他人。",en:"Only 5 sampled frames were checked. Scores are reference bands, not proof about the whole video — combine with the provenance check above and the original source; never accuse anyone on a score alone.",ja:"5フレームのみの抽出です。スコアは参考で、動画全体の真偽の証明にはなりません。出典と合わせて確認してください。",ko:"5개 프레임만 검사했습니다. 점수는 참고용이며 전체 영상의 진위를 증명하지 않습니다. 출처와 함께 확인하세요.",fr:"Seules 5 images échantillonnées. Les scores sont indicatifs, pas une preuve sur toute la vidéo ; croisez avec la provenance.",de:"Nur 5 Stichprobenbilder. Scores sind Richtwerte, kein Beweis fürs ganze Video — mit Herkunft und Quelle abgleichen.",es:"Solo 5 fotogramas de muestra. Las puntuaciones son orientativas, no prueban todo el vídeo; contrasta con la procedencia.",pt:"Apenas 5 quadros de amostra. As pontuações são referência, não prova sobre o vídeo inteiro; confira a procedência.",ar:"تم فحص 5 إطارات فقط. الدرجات مرجعية وليست دليلًا على الفيديو كاملًا؛ قارنها بمعلومات المصدر."},
 fail:{zh:"这次没能完成画面分析：可能是浏览器解不了这个视频编码，或模型下载中断。来源签名结果仍可参考；可换 MP4 再试，或检查网络后重试。",en:"Frame analysis could not finish: this browser may not decode the video codec, or the model download was interrupted. The provenance result above still stands; try an MP4 or retry on a stable connection.",ja:"分析を完了できませんでした。ブラウザがコーデックを解釈できないか、モデル取得が中断された可能性があります。MP4で再試行してください。",ko:"분석을 마치지 못했습니다. 브라우저가 코덱을 못 읽거나 모델 다운로드가 끊겼을 수 있습니다. MP4로 다시 시도하세요.",fr:"Analyse inachevée : codec non décodable par ce navigateur ou téléchargement du modèle interrompu. Essayez un MP4.",de:"Analyse nicht abgeschlossen: Codec im Browser nicht lesbar oder Modell-Download unterbrochen. MP4 versuchen.",es:"Análisis incompleto: códec no legible en este navegador o descarga del modelo interrumpida. Prueba con MP4.",pt:"Análise incompleta: codec ilegível neste navegador ou download do modelo interrompido. Tente MP4.",ar:"لم يكتمل التحليل: قد لا يدعم المتصفح ترميز الفيديو أو انقطع تنزيل النموذج. جرّب MP4."},
 tooBig:{zh:"视频超过 250MB，画面抽样跳过；来源签名核验不受影响。",en:"Over 250 MB — frame sampling skipped; the provenance check above is unaffected.",ja:"250MB超のため抽出を省略。出典確認には影響しません。",ko:"250MB 초과로 프레임 검사를 건너뜁니다. 출처 확인은 그대로입니다.",fr:"Plus de 250 Mo : échantillonnage ignoré, provenance inchangée.",de:"Über 250 MB: Stichprobe übersprungen, Herkunftsprüfung bleibt.",es:"Más de 250 MB: se omite el muestreo; la procedencia sigue válida.",pt:"Acima de 250 MB: amostragem ignorada; procedência mantida.",ar:"أكبر من 250MB: تم تخطي فحص الإطارات، وفحص المصدر كما هو."},
};
function waitForMedia(video:HTMLVideoElement,eventName:"loadedmetadata"|"seeked",timeoutMs:number):Promise<void>{
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>finish(new Error("timeout")),timeoutMs);
  function finish(error?:Error){clearTimeout(timer);video.removeEventListener(eventName,ok);video.removeEventListener("error",fail);error?reject(error):resolve()}
  function ok(){finish()}
  function fail(){finish(new Error("decode"))}
  video.addEventListener(eventName,ok,{once:true});video.addEventListener("error",fail,{once:true});
 });
}
async function frameBlob(video:HTMLVideoElement):Promise<{blob:Blob;thumb:string}>{
 const canvas=document.createElement("canvas");
 const w=320,h=Math.max(1,Math.round(video.videoHeight*w/video.videoWidth));
 canvas.width=w;canvas.height=h;
 const context=canvas.getContext("2d");if(!context)throw Error("canvas");
 context.drawImage(video,0,0,w,h);
 const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("frame")), "image/jpeg",0.9));
 return {blob,thumb:canvas.toDataURL("image/jpeg",0.6)};
}
export default function OptionalAIVideoFrameAnalysis({file,lang,onScore}:{file:File;lang:LingxiLang;onScore?:(score:number|null)=>void}){
 const t=(k:string)=>T[k]?.[lang]||T[k]?.en||k;
 const [state,setState]=useState<"idle"|"loading"|"done"|"error">("idle");
 const [rows,setRows]=useState<Row[]>([]);
 async function analyze(){
  setState("loading");setRows([]);
  let url="";const video=document.createElement("video");
  try{
   if(file.size>MAX_BYTES)throw Error("tooBig");
   video.preload="auto";video.muted=true;video.playsInline=true;
   const ready=waitForMedia(video,"loadedmetadata",20000);
   url=URL.createObjectURL(file);video.src=url;video.load();await ready;
   if(!Number.isFinite(video.duration)||video.duration<0.3||!video.videoWidth||!video.videoHeight)throw Error("decode");
   const model=await loadClassifier();
   const result:Row[]=[];
   for(const ratio of [0.1,0.3,0.5,0.7,0.9]){
    const second=Math.max(0.1,Math.min(video.duration-0.1,video.duration*ratio));
    const seeked=waitForMedia(video,"seeked",20000);
    video.currentTime=second;await seeked;
    const {blob,thumb}=await frameBlob(video);
    const output=await model(blob);
    const classes=(Array.isArray(output)?output:[output]).filter(p=>p&&typeof p.label==="string"&&Number.isFinite(p.score));
    if(!classes.length)throw Error("model");
    result.push({second,fakeScore:syntheticScore(classes),thumb});
    setRows([...result]);
   }
   const scores=result.map(r=>r.fakeScore).filter((s):s is number=>s!==null).sort((a,b)=>a-b);
   onScore?.(scores.length?scores[Math.floor(scores.length/2)]:null);
   setState("done");
  }catch(e){
   onScore?.(null);setState("error");
   if(e instanceof Error&&e.message==="tooBig")setRows([]);
  }finally{video.pause();video.removeAttribute("src");video.load();if(url)URL.revokeObjectURL(url)}
 }
 const scores=rows.map(r=>r.fakeScore).filter((s):s is number=>s!==null).sort((a,b)=>a-b);
 const median=scores.length?scores[Math.floor(scores.length/2)]:null;
 return <div className="mt-3 space-y-2 border-t pt-3 text-sm">
  <p className="font-semibold">{t("title")}</p>
  <p className="opacity-80">{t("lead")}</p>
  <button type="button" className="rounded-lg border px-3 py-2 disabled:opacity-60" disabled={state==="loading"} onClick={()=>void analyze()}>{state==="loading"?`${t("busy")} ${rows.length}/5`:t("run")}</button>
  {state==="error"&&<p role="alert">{file.size>MAX_BYTES?t("tooBig"):t("fail")}</p>}
  {rows.length>0&&<div aria-live="polite" className="space-y-2">
   <div className="flex flex-wrap gap-2">{rows.map((r,i)=><figure key={i} className="w-28">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={r.thumb} alt="" className="w-28 rounded-lg border"/>
    <figcaption className="mt-1 text-xs">{r.second.toFixed(1)}s — {r.fakeScore===null?t("unclear"):`${indicatorText(r.fakeScore,lang)} · ${indicatorPercent(r.fakeScore)}`}</figcaption>
   </figure>)}</div>
   {state==="done"&&median!==null&&<p className="font-medium">{t("median")}：{indicatorText(median,lang)} · {indicatorPercent(median)}{scores.length>1?`（${t("range")} ${indicatorPercent(scores[0])}–${indicatorPercent(scores[scores.length-1])}）`:""}</p>}
   {state==="done"&&<p className="opacity-75">{t("note")}</p>}
  </div>}
 </div>;
}
