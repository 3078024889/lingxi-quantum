"use client";
import {useEffect,useMemo,useRef,useState,type PointerEvent} from "react";
import FileDropzone from "@/components/tools/FileDropzone";
import {PRESERVE_VIDEO_FRAME_TIMING} from "@/lib/tools/media/video-frame-timing";
import PaidActionButton from "@/components/tools/PaidActionButton";
import {isFreeLocalAcceptanceTool} from "@/lib/tools/commerce/free-acceptance";
import {claimToolStart, TOOL_PASS_ENFORCED, ToolAccessError, toolAccessMessage} from "@/lib/tools/commerce/tool-start-client";

import RemoteMediaImporter from "@/components/tools/RemoteMediaImporter";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import ResultFileActions from './ResultFileActions';
import {draftFiles,loadPaidTaskDraft,newPaidTaskDraftId,savePaidTaskDraft} from "@/lib/tools/workspace/paid-task-draft";

type MediaItem={file:File;duration:number;width:number;height:number;key:string};
type Box={x:number;y:number;w:number;h:number};
type Drag={id:number;x:number;y:number;box:Box;mode:"draw"|"move"|"size"};
type Output={name:string;url:string;blob:Blob};
type Failure={name:string;reason:string};
type FfmpegHandle={terminate:()=>void};
type C={hero:string;lead:string;rights:string;x:string;y:string;w:string;h:string;billing:string;working:string;cancel:string;price:string;done:string;download:string;truth:string;metaFail:string;formatFail:string;partial:string};
const D:Record<LingxiLang,C>={
 zh:{hero:"上传视频，框出固定水印区域，开始处理",lead:"支持单个或批量视频，同一批默认使用同一水印位置。",rights:"请使用你拥有权利的原始视频、平台官方导出文件或直接媒体链接。本工具不会绕过平台访问控制。",x:"左侧 X",y:"顶部 Y",w:"宽度",h:"高度",billing:"视频总时长（分钟）",working:"正在处理…",cancel:"取消当前处理",price:"开始处理",done:"处理完成",download:"下载",truth:"适合处理固定位置的文字、贴纸或水印区域。移动水印或复杂遮挡暂不适合使用这个工具。",metaFail:"无法读取视频信息",formatFail:"当前浏览器无法读取该视频格式",partial:"部分视频失败，已保留成功结果"},
 en:{hero:"Upload a video, mark a fixed watermark area, then process locally",lead:"Single or batch video is supported. One batch uses the same area by default. Video processing stays on this device whenever the browser supports it.",rights:"Use original videos, official platform exports or direct media URLs that you have rights to use. This tool does not bypass platform access controls.",x:"Left X",y:"Top Y",w:"Width",h:"Height",billing:"Video minutes",working:"Processing…",cancel:"Cancel current process",price:"Start processing",done:"Processing finished",download:"Download",truth:"Designed for fixed-position text, stickers or watermark regions. Moving watermarks and complex occlusion require frame-by-frame restoration; this tool does not present a fixed-area filter as AI seamless restoration.",metaFail:"Could not read video metadata",formatFail:"This browser cannot read the video format",partial:"Some videos failed. Successful results were kept."},
 ja:{hero:"動画をアップロードし固定水印領域を指定、ブラウザ内で処理",lead:"単体・一括に対応。同じバッチは同じ領域を使います。動画本体はこの端末 で処理します。",rights:"権利のある原本、公式書き出し、直接メディア URL を使用してください。アクセス制御は回避しません。",x:"左 X",y:"上 Y",w:"幅",h:"高さ",billing:"動画の分数",working:"処理中…",cancel:"現在の処理をキャンセル",price:"料金を見る",done:"処理完了",download:"ダウンロード",truth:"固定位置の文字・ステッカー・水印向けです。移動水印や複雑な遮蔽はフレーム単位の修復が必要です。",metaFail:"動画情報を読み取れません",formatFail:"このブラウザでは動画形式を読めません",partial:"一部の動画に失敗しました。成功結果は保持されています。"},
 ko:{hero:"영상을 업로드하고 고정 워터마크 영역을 지정한 뒤 브라우저에서 처리",lead:"단일/일괄 영상을 지원합니다. 같은 일괄 작업은 같은 영역을 사용합니다. 영상은 이 기기에서 처리됩니다.",rights:"사용 권한이 있는 원본, 공식 내보내기 또는 직접 미디어 URL을 사용하세요. 접근 제어를 우회하지 않습니다.",x:"왼쪽 X",y:"위 Y",w:"너비",h:"높이",billing:"영상 분",working:"처리 중…",cancel:"현재 처리 취소",price:"가격 보기",done:"처리 완료",download:"다운로드",truth:"고정 위치의 텍스트·스티커·워터마크에 적합합니다. 이동 워터마크나 복잡한 가림은 프레임 단위 복원이 필요합니다.",metaFail:"영상 정보를 읽을 수 없습니다",formatFail:"브라우저가 영상 형식을 읽을 수 없습니다",partial:"일부 영상이 실패했습니다. 성공 결과는 유지했습니다."},
 fr:{hero:"Importez la vidéo, marquez une zone fixe puis traitez localement",lead:"Vidéo unique ou lot. Une même zone est utilisée par défaut pour le lot. La vidéo est traitée dans le navigateur.",rights:"Utilisez des vidéos dont vous détenez les droits, des exports officiels ou des URL média directes. Aucun contrôle d’accès n’est contourné.",x:"Gauche X",y:"Haut Y",w:"Largeur",h:"Hauteur",billing:"Minutes vidéo",working:"Traitement…",cancel:"Annuler le traitement",price:"Voir le prix",done:"Traitement terminé",download:"Télécharger",truth:"Adapté aux textes, autocollants ou filigranes fixes. Les filigranes mobiles et occultations complexes demandent une restauration image par image.",metaFail:"Impossible de lire les informations vidéo",formatFail:"Ce navigateur ne peut pas lire ce format vidéo",partial:"Certaines vidéos ont échoué. Les résultats réussis sont conservés."},
 de:{hero:"Video hochladen, festen Wasserzeichenbereich markieren und lokal verarbeiten",lead:"Einzel- und Stapelvideos werden unterstützt. Ein Stapel nutzt standardmäßig denselben Bereich. Die Verarbeitung läuft auf diesem Gerät.",rights:"Nur eigene Videos, offizielle Exporte oder direkte Medien-URLs verwenden. Zugriffskontrollen werden nicht umgangen.",x:"Links X",y:"Oben Y",w:"Breite",h:"Höhe",billing:"Videominuten",working:"Verarbeitung…",cancel:"Aktuelle Verarbeitung abbrechen",price:"Preis anzeigen",done:"Verarbeitung abgeschlossen",download:"Herunterladen",truth:"Für fest positionierte Texte, Sticker oder Wasserzeichen. Bewegte Wasserzeichen und komplexe Überdeckungen brauchen Frame-für-Frame-Restaurierung.",metaFail:"Videoinformationen konnten nicht gelesen werden",formatFail:"Browser kann dieses Videoformat nicht lesen",partial:"Einige Videos sind fehlgeschlagen. Erfolgreiche Ergebnisse bleiben erhalten."},
 es:{hero:"Sube el vídeo, marca una zona fija y procesa localmente",lead:"Admite uno o varios vídeos. Un lote usa la misma zona por defecto. El vídeo se procesa en este dispositivo.",rights:"Usa vídeos propios, exportaciones oficiales o URLs directas con derechos de uso. No se evitan controles de acceso.",x:"Izquierda X",y:"Arriba Y",w:"Ancho",h:"Alto",billing:"Minutos de vídeo",working:"Procesando…",cancel:"Cancelar proceso",price:"Ver precio",done:"Proceso terminado",download:"Descargar",truth:"Pensado para texto, pegatinas o marcas fijas. Marcas móviles y oclusiones complejas requieren restauración cuadro a cuadro.",metaFail:"No se pudo leer la información del vídeo",formatFail:"El navegador no puede leer este formato",partial:"Algunos vídeos fallaron. Se conservaron los resultados correctos."},
 pt:{hero:"Envie o vídeo, marque uma área fixa e processe localmente",lead:"Suporta vídeo único ou lote. Um lote usa a mesma área por padrão. O vídeo é processado neste dispositivo.",rights:"Use vídeos próprios, exportações oficiais ou URLs diretas com direito de uso. O acesso da plataforma não é contornado.",x:"Esquerda X",y:"Topo Y",w:"Largura",h:"Altura",billing:"Minutos de vídeo",working:"Processando…",cancel:"Cancelar processamento",price:"Ver preço",done:"Processamento concluído",download:"Baixar",truth:"Indicado para textos, adesivos ou marcas fixas. Marcas móveis e oclusões complexas exigem restauração quadro a quadro.",metaFail:"Não foi possível ler as informações do vídeo",formatFail:"O navegador não consegue ler este formato",partial:"Alguns vídeos falharam. Os resultados concluídos foram preservados."},
 ar:{hero:"ارفع الفيديو وحدد منطقة علامة مائية ثابتة ثم عالج محليًا",lead:"يدعم فيديو واحدًا أو دفعة. تستخدم الدفعة المنطقة نفسها افتراضيًا. تتم المعالجة على هذا الجهاز.",rights:"استخدم فيديوهات تملك حقوقها أو صادرات رسمية أو روابط وسائط مباشرة. لا يتم تجاوز قيود الوصول.",x:"يسار X",y:"أعلى Y",w:"العرض",h:"الارتفاع",billing:"دقائق الفيديو",working:"جارٍ المعالجة…",cancel:"إلغاء المعالجة الحالية",price:"عرض السعر",done:"اكتملت المعالجة",download:"تنزيل",truth:"مناسب للنصوص أو الملصقات أو العلامات الثابتة. العلامات المتحركة والحجب المعقد يحتاجان إلى ترميم إطار بإطار.",metaFail:"تعذر قراءة معلومات الفيديو",formatFail:"لا يستطيع المتصفح قراءة هذا التنسيق",partial:"فشلت بعض الفيديوهات وتم الاحتفاظ بالنتائج الناجحة."}
};
function mediaMetaOf(file:File,msg:string,formatMsg:string){return new Promise<{duration:number;width:number;height:number}>((resolve,reject)=>{const el=document.createElement("video"),u=URL.createObjectURL(file),cleanup=()=>{clearTimeout(timer);URL.revokeObjectURL(u);el.removeAttribute("src");el.load()},timer=setTimeout(()=>{cleanup();reject(new Error(msg))},15000);el.preload="metadata";el.onloadedmetadata=()=>{const duration=el.duration,width=el.videoWidth,height=el.videoHeight;cleanup();Number.isFinite(duration)&&duration>0&&width>0&&height>0?resolve({duration,width,height}):reject(new Error(msg))};el.onerror=()=>{cleanup();reject(new Error(formatMsg))};el.src=u})}
export default function VideoWatermarkWorkbench(){
 const{lang}=useLingxiLang();const c=D[lang]??D.en;
 const toolId="video-watermark-remover";
 const[items,setItems]=useState<MediaItem[]>([]),[preview,setPreview]=useState(""),[box,setBox]=useState<Box>({x:72,y:78,w:24,h:14}),[busy,setBusy]=useState(false),[progress,setProgress]=useState(""),[results,setResults]=useState<Output[]>([]),[failures,setFailures]=useState<Failure[]>([]),[error,setError]=useState(""),[draftId,setDraftId]=useState(""),[draftReady,setDraftReady]=useState(false);
 const approvedFiles=useRef(new WeakSet<File>());
 const currentItems=useRef<MediaItem[]>([]);
 const processAuthorizedInput=isFreeLocalAcceptanceTool(toolId)||
   (TOOL_PASS_ENFORCED&&items.length>0&&items.every(({file})=>approvedFiles.current.has(file)));
 const ff=useRef<FfmpegHandle|null>(null),resultUrls=useRef<string[]>([]),cancelled=useRef(false);
 const drag=useRef<Drag|null>(null);
 const previewVideo=useRef<HTMLVideoElement|null>(null);
 function pointerPosition(event:PointerEvent<HTMLDivElement>){
   const rect=event.currentTarget.getBoundingClientRect();
   return {
     x:Math.max(0,Math.min(100,(event.clientX-rect.left)*100/rect.width)),
     y:Math.max(0,Math.min(100,(event.clientY-rect.top)*100/rect.height)),
   };
 }
 function beginSelection(event:PointerEvent<HTMLDivElement>){
   if(busy||drag.current||event.button!==0)return;
   const point=pointerPosition(event);
   const handle=(event.target as HTMLElement).dataset.watermarkHandle;
   const mode=handle==="size"?"size":handle==="move"?"move":"draw";
   drag.current={id:event.pointerId,...point,box,mode};
   event.currentTarget.setPointerCapture(event.pointerId);
 }
 function updateSelection(event:PointerEvent<HTMLDivElement>){
   const start=drag.current;
   if(!start||start.id!==event.pointerId)return;
   const {x,y}=pointerPosition(event);
   const movedX=x-start.x,movedY=y-start.y;
   if(start.mode==="move"){
     setBox({...start.box,x:Math.max(0,Math.min(100-start.box.w,start.box.x+movedX)),y:Math.max(0,Math.min(100-start.box.h,start.box.y+movedY))});
   }else if(start.mode==="size"){
     setBox({...start.box,w:Math.min(100-start.box.x,Math.max(2,start.box.w+movedX)),h:Math.min(100-start.box.y,Math.max(2,start.box.h+movedY))});
   }else if(Math.abs(movedX)>=2&&Math.abs(movedY)>=2){
     setBox({x:Math.min(start.x,x),y:Math.min(start.y,y),w:Math.abs(movedX),h:Math.abs(movedY)});
   }
 }
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview);for(const u of resultUrls.current)URL.revokeObjectURL(u);try{ff.current?.terminate()}catch{}},[preview]);
 function clearResults(){for(const u of resultUrls.current)URL.revokeObjectURL(u);resultUrls.current=[];setResults([]);setFailures([])}
 async function inspectFile(file:File):Promise<MediaItem>{
  const metadata=await mediaMetaOf(file,c.metaFail,c.formatFail);
  return {file,...metadata,key:`${file.name}-${file.size}-${file.lastModified}`};
 }
 function replaceItems(next:MediaItem[]){
  const oldFirst=currentItems.current[0]?.file;
  currentItems.current=next;
  setItems(next);
  clearResults();
  const first=next[0]?.file;
  if(first!==oldFirst)setPreview(first?URL.createObjectURL(first):"");
 }
 async function hydrate(files:File[]){
  setError("");
  const next:MediaItem[]=[];
  for(const file of files.slice(0,10)){
   try{next.push(await inspectFile(file))}
   catch(error){setError(error instanceof Error?error.message:String(error))}
  }
  replaceItems(next);
 }
 async function addRemote(file:File){
  if(currentItems.current.length>=10)throw new Error("VIDEO_FILE_LIMIT");
  try{
   const item=await inspectFile(file);
   await claimToolStart(toolId);
   approvedFiles.current.add(file);
   setError("");
   replaceItems([...currentItems.current,item]);
  }catch(error){
   if(error instanceof ToolAccessError)setError(toolAccessMessage(lang,error.code));
   throw error;
  }
 }
 const units=useMemo(()=>items.reduce((n,x)=>n+Math.max(1,Math.ceil(x.duration/60)),0),[items]);
 // VIDEO_WATERMARK_PAID_DRAFT_V23
 useEffect(()=>{const id=new URLSearchParams(location.search).get("resumeDraft")||"";if(!id){setDraftReady(true);return}void(async()=>{const d=await loadPaidTaskDraft<any>(id),files=draftFiles(d);if(d?.toolId==="video-watermark-remover"&&files.length){setDraftId(id);if(d.state?.box)setBox(d.state.box);await hydrate(files)}setDraftReady(true)})()},[]);
 useEffect(()=>{if(!draftReady||!items.length)return;const id=draftId||newPaidTaskDraftId();if(!draftId)setDraftId(id);const tm=setTimeout(()=>void savePaidTaskDraft({id,toolId:"video-watermark-remover",files:items.map(x=>x.file),state:{box}}),150);return()=>clearTimeout(tm)},[items,box,draftId,draftReady]);
 async function processOne(item:MediaItem,index:number){
  let f:InstanceType<(typeof import("@ffmpeg/ffmpeg"))["FFmpeg"]>|null=null;
  try{
   const [{FFmpeg},{fetchFile}]=await Promise.all([import("@ffmpeg/ffmpeg"),import("@ffmpeg/util")]);f=new FFmpeg();ff.current=f;f.on("progress",({progress}:{progress:number})=>setProgress(`${index+1}/${items.length} · ${Math.round(progress*100)}%`));
   await f.load({coreURL:new URL("/media/ffmpeg-0.12.10/ffmpeg-core.js",location.origin).href,wasmURL:new URL("/media/ffmpeg-0.12.10/ffmpeg-core.wasm",location.origin).href});
   const ext=item.file.name.split(".").pop()||"mp4",input=`input-${index}.${ext}`,output=`output-${index}.mp4`;await f.writeFile(input,await fetchFile(item.file));
   const w=item.width,h=item.height;
   const px=Math.max(2,Math.min(w-10,Math.round(w*box.x/100))),py=Math.max(2,Math.min(h-10,Math.round(h*box.y/100)));
   const pw=Math.min(w-px-2,Math.max(8,Math.round(w*box.w/100))),ph=Math.min(h-py-2,Math.max(8,Math.round(h*box.h/100)));
   if(pw<8||ph<8)throw new Error("WATERMARK_REGION_INVALID");
   const code=await f.exec(["-i",input,"-vf",`delogo=x=${px}:y=${py}:w=${pw}:h=${ph}:show=0`,"-c:v","libx264","-preset","veryfast","-crf","20",...PRESERVE_VIDEO_FRAME_TIMING,"-c:a","aac","-b:a","160k",output]);
   if(code!==0)throw new Error(`FFMPEG_EXIT_${code}`);
   const data=await f.readFile(output),bytes=data instanceof Uint8Array?data:new TextEncoder().encode(String(data)),copy=new Uint8Array(bytes.length);copy.set(bytes);if(copy.byteLength===0)throw new Error("EMPTY_VIDEO_RESULT");
   const blob=new Blob([copy.buffer],{type:"video/mp4"}),url=URL.createObjectURL(blob);resultUrls.current.push(url);return{name:item.file.name,url,blob};
  }catch(e){throw e}
  finally{try{f?.terminate()}catch{}if(ff.current===f)ff.current=null}
 }
 async function run(){
  if(!items.length||busy)return;cancelled.current=false;setBusy(true);setError("");setProgress(c.working);clearResults();const out:Output[]=[],bad:Failure[]=[];
  try{
   for(let i=0;i<items.length;i++){if(cancelled.current)break;try{const r=await processOne(items[i],i);if(cancelled.current)break;out.push(r);setResults([...out])}catch(e){if(cancelled.current)break;bad.push({name:items[i].file.name,reason:e instanceof Error?e.message:String(e)});setFailures([...bad])}}
   if(cancelled.current){setProgress(c.cancel);throw new Error("VIDEO_CANCELLED")}setProgress(c.done);if(bad.length){setError(c.partial);throw new Error("PARTIAL_RESULT");}
  }finally{setBusy(false)}
 }
 function cancel(){cancelled.current=true;try{ff.current?.terminate()}catch{}ff.current=null;setProgress(c.cancel)}
 return <div className="space-y-5">
  <div className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-5"><div className="text-lg font-semibold text-[var(--lx-ink)]">{c.hero}</div><p className="mt-2 text-sm leading-6 text-[var(--lx-muted)]">{c.lead}</p>
  <p className="mt-3 text-sm leading-6 text-[var(--lx-muted)]">{lang==="zh"?"每天免费处理 1 次（整批算 1 次，最多 10 个视频），管理员每天 10 次；用完开通全场工具包更划算，7 天 ¥29、30 天 ¥99，100+ 工具一次畅用。本地处理，视频不上传（分享链接载入除外）。":"One free batch per day (up to 10 videos; admins: 10 batches). After that, the all-tools pass is the better deal. Processing is local; videos are not uploaded (except link imports)."}</p>
  <p className="mt-2 text-sm leading-6 text-[var(--lx-muted)]">{lang==="zh"?"效果说明：框住的固定区域会用周围画面插值填补，纯色/简单背景几乎看不出；复杂纹理、人物经过水印处可能留下轻微模糊块。先处理一个短片段预览效果，再批量处理。":"How it looks: the marked fixed area is filled from surrounding pixels. Plain backgrounds look clean; complex textures or people passing behind may leave slight blur. Preview on a short clip before batch processing."}</p></div>
  <FileDropzone accept="video/*,.mp4,.mov,.m4v,.webm,.mkv" multiple maxFiles={10} maxSizeMB={500} files={items.map(x=>x.file)} onChange={files=>{
   for(const file of files){if(!items.some(item=>item.file===file))approvedFiles.current.add(file)}
   return hydrate(files);
  }} disabled={busy} kind="media"/>
  <RemoteMediaImporter acceptKind="video" onImported={addRemote} disabled={busy}/>
  <p className="text-xs leading-5 text-[var(--lx-muted)]">{c.rights}</p>
  {preview&&<>
    <p className="text-sm text-[var(--lx-muted)]">{lang==="zh"?"用手指或鼠标框住水印。拖动框内移动，拖动右下角改大小。":"Drag to mark the watermark. Drag inside the box to move it or pull the bottom corner to resize."}</p>
    <div className="relative mx-auto max-w-3xl overflow-hidden rounded-2xl bg-black">
      <video ref={previewVideo} src={preview} muted playsInline className="block w-full"/>
      <div
        data-testid="video-watermark-selection"
        className="absolute inset-0 touch-none cursor-crosshair"
        onPointerDown={beginSelection}
        onPointerMove={updateSelection}
        onPointerUp={event=>{updateSelection(event);drag.current=null}}
        onLostPointerCapture={()=>{drag.current=null}}
      >
        <div data-watermark-handle="move" className="absolute cursor-move border-2 border-white bg-white/10" style={{left:`${box.x}%`,top:`${box.y}%`,width:`${box.w}%`,height:`${box.h}%`}}>
          <span data-watermark-handle="size" className="absolute bottom-0 right-0 grid size-11 cursor-nwse-resize place-items-end p-1">
            <span className="pointer-events-none size-3 rounded-sm bg-white shadow"/>
          </span>
        </div>
      </div>
    </div>
    <button type="button" onClick={()=>{const video=previewVideo.current;if(video?.paused)void video.play().catch(()=>{});else video?.pause()}} className="rounded-xl border px-4 py-2 text-sm">{lang==="zh"?"播放或暂停预览":"Play or pause preview"}</button>
  </>}
  {items.length>0&&<details><summary className="cursor-pointer text-sm">{lang==="zh"?"精确调整区域":"Fine-tune selection"}</summary><div className="mt-2 grid gap-3 sm:grid-cols-4">{([[c.x,"x"],[c.y,"y"],[c.w,"w"],[c.h,"h"]] as const).map(([name,key])=>{const isSize=key==="w"||key==="h";const max=Math.floor(100-({x:box.w,y:box.h,w:box.x,h:box.y}[key]));return <label key={key} className="text-sm text-[var(--lx-muted)]">{name} %<input type="range" min={isSize?2:0} max={max} value={Math.round(box[key])} disabled={busy} onChange={e=>setBox(value=>({...value,[key]:Number(e.target.value)}))} className="mt-2 w-full"/></label>})}</div></details>}
  <div className="flex flex-wrap gap-3">
    {busy?<button onClick={cancel} className="rounded-xl border border-[var(--lx-danger)] px-5 py-2.5 text-sm text-[var(--lx-danger)]">{c.cancel}</button>:null}
    {units>0&&draftReady&&(processAuthorizedInput
      ?<button type="button" disabled={busy} onClick={()=>void run().catch(()=>{})} className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-50">{lang==="zh"?"清理选中区域":"Clean selected area"}</button>
      :<PaidActionButton toolId="video-watermark-remover" quantity={units} draftId={draftId} draftReady={!busy&&draftReady} metadata={{minutes:units,files:items.length,box}} onPaid={run} label={c.price}/>)}
  </div>
  {progress&&<p className="text-sm text-[var(--lx-muted)]">{progress}</p>}
  {results.length>0&&<div className="grid gap-4 sm:grid-cols-2">{results.map(r=><div key={r.url} className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-3"><video src={r.url} controls className="w-full rounded-xl"/><p className="my-3 break-all text-sm text-[var(--lx-muted)]">{r.name}</p><ResultFileActions blob={r.blob} name={`clean-${r.name.replace(/\.[^.]+$/,".mp4")}`} saveLabel={c.download}/></div>)}</div>}
  {failures.length>0&&<div className="rounded-xl border border-[var(--lx-danger)] bg-[var(--lx-panel)] p-3 text-xs text-[var(--lx-danger)]">{failures.map(x=><div key={x.name}>{x.name} · {x.reason}</div>)}</div>}
  {error&&<p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}
  <div className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-3 text-xs leading-5 text-[var(--lx-muted)]">{c.truth}</div>
 </div>;
}
