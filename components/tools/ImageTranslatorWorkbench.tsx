"use client";
import {createLocalTranslator,translateWithGlossary} from "@/lib/tools/autonomous/translation-local";
import{useEffect,useRef,useState}from"react";
import ToolUiText from "@/components/tools/ToolUiText";
import FileDropzone from "@/components/tools/FileDropzone";
import {isFreeTranslationAcceptanceTool} from "@/lib/tools/commerce/free-acceptance";
import {TOOL_PASS_ENFORCED} from "@/lib/tools/commerce/tool-start-client";
import PaidActionButton from "@/components/tools/PaidActionButton";
import ResultPanel from "@/components/tools/ResultPanel";
import type{ToolResultFile}from"@/lib/tools/types";
import {createOcrWorker} from "@/lib/tools/shared/ocr-runtime";
import {prepareOcrImage,extractOcrLines,scenePsm} from "@/lib/tools/shared/ocr-enhance";
import {protectLine,restoreLine,lineNeedsReview} from "@/lib/tools/shared/image-translate-guard";
import type {Worker} from "tesseract.js";
import{draftFiles,loadPaidTaskDraft,newPaidTaskDraftId,savePaidTaskDraft}from"@/lib/tools/workspace/paid-task-draft";
import{useLingxiLang}from"@/lib/lingxi-i18n";
import type{LingxiLang}from"@/lib/lingxi-i18n";

const LANGS=[["zh","中文"],["en","English"],["ja","日本語"],["ko","한국어"],["fr","Français"],["de","Deutsch"],["es","Español"],["pt","Português"],["ar","العربية"]] as const;
type Copy={recognizing:string;translating:string;complete:string;start:string;startMany:string;noText:string;translateFailed:string;exportFailed:string;genericError:string;sameLanguage:string;resultReady:string;quota:string;localNote:string;reviewTitle:string;lowConfidence:string;copyAll:string;copied:string;reapply:string;editHint:string;original:string;translated:string};
const COPY:Record<LingxiLang,Copy>={
 zh:{recognizing:"正在识别文字…",translating:"正在翻译",complete:"处理完成",start:"开始翻译图片",startMany:"开始翻译 {count} 张图片",noText:"未在“{file}”中识别到清晰文字，请换用更清晰的图片。",translateFailed:"翻译暂时没有完成，原图片已保留。请稍后重试。",exportFailed:"无法生成翻译图片，请重新处理。",genericError:"图片处理没有完成，原文件已保留。请检查图片后重试。",sameLanguage:"原文语言和目标语言相同，请选择不同的目标语言。",resultReady:"图片翻译完成，可以预览并保存。",quota:"每天免费翻译 1 次（管理员每天 10 次）；用完开通全场工具包更划算，100+ 工具随便用。",localNote:"图片只在你的浏览器里识别和翻译，不上传服务器。金额、电话、日期、网址等数字会自动原样保留。",reviewTitle:"逐行对照（可修改译文后重新排版）",lowConfidence:"识别把握不大，请核对",copyAll:"复制全部译文",copied:"已复制",reapply:"按修改重新排版",editHint:"点任意一行可改译文；标黄的行识别把握不大，建议对照原图核对。",original:"原文",translated:"译文"},
 en:{recognizing:"Recognizing text…",translating:"Translating",complete:"Processing complete",start:"Translate image",startMany:"Translate {count} images",noText:"No readable text was found in “{file}”. Try a clearer image.",translateFailed:"Translation could not be completed. Your original image is unchanged; please try again.",exportFailed:"The translated image could not be created. Please try again.",genericError:"Image processing did not finish. Your original file is unchanged; check the image and retry.",sameLanguage:"The source and target languages are the same. Choose a different target language.",resultReady:"Image translation is ready to preview and save.",quota:"One free translation a day (admins get 10 a day). After that, the all-tools pass is better value — 100+ tools included.",localNote:"Images are recognized and translated only in your browser, never uploaded. Amounts, phone numbers, dates and URLs are kept exactly as they are.",reviewTitle:"Line-by-line review (edit a translation, then re-layout)",lowConfidence:"Low recognition confidence — please check",copyAll:"Copy all translations",copied:"Copied",reapply:"Re-layout with edits",editHint:"Tap any line to edit its translation. Highlighted lines were hard to recognize; check them against the original.",original:"Original",translated:"Translation"},
 ja:{recognizing:"文字を認識中…",translating:"翻訳中",complete:"処理が完了しました",start:"画像を翻訳",startMany:"{count}枚を翻訳",noText:"「{file}」から読み取れる文字が見つかりません。より鮮明な画像をお試しください。",translateFailed:"翻訳を完了できませんでした。元の画像は変更されていません。再試行してください。",exportFailed:"翻訳画像を作成できませんでした。もう一度お試しください。",genericError:"画像を処理できませんでした。元のファイルはそのままです。画像を確認して再試行してください。",sameLanguage:"原文と翻訳先の言語が同じです。別の言語を選択してください。",resultReady:"画像の翻訳が完了しました。プレビューして保存できます。",quota:"毎日1回無料（管理者は毎日10回）。以降は全ツールパスがお得です。100以上のツールが使い放題。",localNote:"画像はブラウザ内でのみ認識・翻訳され、アップロードされません。金額・電話番号・日付・URLはそのまま保持されます。",reviewTitle:"行ごとの確認（訳文を直して再レイアウト）",lowConfidence:"認識の確度が低めです。ご確認ください",copyAll:"訳文をすべてコピー",copied:"コピーしました",reapply:"修正を反映して再レイアウト",editHint:"行をタップすると訳文を編集できます。色付きの行は認識が難しい箇所です。原図と見比べてください。",original:"原文",translated:"訳文"},
 ko:{recognizing:"텍스트 인식 중…",translating:"번역 중",complete:"처리가 완료되었습니다",start:"이미지 번역 시작",startMany:"이미지 {count}장 번역",noText:"“{file}”에서 읽을 수 있는 텍스트를 찾지 못했습니다. 더 선명한 이미지를 사용하세요.",translateFailed:"번역을 완료하지 못했습니다. 원본 이미지는 그대로 보존됩니다. 다시 시도하세요.",exportFailed:"번역 이미지를 만들지 못했습니다. 다시 시도하세요.",genericError:"이미지 처리가 완료되지 않았습니다. 원본 파일은 그대로 보존됩니다. 확인 후 다시 시도하세요.",sameLanguage:"원본 언어와 대상 언어가 같습니다. 다른 대상 언어를 선택하세요.",resultReady:"이미지 번역이 완료되었습니다. 미리 보고 저장할 수 있습니다.",quota:"매일 1회 무료(관리자는 매일 10회). 이후에는 전체 도구 패스가 더 경제적입니다. 100개 이상의 도구를 마음껏 사용하세요.",localNote:"이미지는 브라우저 안에서만 인식·번역되며 업로드되지 않습니다. 금액, 전화번호, 날짜, URL은 그대로 유지됩니다.",reviewTitle:"줄별 대조 (번역 수정 후 다시 배치)",lowConfidence:"인식 확신이 낮습니다. 확인해 주세요",copyAll:"번역 전체 복사",copied:"복사됨",reapply:"수정 반영해 다시 배치",editHint:"줄을 눌러 번역을 수정할 수 있습니다. 표시된 줄은 인식이 어려웠던 부분입니다. 원본과 대조해 주세요.",original:"원문",translated:"번역"},
 fr:{recognizing:"Reconnaissance du texte…",translating:"Traduction",complete:"Traitement terminé",start:"Traduire l’image",startMany:"Traduire {count} images",noText:"Aucun texte lisible n’a été trouvé dans « {file} ». Essayez une image plus nette.",translateFailed:"La traduction n’a pas abouti. L’image originale est conservée ; réessayez.",exportFailed:"L’image traduite n’a pas pu être créée. Réessayez.",genericError:"Le traitement de l’image n’a pas abouti. Le fichier original est conservé ; vérifiez l’image puis réessayez.",sameLanguage:"La langue source et la langue cible sont identiques. Choisissez une autre langue cible.",resultReady:"La traduction de l’image est prête à être prévisualisée et enregistrée.",quota:"Une traduction gratuite par jour (10 pour les administrateurs). Ensuite, le pass tous outils est plus avantageux : plus de 100 outils inclus.",localNote:"Les images sont reconnues et traduites uniquement dans votre navigateur, sans envoi. Montants, téléphones, dates et URL sont conservés tels quels.",reviewTitle:"Relecture ligne par ligne (modifiez puis remettez en page)",lowConfidence:"Reconnaissance incertaine — à vérifier",copyAll:"Copier toutes les traductions",copied:"Copié",reapply:"Remettre en page avec les corrections",editHint:"Touchez une ligne pour modifier sa traduction. Les lignes surlignées étaient difficiles à reconnaître ; comparez-les à l’original.",original:"Original",translated:"Traduction"},
 de:{recognizing:"Text wird erkannt…",translating:"Übersetzung",complete:"Verarbeitung abgeschlossen",start:"Bild übersetzen",startMany:"{count} Bilder übersetzen",noText:"In „{file}“ wurde kein lesbarer Text gefunden. Verwenden Sie ein klareres Bild.",translateFailed:"Die Übersetzung konnte nicht abgeschlossen werden. Das Original bleibt unverändert; bitte erneut versuchen.",exportFailed:"Das übersetzte Bild konnte nicht erstellt werden. Bitte erneut versuchen.",genericError:"Die Bildverarbeitung wurde nicht abgeschlossen. Die Originaldatei bleibt erhalten. Prüfen Sie das Bild und versuchen Sie es erneut.",sameLanguage:"Quell- und Zielsprache sind identisch. Wählen Sie eine andere Zielsprache.",resultReady:"Die Bildübersetzung kann jetzt angesehen und gespeichert werden.",quota:"Eine kostenlose Übersetzung pro Tag (Admins: 10 pro Tag). Danach lohnt sich der Alle-Tools-Pass mit über 100 Tools.",localNote:"Bilder werden nur in Ihrem Browser erkannt und übersetzt, nicht hochgeladen. Beträge, Telefonnummern, Daten und URLs bleiben exakt erhalten.",reviewTitle:"Zeilenweise Prüfung (Übersetzung ändern, dann neu setzen)",lowConfidence:"Unsichere Erkennung — bitte prüfen",copyAll:"Alle Übersetzungen kopieren",copied:"Kopiert",reapply:"Mit Änderungen neu setzen",editHint:"Tippen Sie auf eine Zeile, um die Übersetzung zu ändern. Markierte Zeilen waren schwer zu erkennen; bitte mit dem Original vergleichen.",original:"Original",translated:"Übersetzung"},
 es:{recognizing:"Reconociendo texto…",translating:"Traduciendo",complete:"Proceso completado",start:"Traducir imagen",startMany:"Traducir {count} imágenes",noText:"No se encontró texto legible en «{file}». Prueba con una imagen más nítida.",translateFailed:"No se pudo completar la traducción. La imagen original se conserva; vuelve a intentarlo.",exportFailed:"No se pudo crear la imagen traducida. Vuelve a intentarlo.",genericError:"No se completó el procesamiento de la imagen. El archivo original se conserva; revisa la imagen e inténtalo de nuevo.",sameLanguage:"El idioma de origen y el de destino son iguales. Elige otro idioma de destino.",resultReady:"La traducción de la imagen está lista para previsualizar y guardar.",quota:"Una traducción gratuita al día (administradores: 10 al día). Después, el pase de todas las herramientas sale mejor: más de 100 herramientas incluidas.",localNote:"Las imágenes se reconocen y traducen solo en tu navegador, sin subirse. Importes, teléfonos, fechas y URL se conservan tal cual.",reviewTitle:"Revisión línea por línea (edita y vuelve a maquetar)",lowConfidence:"Reconocimiento poco seguro: revísalo",copyAll:"Copiar todas las traducciones",copied:"Copiado",reapply:"Volver a maquetar con los cambios",editHint:"Toca cualquier línea para editar su traducción. Las líneas marcadas costaron de reconocer; compáralas con el original.",original:"Original",translated:"Traducción"},
 pt:{recognizing:"Reconhecendo texto…",translating:"Traduzindo",complete:"Processamento concluído",start:"Traduzir imagem",startMany:"Traduzir {count} imagens",noText:"Não foi encontrado texto legível em “{file}”. Tente uma imagem mais nítida.",translateFailed:"Não foi possível concluir a tradução. A imagem original foi preservada; tente novamente.",exportFailed:"Não foi possível criar a imagem traduzida. Tente novamente.",genericError:"O processamento da imagem não foi concluído. O ficheiro original foi preservado; verifique a imagem e tente novamente.",sameLanguage:"O idioma de origem e o de destino são iguais. Escolha outro idioma de destino.",resultReady:"A tradução da imagem está pronta para pré-visualizar e guardar.",quota:"Uma tradução gratuita por dia (administradores: 10 por dia). Depois, o passe de todas as ferramentas compensa mais: mais de 100 ferramentas incluídas.",localNote:"As imagens são reconhecidas e traduzidas apenas no seu navegador, sem envio. Valores, telefones, datas e URL são mantidos exatamente.",reviewTitle:"Revisão linha a linha (edite e volte a compor)",lowConfidence:"Reconhecimento incerto — verifique",copyAll:"Copiar todas as traduções",copied:"Copiado",reapply:"Recompor com as correções",editHint:"Toque numa linha para editar a tradução. As linhas assinaladas foram difíceis de reconhecer; compare com o original.",original:"Original",translated:"Tradução"},
 ar:{recognizing:"جارٍ التعرّف على النص…",translating:"جارٍ الترجمة",complete:"اكتملت المعالجة",start:"ترجمة الصورة",startMany:"ترجمة {count} صور",noText:"لم يتم العثور على نص واضح في «{file}». جرّب صورة أوضح.",translateFailed:"تعذرت إكمال الترجمة. تم الاحتفاظ بالصورة الأصلية؛ حاول مرة أخرى.",exportFailed:"تعذر إنشاء الصورة المترجمة. حاول مرة أخرى.",genericError:"لم تكتمل معالجة الصورة. تم الاحتفاظ بالملف الأصلي؛ تحقق من الصورة ثم أعد المحاولة.",sameLanguage:"لغة المصدر ولغة الهدف متطابقتان. اختر لغة هدف مختلفة.",resultReady:"أصبحت ترجمة الصورة جاهزة للمعاينة والحفظ.",quota:"ترجمة مجانية واحدة يومياً (المسؤولون 10 يومياً). بعد ذلك يكون تصريح كل الأدوات أوفر: أكثر من 100 أداة.",localNote:"يتم التعرف على الصور وترجمتها داخل متصفحك فقط دون رفعها. تبقى المبالغ وأرقام الهاتف والتواريخ والروابط كما هي تماماً.",reviewTitle:"مراجعة سطر بسطر (عدّل ثم أعد التنسيق)",lowConfidence:"التعرف غير مؤكد — يرجى التحقق",copyAll:"نسخ كل الترجمات",copied:"تم النسخ",reapply:"إعادة التنسيق بالتعديلات",editHint:"اضغط أي سطر لتعديل ترجمته. الأسطر المميزة كان التعرف عليها صعباً؛ قارنها بالأصل.",original:"الأصل",translated:"الترجمة"}
};
const LANGS_BY_SOURCE:Record<string,string>={zh:"chi_sim+eng",en:"eng",ja:"jpn+eng",ko:"kor+eng",fr:"fra+eng",de:"deu+eng",es:"spa+eng",pt:"por+eng",ar:"ara+eng"};

type Line={source:string;translated:string;bbox:{x0:number;y0:number;x1:number;y1:number};confidence:number;review:boolean};
type ImageResult={file:File;lines:Line[]};

function blobOf(c:HTMLCanvasElement){return new Promise<Blob>((resolve,reject)=>c.toBlob(x=>x?resolve(x):reject(new Error("IMAGE_EXPORT_FAILED")),"image/png"))}
function median(values:number[]){const s=[...values].sort((a,b)=>a-b);return s.length?s[Math.floor(s.length/2)]:255}
/** Background = median colour of the ring just outside the text box (robust
 *  on coloured/photo backgrounds, unlike a 4-corner average). */
function sampleBackground(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number){
 const ring=Math.max(2,Math.round(h*.18)),rs:number[]=[],gs:number[]=[],bs:number[]=[];
 const W=ctx.canvas.width,H=ctx.canvas.height;
 const grab=(px:number,py:number)=>{if(px<0||py<0||px>=W||py>=H)return;const d=ctx.getImageData(px,py,1,1).data;rs.push(d[0]);gs.push(d[1]);bs.push(d[2])};
 for(let px=x-ring;px<=x+w+ring;px+=Math.max(1,Math.floor(w/24))){grab(px,y-ring);grab(px,y+h+ring)}
 for(let py=y;py<=y+h;py+=Math.max(1,Math.floor(h/8))){grab(x-ring,py);grab(x+w+ring,py)}
 return[median(rs),median(gs),median(bs)];
}
/** Ink colour + weight from pixels inside the box that differ most from bg. */
function sampleInk(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,bg:number[]){
 const W=ctx.canvas.width,H=ctx.canvas.height;
 const sx=Math.max(0,x),sy=Math.max(0,y),sw=Math.max(1,Math.min(w,W-sx)),sh=Math.max(1,Math.min(h,H-sy));
 const data=ctx.getImageData(sx,sy,sw,sh).data;
 const scored:{d:number;r:number;g:number;b:number}[]=[];
 const step=Math.max(1,Math.floor(sw*sh/4000));
 for(let p=0;p<sw*sh;p+=step){const i=p*4;const d=Math.abs(data[i]-bg[0])+Math.abs(data[i+1]-bg[1])+Math.abs(data[i+2]-bg[2]);scored.push({d,r:data[i],g:data[i+1],b:data[i+2]})}
 scored.sort((a,b)=>b.d-a.d);
 const ink=scored.slice(0,Math.max(1,Math.floor(scored.length*.12)));
 const avg=(k:"r"|"g"|"b")=>Math.round(ink.reduce((s,p)=>s+p[k],0)/ink.length);
 const density=scored.filter(p=>p.d>90).length/Math.max(1,scored.length);
 return{color:[avg("r"),avg("g"),avg("b")],bold:density>.16};
}
function wrapText(ctx:CanvasRenderingContext2D,text:string,maxWidth:number){
 const tokens=text.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]|[^\s\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]+|\s+/g)||[text];
 const rows:string[]=[];let row="";
 for(const token of tokens){
  if(row&&ctx.measureText(row+token).width>maxWidth){rows.push(row.trimEnd());row=token.trimStart()}
  else row+=token;
 }
 if(row.trim())rows.push(row.trim());
 return rows.length?rows:[text];
}
/** Re-draw one image: cover each original line with its sampled background,
 *  then fit the translation (wrap + shrink) in the sampled ink colour. */
async function renderImage(file:File,lines:Line[],target:string):Promise<ToolResultFile>{
 const bmp=await createImageBitmap(file),canvas=document.createElement("canvas");
 canvas.width=bmp.width;canvas.height=bmp.height;
 const ctx=canvas.getContext("2d",{willReadFrequently:true});if(!ctx)throw new Error("IMAGE_EXPORT_FAILED");
 ctx.drawImage(bmp,0,0);bmp.close?.();
 for(const line of lines){
  const b=line.bbox,x=Math.max(0,Math.floor(b.x0)),y=Math.max(0,Math.floor(b.y0));
  const w=Math.max(4,Math.ceil(b.x1-b.x0)),h=Math.max(4,Math.ceil(b.y1-b.y0));
  const bg=sampleBackground(ctx,x,y,w,h);
  const ink=sampleInk(ctx,x,y,w,h,bg);
  const padding=Math.min(4,Math.max(1,Math.round(h*.08)));
  ctx.fillStyle=`rgb(${bg[0]},${bg[1]},${bg[2]})`;
  ctx.fillRect(x-padding,y-padding,w+padding*2,h+padding*2);
  const text=line.translated.trim();if(!text)continue;
  ctx.fillStyle=`rgb(${ink.color[0]},${ink.color[1]},${ink.color[2]})`;
  ctx.textBaseline="middle";
  let size=Math.max(10,Math.floor(h*.78)),rows:string[]=[];
  for(;size>=9;size-=1){
   ctx.font=`${ink.bold?"700 ":""}${size}px system-ui,"PingFang SC","Microsoft YaHei",sans-serif`;
   rows=wrapText(ctx,text,w*1.04);
   if(rows.length*size*1.18<=h*1.7)break;
  }
  const lineHeight=size*1.18,total=rows.length*lineHeight;
  rows.forEach((row,i)=>ctx.fillText(row,x,y+h/2-total/2+lineHeight*(i+.5),Math.max(8,w*1.04)));
 }
 const blob=await blobOf(canvas);
 return{name:file.name.replace(/\.[^.]+$/,"")+`-${target}.png`,blob,mime:"image/png",size:blob.size};
}
function friendlyError(error:unknown,c:Copy){const message=error instanceof Error?error.message:String(error);if(message.startsWith("NO_TEXT_FOUND:"))return c.noText.replace("{file}",message.slice("NO_TEXT_FOUND:".length));if(message==="TRANSLATE_FAILED"||message==="EMPTY_TRANSLATION_RESULT")return c.translateFailed;if(message==="IMAGE_EXPORT_FAILED")return c.exportFailed;return c.genericError}

export default function ImageTranslatorWorkbench(){
 const{lang}=useLingxiLang();const c=COPY[lang]??COPY.en;
 const[files,setFiles]=useState<File[]>([]),[source,setSource]=useState("zh"),[target,setTarget]=useState("en"),[busy,setBusy]=useState(false),[stage,setStage]=useState(""),[error,setError]=useState(""),[outputs,setOutputs]=useState<ToolResultFile[]>([]),[results,setResults]=useState<ImageResult[]>([]),[draftId,setDraftId]=useState(""),[draftReady,setDraftReady]=useState(false),[copied,setCopied]=useState(false);
 const approvedFiles=useRef(new WeakSet<File>());
 const translateAuthorized=isFreeTranslationAcceptanceTool('image-translator')||
  (TOOL_PASS_ENFORCED&&files.length>0&&files.every(file=>approvedFiles.current.has(file)));
 useEffect(()=>{const id=new URLSearchParams(location.search).get("resumeDraft")||"";if(!id){setDraftReady(true);return}void(async()=>{const d=await loadPaidTaskDraft<any>(id),f=draftFiles(d);if(d?.toolId==="image-translator"){setDraftId(id);setFiles(f);setSource(d.state?.source||"zh");setTarget(d.state?.target||"en")}setDraftReady(true)})()},[]);
 useEffect(()=>{if(!draftReady||!files.length)return;const id=draftId||newPaidTaskDraftId();if(!draftId)setDraftId(id);const tm=setTimeout(()=>void savePaidTaskDraft({id,toolId:"image-translator",files,state:{source,target}}),120);return()=>clearTimeout(tm)},[files,source,target,draftId,draftReady]);
 async function run(){
  setBusy(true);setOutputs([]);setResults([]);setError("");let worker:Worker|null=null;
  let translator:Awaited<ReturnType<typeof createLocalTranslator>>|undefined;
  const translatedCache=new Map<string,string>();
  try{
   worker=await createOcrWorker(LANGS_BY_SOURCE[source]||"eng");
   const {PSM}=await import("tesseract.js");
   // Fully automatic segmentation (via the shared OCR quality layer) reads
   // titles and document blocks far better than sparse-text mode.
   await worker.setParameters({tessedit_pageseg_mode:scenePsm("general") as never});
   void PSM;
   const all:ToolResultFile[]=[],done:ImageResult[]=[];
   for(let i=0;i<files.length;i++){
    const f=files[i];setStage(`${i+1}/${files.length} · ${c.recognizing}`);
    // Upscale + contrast-stretch before OCR; bbox scaled back to original.
    const prepared=await prepareOcrImage(f,"general");
    const r=await worker.recognize(prepared.blob,{}, {text:true,blocks:true});
    const lines=extractOcrLines(r.data.blocks||[],1,prepared.scaleBack)
     .filter(line=>line.bbox&&line.confidence>=35&&/[\p{L}\p{N}]/u.test(line.text));
    if(!lines.length)throw new Error(`NO_TEXT_FOUND:${f.name}`);
    translator??=await createLocalTranslator(source,target,lines.map(line=>line.text).join(" "));
    const outLines:Line[]=[];
    for(let j=0;j<lines.length;j++){
     const line=lines[j];
     setStage(`${i+1}/${files.length} · ${c.translating} ${j+1}/${lines.length}`);
     let tx=translatedCache.get(line.text);
     if(tx===undefined){
      // Money/phone/date/time/URL/address numbers never reach the model:
      // placeholder-protected, then restored verbatim.
      const guarded=protectLine(line.text,target);
      const raw=guarded.text?await translateWithGlossary(translator,guarded.text,[]):"";
      tx=restoreLine(raw,guarded.spans).text;
      translatedCache.set(line.text,tx);
     }
     outLines.push({source:line.text,translated:tx,bbox:line.bbox!,confidence:line.confidence,review:lineNeedsReview(line.text,line.confidence)||line.lowWords.length>0});
    }
    done.push({file:f,lines:outLines});
    all.push(await renderImage(f,outLines,target));
   }
   setResults(done);setOutputs(all);setStage(c.complete);
  }catch(e){setError(friendlyError(e,c));setStage("");throw e}
  finally{translator?.destroy?.();try{await worker?.terminate()}catch{}setBusy(false)}
 }
 async function reapply(){
  setBusy(true);setError("");
  try{setOutputs(await Promise.all(results.map(r=>renderImage(r.file,r.lines,target))));setStage(c.complete)}
  catch(e){setError(friendlyError(e,c))}
  finally{setBusy(false)}
 }
 async function copyAll(){
  const text=results.map(r=>r.lines.map(l=>l.translated).join("\n")).join("\n\n");
  try{await navigator.clipboard.writeText(text);setCopied(true);setTimeout(()=>setCopied(false),1600)}catch{}
 }
 const sameLanguage=source===target;
 const startLabel=files.length>1?c.startMany.replace("{count}",String(files.length)):c.start;
 function changeLanguage(setLanguage:(value:string)=>void,value:string){
  setLanguage(value);setOutputs([]);setResults([]);setError("");setStage("");
 }
 return <div className="space-y-4">
  <p className="rounded-xl bg-[var(--lx-soft)] px-4 py-3 text-sm leading-6 text-[var(--lx-muted)]">{c.quota}<br/>{c.localNote}</p>
  <FileDropzone accept="image/*,.jpg,.jpeg,.png,.webp,.heic" multiple maxFiles={20} maxSizeMB={30} files={files} onChange={f=>{for(const file of f){if(!files.includes(file))approvedFiles.current.add(file)}setFiles(f);setOutputs([]);setResults([]);setError("");setDraftId("")}} disabled={busy} kind="image"/>
  <div className="grid gap-3 sm:grid-cols-2">
   <label className="text-sm"><ToolUiText text="图片原文"/><select disabled={busy} value={source} onChange={e=>changeLanguage(setSource,e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2">{LANGS.map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
   <label className="text-sm"><ToolUiText text="翻译为"/><select disabled={busy} value={target} onChange={e=>changeLanguage(setTarget,e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2">{LANGS.map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
  </div>
  {files.length>0&&sameLanguage&&<p role="status" className="rounded-xl bg-[var(--lx-soft)] px-4 py-3 text-sm text-[var(--lx-muted)]">{c.sameLanguage}</p>}
  {files.length>0&&!sameLanguage&&(translateAuthorized?<button type="button" disabled={busy} onClick={()=>void run().catch(()=>{})} className="min-h-11 rounded-xl border px-4 py-2">{startLabel}</button>:<PaidActionButton toolId="image-translator" quantity={files.length} draftId={draftId} draftReady={draftReady} metadata={{files:files.length,source,target}} onPaid={run} label={startLabel}/>)}
  {busy&&<p className="text-sm text-[var(--lx-muted)]">{stage}</p>}
  <p className="text-xs leading-5 text-[var(--lx-faint)]"><ToolUiText text="先识别图片里的文字，再翻译并尽量按原文字区域覆盖。复杂艺术字、弧形字或低清图片可能需要手动微调。"/></p>
  {error&&<p role="alert" className="rounded-xl border border-[var(--lx-danger)] p-4 text-sm text-[var(--lx-danger)]">{error}</p>}
  {results.length>0&&<section className="space-y-3 rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-4">
   <div className="flex flex-wrap items-center justify-between gap-2">
    <h3 className="text-sm font-medium">{c.reviewTitle}</h3>
    <div className="flex gap-2">
     <button type="button" onClick={()=>void copyAll()} className="min-h-9 rounded-lg border border-[var(--lx-line)] px-3 py-1 text-sm">{copied?c.copied:c.copyAll}</button>
     <button type="button" disabled={busy} onClick={()=>void reapply()} className="min-h-9 rounded-lg border border-[var(--lx-line)] px-3 py-1 text-sm">{c.reapply}</button>
    </div>
   </div>
   <p className="text-xs leading-5 text-[var(--lx-faint)]">{c.editHint}</p>
   {results.map((result,ri)=><div key={ri} className="space-y-2">
    {results.length>1&&<p className="text-sm font-medium">{result.file.name}</p>}
    {result.lines.map((line,li)=><div key={li} className={`grid gap-2 rounded-xl border p-3 sm:grid-cols-2 ${line.review?"border-amber-400 bg-amber-50 dark:bg-amber-950/30":"border-[var(--lx-line)]"}`}>
     <div className="text-sm leading-6"><span className="text-xs text-[var(--lx-faint)]">{c.original}</span><p>{line.source}</p>
      {line.review&&<p className="mt-1 text-xs text-amber-700 dark:text-amber-300">⚠ {c.lowConfidence}</p>}</div>
     <label className="text-sm"><span className="text-xs text-[var(--lx-faint)]">{c.translated}</span>
      <textarea value={line.translated} rows={Math.min(3,Math.max(1,Math.ceil(line.translated.length/36)))}
       onChange={e=>setResults(prev=>prev.map((r,i)=>i!==ri?r:{...r,lines:r.lines.map((l,j)=>j!==li?l:{...l,translated:e.target.value})}))}
       className="mt-1 w-full rounded-lg border border-[var(--lx-line)] bg-[var(--lx-panel)] px-2 py-1 leading-6"/></label>
    </div>)}
   </div>)}
  </section>}
  {outputs.length>0&&<ResultPanel sourceSlug="image-translator" files={outputs} messageZh={c.resultReady} messageEn={c.resultReady}/>}
 </div>
}
