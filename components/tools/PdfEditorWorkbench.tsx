"use client";

import {PDF_EDITOR_COPY} from "@/lib/tools/pdf-editor-copy";
import {renderPdfTextImage} from "@/lib/tools/pdf-overlay-text";
import {pdfEditorPreviewScale} from "@/lib/tools/pdf-overlay-geometry";
import {savePdfWithReopenCheck} from "@/lib/tools/pdf-save-verified";
import type {NativePdfTextTarget} from "@/lib/tools/pdf-native/native-text-edit";
import type {NativeImageRegion} from "@/lib/tools/pdf-native/native-image-edit";
import type {ImageEditTarget} from "@/lib/tools/pdf-native/image-types";
import {pdfNativeTextRegions,pdfOcrTextRegions,type PdfTextRegion} from "@/lib/tools/pdf-text-regions";
import {createOcrWorker} from "@/lib/tools/shared/ocr-runtime";
import {plainText,plainMessage} from "@/lib/tools/plain-copy";
import {claimToolStart,TOOL_PASS_ENFORCED,ToolAccessError,toolAccessMessage} from "@/lib/tools/commerce/tool-start-client";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {PDFDocument,rgb,degrees} from "pdf-lib";
import {openPdf,renderPdfPage} from "@/lib/tools/pdf-render-client";
import {deliveryText} from '@/lib/tools/commerce/delivery-copy';
import PaidExportButton from "@/components/tools/PaidExportButton";
import {isFreeLocalAcceptanceTool} from "@/lib/tools/commerce/free-acceptance";
import {downloadBlob} from "@/lib/tools/shared/download";
import ResultFileActions from "./ResultFileActions";
import {createExportPlan} from "@/lib/tools/document/export-plan";
import {prepareSignatureOrStamp} from "@/lib/tools/document/image-preparation";
import HandwrittenSignatureCleanup from "@/components/tools/HandwrittenSignatureCleanup";
import SignatureDrawPad from "@/components/tools/SignatureDrawPad";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {deletePaidTaskDraft,loadPaidTaskDraft,newPaidTaskDraftId,savePaidTaskDraft} from "@/lib/tools/workspace/paid-task-draft";
import {DOCUMENT_INPUT_ACCEPT,documentIntakeError,documentIntakeText,isDocumentInputFile,isOfficeDocument,isBrowserConvertibleDocument,normalizeDocumentFile,confirmDocumentUpload} from "@/lib/tools/document/intake-client";

const DRAW_SIGN:Record<string,string>={zh:"直接手写签名",en:"Draw signature",ja:"署名を直接書く",ko:"서명 직접 쓰기",fr:"Dessiner ma signature",de:"Unterschrift zeichnen",es:"Dibujar mi firma",pt:"Desenhar assinatura",ar:"رسم التوقيع"};
const UX2:Record<string,{drag:string;formats:string;free:string;login:string;loginHint:string;undo:string;addDate:string;textColor:string;imageHint:string;clearConfirm:string;angle:string}>={
 zh:{drag:"把文件拖到这里，或点击选择",formats:"支持 PDF、DOCX、XLSX、PPTX 等，新版文档在本机转换不上传；旧格式 DOC/XLS/PPT 请先另存为新版或导出 PDF。单文件建议不超过 30MB。",free:"登录后每天可免费使用 1 次，超出可用全场工具包。",login:"去登录",loginHint:"登录后会自动回到这里并恢复你刚选择的文件。",undo:"撤销",addDate:"添加日期",textColor:"文字颜色",imageHint:"原样放入图片，不去背景。签名照片请用「提取手写签名」，公章请用「添加印章」。",clearConfirm:"清空当前页的全部编辑？清空后可用「撤销」恢复。",angle:"角度"},
 en:{drag:"Drag your file here, or click to choose",formats:"PDF, DOCX, XLSX and PPTX supported; modern documents convert on this device and never upload. Legacy DOC/XLS/PPT: save as a modern format or export to PDF first. Keep files under 30MB.",free:"Sign in for 1 free use per day; a tools pass covers more.",login:"Sign in",loginHint:"After signing in you will return here with your selected file restored.",undo:"Undo",addDate:"Add date",textColor:"Text color",imageHint:"Places the image as-is. Use signature extraction for signature photos and Add stamp for seals.",clearConfirm:"Clear all edits on this page? You can undo afterwards.",angle:"Angle"}
};
const TEXT_COLORS=["#142033","#111827","#b91c1c","#1d4ed8"];
const ULT:Record<string,any>={zh:{quota:"免费额度：每个工具每账户每 IP 免费 1 次，管理员每天每工具免费 10 次；超出后购买全场工具包更划算（7 天 ¥29 / 30 天 ¥99，全场工具通用）。",pass:"查看工具包",tools:"标注工具",select:"选择",rect:"矩形",ellipse:"圆形",line:"直线",arrow:"箭头",pen:"画笔",highlight:"高亮",eraser:"橡皮",check:"勾选",cross:"叉号",note:"批注",stroke:"线条颜色",width:"粗细",hl:"高亮颜色",pages:"页面管理",delPage:"删页",dupPage:"复制页",blankPage:"加空白页",extractPage:"提取本页",moveL:"左移",moveR:"右移",form:"表单填写",formHint:"识别到可填写表单字段，填写后随导出保存。",noForm:"",pn:"页码",pnOn:"添加页码",pnPos:"位置",bottom:"底部居中",bottomR:"右下角",top:"顶部居中",wm:"水印",wmOn:"添加水印",wmText:"水印文字",wmOpacity:"透明度",exportName:"导出文件名",redo:"重做",fullscreen:"全屏编辑",font:"字体",size:"字号",align:"对齐",lh:"行距",style:"文字样式",encrypted:"这是加密 PDF，编辑前请先用「PDF 解锁」工具去除密码。",unlock:"去解锁",boundary:"能力边界：原文文字双击修改（可定位的改 PDF 绘制指令，扫描件走 OCR 外观编辑）；新增文字/标注为叠加层。删除敏感信息请用安全脱敏。"},en:{quota:"Free quota: 1 free use per tool per account per IP; admins get 10 free uses per tool daily. Beyond that, a tools pass is better value (7 days ¥29 / 30 days ¥99, all tools).",pass:"View tools pass",tools:"Annotation tools",select:"Select",rect:"Rectangle",ellipse:"Ellipse",line:"Line",arrow:"Arrow",pen:"Pen",highlight:"Highlight",eraser:"Eraser",check:"Check",cross:"Cross",note:"Note",stroke:"Stroke",width:"Width",hl:"Highlight color",pages:"Pages",delPage:"Delete page",dupPage:"Duplicate",blankPage:"Blank page",extractPage:"Extract page",moveL:"Move left",moveR:"Move right",form:"Form filling",formHint:"Fillable form fields detected; values are saved on export.",noForm:"",pn:"Page numbers",pnOn:"Add page numbers",pnPos:"Position",bottom:"Bottom center",bottomR:"Bottom right",top:"Top center",wm:"Watermark",wmOn:"Add watermark",wmText:"Watermark text",wmOpacity:"Opacity",exportName:"Export file name",redo:"Redo",fullscreen:"Fullscreen",font:"Font",size:"Size",align:"Align",lh:"Line height",style:"Text style",encrypted:"This PDF is encrypted. Remove the password with the PDF Unlock tool first.",unlock:"Unlock PDF",boundary:"Scope: double-click original text to edit (native text rewrites PDF operators; scans use OCR overlays). Added text/annotations are overlays. Use secure redaction for secrets."}};
const FONT_OPTIONS=[{id:"sans",label:"无衬线",css:'-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif'},{id:"serif",label:"宋体/衬线",css:'"Songti SC","SimSun","Noto Serif SC",serif'},{id:"kai",label:"楷体",css:'"Kaiti SC","KaiTi","STKaiti",serif'},{id:"mono",label:"等宽",css:'ui-monospace,"SF Mono",Menlo,Consolas,monospace'}];
function hexRgb(hex:string){const m=/^#([0-9a-f]{6})$/i.exec(hex||"");if(!m)return rgb(.08,.13,.2);const n=parseInt(m[1],16);return rgb(((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255)}
/** Rotate with reduced sensitivity and magnetic snap to 15-degree steps. */
function snappedAngle(raw:number){
 const normalized=((raw%360)+360)%360;
 const nearest=Math.round(normalized/15)*15;
 if(Math.abs(normalized-nearest)<=4||Math.abs(normalized-nearest)>=356)return nearest%360;
 return Math.round(normalized);
}
const SOURCE_UI:Record<string,{scan:string;scanning:string;ready:string;empty:string;failure:string;hint:string;warning:string}>={
 zh:{scan:"识别本页扫描文字",scanning:"正在识别…",ready:"已定位文字，可双击编辑",empty:"未找到有位置的文字行",failure:"识别未完成，请重试",hint:"双击修改页面文字",warning:"文字替换只修改外观；原始文字仍留在 PDF 文件中。删除敏感信息请使用安全脱敏"},
 en:{scan:"Recognize scanned page",scanning:"Recognizing…",ready:"Text found: double-click to edit",empty:"No positioned text found",failure:"OCR could not finish",hint:"Double-click page text to edit",warning:"Visual replacement only: original PDF text remains. Use secure redaction to remove secrets"},
 ja:{scan:"スキャン文字を認識",scanning:"認識中…",ready:"文字を編集できます",empty:"文字行が見つかりません",failure:"OCRに失敗しました",hint:"文字をダブルクリックして編集",warning:"外観のみ変更。元の文字はPDF内に残ります。機密情報は安全に墨消ししてください"},
 ko:{scan:"스캔 문자 인식",scanning:"인식 중…",ready:"텍스트를 두 번 눌러 편집",empty:"위치 정보가 있는 문자가 없습니다",failure:"OCR 실패",hint:"글자를 두 번 눌러 편집",warning:"겉모습만 변경되며 원본 문자는 남습니다. 민감 정보는 안전하게 삭제하세요"},
 fr:{scan:"Reconnaître la page",scanning:"Reconnaissance…",ready:"Double-cliquez pour modifier",empty:"Aucune ligne positionnée",failure:"Échec de l’OCR",hint:"Double-cliquez sur le texte",warning:"Seul l’aspect change. Le texte original reste dans le PDF. Utilisez le caviardage sécurisé"},
 de:{scan:"Scanseite erkennen",scanning:"Erkennung läuft…",ready:"Text doppelklicken und bearbeiten",empty:"Keine Textposition gefunden",failure:"OCR fehlgeschlagen",hint:"Text doppelklicken",warning:"Nur optische Änderung. Originaltext bleibt im PDF. Vertrauliche Angaben sicher schwärzen"},
 es:{scan:"Reconocer página",scanning:"Reconociendo…",ready:"Doble clic para editar",empty:"No hay líneas posicionadas",failure:"Falló el OCR",hint:"Doble clic en el texto",warning:"Solo cambia la apariencia. El texto original permanece en el PDF. Usa eliminación segura"},
 pt:{scan:"Reconhecer página",scanning:"Reconhecendo…",ready:"Clique duas vezes para editar",empty:"Nenhum texto posicionado",failure:"Falha no OCR",hint:"Clique duas vezes no texto",warning:"Alteração apenas visual. O texto original permanece no PDF. Use remoção segura"},
 ar:{scan:"التعرف على الصفحة",scanning:"جارٍ التعرف…",ready:"انقر مرتين لتحرير النص",empty:"لا توجد أسطر محددة الموضع",failure:"فشل التعرف",hint:"انقر مرتين لتحرير النص",warning:"هذا تعديل مرئي فقط؛ يبقى النص الأصلي داخل PDF. استخدم الحجب الآمن"}
};
const NATIVE_COPY:Record<string,{blocked:string;processing:string;explain:string}>={
 zh:{blocked:"此行原始文字无法安全定位或属于签名、旋转内容。保持原文件不变；扫描件可用 OCR 外观编辑。",processing:"正在定位原始 PDF 文字…",explain:"可定位的原始文字将修改 PDF 绘制指令；扫描文字仅修改外观。这不是安全脱敏。"},
 en:{blocked:"Cannot safely edit this source text, or the page is signed/rotated. No changes made. Use OCR visual editing for scans.",processing:"Locating original PDF text…",explain:"Supported original text is edited in the PDF content stream; scanned text gets visual overlays only. This is not secure redaction."},
 ja:{blocked:"原文を安全に特定できないか、署名・回転があります。変更は保存されません。",processing:"元のPDF文字を確認中…",explain:"元テキストはPDF描画命令を変更します。スキャン文字は外観のみ変更。安全な墨消しではありません。"},
 ko:{blocked:"원본 텍스트를 안전하게 찾지 못했거나 서명·회전이 있습니다. 변경하지 않았습니다.",processing:"원본 PDF 문자 확인 중…",explain:"지원되는 원본 텍스트는 PDF 명령을 수정합니다. 스캔 문자는 표시만 바뀌며 안전한 삭제는 아닙니다."},
 fr:{blocked:"Texte d’origine non modifiable en sécurité, ou page signée/tournée. Aucun changement.",processing:"Recherche du texte original…",explain:"Le texte natif modifiable change le flux PDF; les scans utilisent un calque visuel. Ce n’est pas un caviardage sûr."},
 de:{blocked:"Originaltext nicht sicher auffindbar oder Seite signiert/gedreht. Keine Änderung.",processing:"PDF-Originaltext wird geprüft…",explain:"Geeigneter Originaltext wird im PDF-Inhaltsstrom geändert; Scantext nur optisch. Keine sichere Schwärzung."},
 es:{blocked:"No es posible editar este texto original de forma segura o la página está firmada/girada. Sin cambios.",processing:"Localizando texto original…",explain:"El texto nativo compatible cambia el contenido PDF; los escaneos solo cambian visualmente. No es censura segura."},
 pt:{blocked:"Texto original inseguro para edição ou página assinada/rotacionada. Nada foi alterado.",processing:"Localizando texto original…",explain:"O texto nativo compatível altera o conteúdo PDF; scans são apenas sobreposições visuais. Não é remoção segura."},
 ar:{blocked:"تعذّر تحديد النص الأصلي بأمان أو الصفحة موقعة أو مدوّرة. لم يتغير الملف.",processing:"جارٍ تحديد النص الأصلي…",explain:"يُعدّل النص الأصلي المدعوم في ملف PDF؛ النص الممسوح يتغير بصريًا فقط. هذا ليس حجبًا آمنًا."}
};
const NATIVE_IMAGE_COPY:Record<string,{select:string;replace:string;delete:string;undo:string;hint:string;rejected:string}>={
 zh:{select:"点击原图片进行编辑",replace:"替换原图片",delete:"删除原图片",undo:"撤销删除",hint:"直接拖动原图和四角缩放。原图暂不支持旋转；导出会修改原有绘制指令。",rejected:"无法安全编辑这张原图片"},
 en:{select:"Select original PDF image",replace:"Replace original image",delete:"Delete original image",undo:"Undo delete",hint:"Drag and resize original images. Native source images cannot rotate; output rewrites their drawing operator.",rejected:"Original image cannot be edited safely"},
 ja:{select:"元画像を選択",replace:"元画像を置換",delete:"元画像を削除",undo:"削除を戻す",hint:"ドラッグ・四隅でサイズ調整。元画像は回転できません。",rejected:"安全に編集できません"},
 ko:{select:"원본 이미지 선택",replace:"원본 이미지 교체",delete:"원본 이미지 삭제",undo:"삭제 취소",hint:"드래그하고 모서리에서 크기를 변경합니다. 회전은 미지원.",rejected:"안전하게 편집할 수 없습니다"},
 fr:{select:"Sélectionner l’image du PDF",replace:"Remplacer l’image",delete:"Supprimer l’image",undo:"Annuler",hint:"Déplacer et redimensionner par les coins. Pas de rotation de l’image native.",rejected:"Impossible de modifier cette image en toute sécurité"},
 de:{select:"Originalbild auswählen",replace:"Originalbild ersetzen",delete:"Originalbild löschen",undo:"Rückgängig",hint:"Originalbild ziehen und an Ecken skalieren. Keine Rotation.",rejected:"Sichere Bildbearbeitung nicht möglich"},
 es:{select:"Seleccionar imagen original",replace:"Sustituir imagen",delete:"Eliminar imagen",undo:"Deshacer",hint:"Arrastra y escala desde las esquinas. Sin rotación del original.",rejected:"No se puede editar de forma segura"},
 pt:{select:"Selecionar imagem original",replace:"Substituir imagem",delete:"Excluir imagem",undo:"Desfazer",hint:"Arraste e ajuste pelos cantos. Sem rotação da imagem original.",rejected:"Não é possível editar com segurança"},
 ar:{select:"تحديد الصورة الأصلية",replace:"استبدال الصورة",delete:"حذف الصورة",undo:"تراجع",hint:"اسحب الصورة وحجّمها من الزوايا. الدوران غير مدعوم.",rejected:"تعذر تعديل الصورة بأمان"},
};
const PAGE_OCR_LANG:Record<string,string>={zh:"chi_sim+eng",en:"eng",ja:"jpn+eng",ko:"kor+eng",fr:"fra+eng",de:"deu+eng",es:"spa+eng",pt:"por+eng",ar:"ara+eng"};
const RESIZE_LABEL:Record<string,string>={zh:"拖动角标调整大小",en:"Drag to resize",ja:"ドラッグでサイズを変更",ko:"끌어서 크기 조절",fr:"Glisser pour redimensionner",de:"Zum Skalieren ziehen",es:"Arrastra para cambiar el tamaño",pt:"Arraste para redimensionar",ar:"اسحب لتغيير الحجم"};
const SIGNING_WORDS:Record<string,{ink:string;seal:string;extract:string;again:string;download:string;preview:string;failure:string;hint:string}>={
 zh:{ink:"提取手写签名",seal:"添加印章",extract:"笔迹清晰度",again:"重新提取",download:"保存透明笔迹",preview:"透明笔迹预览",failure:"没有找到清晰的笔迹。请裁剪纸张周围的杂物、改善光线后重试。",hint:"自动去除纸张和阴影，只保留笔迹。处理在当前设备完成。"},
 en:{ink:"Extract handwritten signature",seal:"Add stamp",extract:"Ink sensitivity",again:"Extract again",download:"Save transparent signature",preview:"Transparent signature preview",failure:"No clear handwriting was found. Crop away surrounding objects and try again in better light.",hint:"Remove paper and shadows to keep only the handwriting. Processing stays on this device."},
 ja:{ink:"手書き署名を抽出",seal:"印鑑を追加",extract:"筆跡の濃さ",again:"再抽出",download:"透明署名を保存",preview:"透明な署名の確認",failure:"明確な筆跡が見つかりません。周囲を切り取り、明るい場所で再試行してください。",hint:"紙と影を除去して筆跡だけを残します。処理は端末内で行われます。"},
 ko:{ink:"손글씨 서명 추출",seal:"도장 추가",extract:"필기 감도",again:"다시 추출",download:"투명 서명 저장",preview:"투명 서명 미리보기",failure:"선명한 필기 흔적이 없습니다. 주변 물체를 잘라내고 밝은 곳에서 다시 시도하세요.",hint:"종이와 그림자를 제거하고 필기만 남깁니다. 처리는 기기에서 진행됩니다."},
 fr:{ink:"Extraire la signature manuscrite",seal:"Ajouter un tampon",extract:"Sensibilité de l’encre",again:"Réextraire",download:"Enregistrer la signature",preview:"Aperçu de la signature transparente",failure:"Aucune écriture nette détectée. Recadrez et réessayez avec un meilleur éclairage.",hint:"Retirez le papier et les ombres pour ne garder que l’écriture, directement sur cet appareil."},
 de:{ink:"Handschriftliche Signatur freistellen",seal:"Stempel hinzufügen",extract:"Strichempfindlichkeit",again:"Erneut freistellen",download:"Transparente Signatur speichern",preview:"Transparente Signatur prüfen",failure:"Keine klare Handschrift erkannt. Bitte Bild zuschneiden und bei besserem Licht erneut versuchen.",hint:"Papier und Schatten entfernen, nur die Handschrift bleibt. Alles auf diesem Gerät."},
 es:{ink:"Extraer firma manuscrita",seal:"Añadir sello",extract:"Sensibilidad de tinta",again:"Extraer de nuevo",download:"Guardar firma transparente",preview:"Vista previa de firma transparente",failure:"No se detectó escritura clara. Recorta el fondo y vuelve a intentarlo con mejor luz.",hint:"Elimina papel y sombras, conservando solo la firma. El proceso se realiza en este dispositivo."},
 pt:{ink:"Extrair assinatura manuscrita",seal:"Adicionar carimbo",extract:"Sensibilidade da tinta",again:"Extrair novamente",download:"Salvar assinatura transparente",preview:"Prévia da assinatura transparente",failure:"Não foi possível identificar a escrita. Recorte o fundo e tente novamente com mais luz.",hint:"Remove papel e sombras, mantendo só a escrita. Processamento no dispositivo."},
 ar:{ink:"استخراج التوقيع بخط اليد",seal:"إضافة ختم",extract:"حساسية الحبر",again:"استخراج مجددًا",download:"حفظ التوقيع الشفاف",preview:"معاينة توقيع شفاف",failure:"لم يتم العثور على كتابة واضحة. اقتطع الخلفية وحاول مجددًا بإضاءة أفضل.",hint:"إزالة الورق والظلال والإبقاء على الكتابة فقط. تتم المعالجة على جهازك."}
};
type ShapeKind="rect"|"ellipse"|"line"|"arrow"|"check"|"cross";
type Overlay={id:number;kind:"text"|"cover"|"image"|"shape"|"ink"|"highlight"|"note";shape?:ShapeKind;stroke?:string;strokeWidth?:number;opacity?:number;points?:{x:number;y:number}[];fontFamily?:string;bold?:boolean;italic?:boolean;underline?:boolean;align?:"left"|"center"|"right";lineHeight?:number;page:number;x:number;y:number;w:number;h:number;ratio?:number;angle?:number;text?:string;size?:number;color?:string;data?:string;stampSliceOf?:number;coverOriginal?:boolean;sourceKey?:string;nativeTarget?:NativePdfTextTarget;nativeImageTarget?:ImageEditTarget;nativeImageOriginal?:{x:number;y:number;w:number;h:number};nativeImageDeleted?:boolean;nativeImageReplacement?:boolean};
type StampSource={data:string;ratio:number;overlayId?:number};
const ROTATE_BEFORE_EDIT = {
 zh: "请在添加内容前旋转此页。当前编辑可直接保存。",
 en: "Rotate this page before adding content. You can save your current edits.",
 ja: "内容を追加する前にページを回転してください。現在の編集は保存できます。",
 ko: "내용을 추가하기 전에 페이지를 회전하세요. 현재 편집 내용은 저장할 수 있습니다.",
 fr: "Faites pivoter la page avant d’y ajouter du contenu. Vous pouvez enregistrer vos modifications.",
 de: "Drehen Sie die Seite vor dem Hinzufügen von Inhalten. Ihre Änderungen können Sie speichern.",
 es: "Gira la página antes de añadir contenido. Puedes guardar tus cambios actuales.",
 pt: "Gire a página antes de adicionar conteúdo. Você pode salvar as alterações atuais.",
 ar: "أدر الصفحة قبل إضافة محتوى. يمكنك حفظ التعديلات الحالية.",
} as const;

type Grip="move"|"rotate"|"nw"|"n"|"ne"|"e"|"se"|"s"|"sw"|"w";
type Gesture={id:number;pointerId:number;grip:Grip;startX:number;startY:number;angle0:number;rect:DOMRect;origin:Overlay;historyPushed?:boolean};

function blobBytes(bytes:Uint8Array){const copy=new Uint8Array(bytes.length);copy.set(bytes);return new Blob([copy.buffer],{type:"application/pdf"});}
export default function PdfEditorWorkbench({signingOnly=false}:{signingOnly?:boolean}){
 const {lang}=useLingxiLang();const c=PDF_EDITOR_COPY[lang];
 const toolId=signingOnly?"e-sign-pdf":"pdf-editor";
 const freeAcceptance=isFreeLocalAcceptanceTool(toolId);
 const sw=SIGNING_WORDS[lang]||SIGNING_WORDS.en;
 const [inkPreview,setInkPreview]=useState<{file:File;id:number;data:string}|null>(null);
 const [inkSensitivity,setInkSensitivity]=useState(60);
 const [showDrawPad,setShowDrawPad]=useState(false);
 const [inkError,setInkError]=useState("");
 const ux=UX2[lang]||UX2.en;
 const [accessError,setAccessError]=useState<{code:string;resumeDraftId:string}|null>(null);
 const [textColor,setTextColor]=useState(TEXT_COLORS[0]);
 const ult=ULT[lang]||ULT.en;
 const [tool,setTool]=useState<"select"|"rect"|"ellipse"|"line"|"arrow"|"pen"|"highlight"|"eraser"|"check"|"cross"|"note">("select");
 const [strokeColor,setStrokeColor]=useState("#b91c1c");const [strokeWidth,setStrokeWidth]=useState(2.5);const [hlColor,setHlColor]=useState("#fde047");
 const [fontId,setFontId]=useState("sans");const [fontSize,setFontSize]=useState(14);const [bold,setBold]=useState(false);const [italic,setItalic]=useState(false);const [underline,setUnderline]=useState(false);const [align,setAlign]=useState<"left"|"center"|"right">("left");const [lineHeight,setLineHeight]=useState(1.25);
 const [thumbs,setThumbs]=useState<string[]>([]);const dragPageRef=useRef<number|null>(null);
 const [formFields,setFormFields]=useState<{name:string;type:string;options?:string[]}[]>([]);const [formValues,setFormValues]=useState<Record<string,string|boolean>>({});const [flattenForm,setFlattenForm]=useState(true);
 const [pnOn,setPnOn]=useState(false);const [pnPos,setPnPos]=useState<"bottom"|"bottomR"|"top">("bottom");const [pnFormat,setPnFormat]=useState("{n} / {total}");
 const [wmOn,setWmOn]=useState(false);const [wmText,setWmText]=useState("灵犀场 LINGXIFIELD");const [wmOpacity,setWmOpacity]=useState(.14);
 const [exportName,setExportName]=useState("");
 const rootRef=useRef<HTMLDivElement|null>(null);
 const drawRef=useRef<{id:number;startX:number;startY:number}|null>(null);
 type Snapshot={overlays:Overlay[];file:File|null;pages:number;selectedPage:number};
 const historyRef=useRef<Snapshot[]>([]);const redoRef=useRef<Snapshot[]>([]);
 const [historyCount,setHistoryCount]=useState(0);const [redoCount,setRedoCount]=useState(0);
 const overlaysRef=useRef<Overlay[]>([]);const fileRef=useRef<File|null>(null);const pagesRef=useRef(0);const selectedPageRef=useRef(1);
 useEffect(()=>{overlaysRef.current=overlays},[overlays]);
 function snapshot():Snapshot{return{overlays:overlaysRef.current.map(o=>({...o,points:o.points?o.points.map(pt=>({...pt})):undefined})),file:fileRef.current,pages:pagesRef.current,selectedPage:selectedPageRef.current}}
 function applySnapshot(snap:Snapshot){setOverlays(snap.overlays);if(snap.file&&snap.file!==fileRef.current)setFile(snap.file);if(snap.pages)setPages(snap.pages);setSelectedPage(snap.selectedPage);setSelectedPageInput(String(snap.selectedPage));setPageRange(snap.pages?`1-${snap.pages}`:"");setSelectedOverlayId(null);setEditingTextId(null)}
 function pushHistory(){historyRef.current=[...historyRef.current.slice(-49),snapshot()];redoRef.current=[];setHistoryCount(historyRef.current.length);setRedoCount(0)}
 function undoEdit(){const prior=historyRef.current.pop();if(!prior)return;redoRef.current.push(snapshot());setHistoryCount(historyRef.current.length);setRedoCount(redoRef.current.length);applySnapshot(prior)}
 function redoEdit(){const next=redoRef.current.pop();if(!next)return;historyRef.current.push(snapshot());setHistoryCount(historyRef.current.length);setRedoCount(redoRef.current.length);applySnapshot(next)}
 useEffect(()=>{const onKey=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&!(e.target instanceof HTMLInputElement)&&!(e.target instanceof HTMLTextAreaElement)&&!(e.target instanceof HTMLSelectElement)){const k=e.key.toLowerCase();if(k==="z"&&e.shiftKey){e.preventDefault();redoEdit()}else if(k==="z"){e.preventDefault();undoEdit()}else if(k==="y"){e.preventDefault();redoEdit()}}};window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey)},[]);
 const[file,setFile]=useState<File|null>(null),[pages,setPages]=useState(0),[draftId,setDraftId]=useState(""),[officeReady,setOfficeReady]=useState(false),[officeChecked,setOfficeChecked]=useState(false),[officeFormats,setOfficeFormats]=useState<string[]>(["pdf"]),[overlays,setOverlays]=useState<Overlay[]>([]),[selectedPageInput,setSelectedPageInput]=useState("1"),[selectedPage,setSelectedPage]=useState(1),[text,setText]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[pageRange,setPageRange]=useState(""),[stamp,setStamp]=useState<StampSource|null>(null),[seamSide,setSeamSide]=useState<"right"|"left"|"top"|"bottom">("right"),[pageImage,setPageImage]=useState(""),[previewImages,setPreviewImages]=useState<string[]>([]),[previewNote,setPreviewNote]=useState(""),[rendering,setRendering]=useState(false),[seamNote,setSeamNote]=useState(""),[doneNote,setDoneNote]=useState("");
 const [authorizedDraftId,setAuthorizedDraftId]=useState("");
 const localExportAllowed=freeAcceptance||(TOOL_PASS_ENFORCED&&!!draftId&&draftId===authorizedDraftId);
 const loadingDocument=useRef(false);
 const [output,setOutput]=useState<{blob:Blob;name:string}|null>(null);
  const [editingTextId,setEditingTextId]=useState<number|null>(null);
 const [selectedOverlayId,setSelectedOverlayId]=useState<number|null>(null);
 const [sourceTextRegions,setSourceTextRegions]=useState<PdfTextRegion[]>([]);
 const [sourceImageRegions,setSourceImageRegions]=useState<NativeImageRegion[]>([]);
 const [pageImageSize,setPageImageSize]=useState({width:1,height:1});
 const [recognizingPage,setRecognizingPage]=useState(false),[recognitionMessage,setRecognitionMessage]=useState("");
 const recognitionAbort=useRef<AbortController|null>(null);
 const sourceUi=SOURCE_UI[lang]||SOURCE_UI.en;
 const nativeCopy=NATIVE_COPY[lang]||NATIVE_COPY.en;
 const imageCopy=NATIVE_IMAGE_COPY[lang]||NATIVE_IMAGE_COPY.en;
 useEffect(()=>()=>recognitionAbort.current?.abort(),[]);
 const gestureRef=useRef<Gesture|null>(null);
 const activeTouchRef=useRef<number|null>(null);
 const touchCornerRef=useRef<{id:number;grip:"se"|"rotate";startX:number;startY:number;pointerId:number;rect:DOMRect;origin:Overlay}|null>(null);
 const touchCornerUpdate=useRef<(x:number,y:number)=>void>(()=>{});
 const gestureUpdate=useRef<(x:number,y:number,id:number)=>void>(()=>{});
 useEffect(()=>{
  const move=(e:PointerEvent)=>{const corner=touchCornerRef.current;if(corner?.pointerId===e.pointerId){touchCornerUpdate.current(e.clientX,e.clientY);return}if(activeTouchRef.current!==null&&corner)return;gestureUpdate.current(e.clientX,e.clientY,e.pointerId)};
  const up=(e:PointerEvent)=>{if(activeTouchRef.current===null&&gestureRef.current?.pointerId===e.pointerId)gestureRef.current=null};
  // Follow the active finger when mobile PointerEvents are cancelled or coalesced.
  const touchMove=(e:TouchEvent)=>{
   const finger=activeTouchRef.current;if(finger===null)return;
   const t=Array.from(e.touches).find(item=>item.identifier===finger);if(!t)return;
   if(e.cancelable)e.preventDefault();
   if(touchCornerRef.current){touchCornerUpdate.current(t.clientX,t.clientY);return;}
   const g=gestureRef.current;if(g)gestureUpdate.current(t.clientX,t.clientY,g.pointerId);
  };
  const touchEnd=(e:TouchEvent)=>{
   const finger=activeTouchRef.current;if(finger===null)return;
   const t=Array.from(e.changedTouches).find(item=>item.identifier===finger);if(!t)return;
   if(touchCornerRef.current)touchCornerUpdate.current(t.clientX,t.clientY);
   else if(gestureRef.current)gestureUpdate.current(t.clientX,t.clientY,gestureRef.current.pointerId);
   touchCornerRef.current=null;activeTouchRef.current=null;gestureRef.current=null;
  };
  window.addEventListener("pointermove",move);window.addEventListener("pointerup",up);window.addEventListener("pointercancel",up);
  window.addEventListener("touchmove",touchMove,{passive:false});
  window.addEventListener("touchend",touchEnd);window.addEventListener("touchcancel",touchEnd);
  return()=>{
   window.removeEventListener("pointermove",move);window.removeEventListener("pointerup",up);window.removeEventListener("pointercancel",up);
   window.removeEventListener("touchmove",touchMove);window.removeEventListener("touchend",touchEnd);window.removeEventListener("touchcancel",touchEnd);
  };
 },[]);
 const renderRevision=useRef(0);
 // Clicking anywhere blank (outside an overlay and outside controls) hides
 // the selection handles, like Smallpdf/Acrobat; clicking an element reselects.
 useEffect(()=>{
  const onPointerDown=(e:PointerEvent)=>{
   const target=e.target instanceof Element?e.target:null;
   if(!target||target.closest('[data-testid="pdf-overlay"],button,input,select,textarea,a,label'))return;
   setSelectedOverlayId(null);setEditingTextId(null);
  };
  document.addEventListener("pointerdown",onPointerDown);
  return()=>document.removeEventListener("pointerdown",onPointerDown);
 },[]);
 const [hydrated,setHydrated]=useState(false);
 const [draftSaved,setDraftSaved]=useState(false);
 useEffect(()=>setHydrated(true),[]);
 const pendingDownload=useRef<{blob:Blob;name:string}|null>(null);
 const resultKey=`paid-result:${signingOnly?'e-sign-pdf':'pdf-editor'}`;
 useEffect(()=>{let alive=true;void loadPaidTaskDraft(resultKey).then(d=>{if(alive&&d?.file)setOutput({blob:d.file,name:d.fileName||'edited.pdf'})}).catch(()=>{});return()=>{alive=false}},[resultKey]);
 const previewFor=useRef<{file:File|null;overlays:Overlay[];pageRange:string}|null>(null);
 const stageRef=useRef<HTMLDivElement|null>(null);const plan=useMemo(()=>createExportPlan(pageRange,pages),[pageRange,pages]);const visible=overlays.filter(o=>o.page===selectedPage);
 useEffect(()=>{fileRef.current=file},[file]);useEffect(()=>{pagesRef.current=pages},[pages]);useEffect(()=>{selectedPageRef.current=selectedPage},[selectedPage]);
 useEffect(()=>{if(file&&!exportName)setExportName("lingxifield-"+file.name.replace(/\.pdf$/i,"")+"-edited.pdf")},[file]);
 // Page thumbnails for the page manager (low-res, capped, browser-only).
 useEffect(()=>{if(!file||signingOnly){setThumbs([]);return}let alive=true;let pdf:any=null;(async()=>{try{pdf=await openPdf(file);const total=Math.min(pdf.numPages,60);const out:string[]=[];for(let i=1;i<=total;i++){if(!alive)break;const r=await renderPdfPage(pdf,i,.16);out.push(r.canvas.toDataURL("image/jpeg",.65));r.canvas.width=r.canvas.height=1}if(alive)setThumbs(out)}catch{if(alive)setThumbs([])}finally{try{await pdf?.destroy?.()}catch{}}})();return()=>{alive=false}},[file,signingOnly]);
 // AcroForm field detection.
 useEffect(()=>{if(!file||signingOnly){setFormFields([]);return}let alive=true;(async()=>{try{const doc=await PDFDocument.load(await file.arrayBuffer(),{ignoreEncryption:true});const fields=doc.getForm().getFields().map((f:any)=>{const t=f.constructor?.name||"";let options:string[]|undefined;try{options=typeof f.getOptions==="function"?f.getOptions():undefined}catch{}return{name:f.getName(),type:t,options}});if(alive)setFormFields(fields)}catch{if(alive)setFormFields([])}})();return()=>{alive=false}},[file,signingOnly]);
 const renderSourcePage=useCallback(async(f:File,pageNumber:number)=>{
 const ticket=++renderRevision.current;setRendering(true);setSourceTextRegions([]);setSourceImageRegions([]);setRecognitionMessage("");
 let pdf:any=null;
 try{
  pdf=await openPdf(f);
  const page=await pdf.getPage(pageNumber),bounds=page.getViewport({scale:1});
  const scale=pdfEditorPreviewScale(bounds.width,bounds.height,window.devicePixelRatio||1,"editor");
  const result=await renderPdfPage(pdf,pageNumber,scale);
  const nativeText=signingOnly?[]:await page.getTextContent().then((content:any)=>pdfNativeTextRegions(content,page.getViewport({scale:1}))).catch(()=>[]);
  const nativeImages=!signingOnly?await import("@/lib/tools/pdf-native/native-image-edit").then(async m=>m.locateEditableNativeImages(new Uint8Array(await f.arrayBuffer()),pageNumber-1)).catch(()=>[]):[];
  if(ticket===renderRevision.current){
   setPageImage(result.canvas.toDataURL("image/png"));
   setSourceTextRegions(nativeText);
   setSourceImageRegions(nativeImages);
   setPageImageSize({width:result.canvas.width,height:result.canvas.height});
  }
  result.canvas.width=result.canvas.height=1;
 }catch{
  if(ticket===renderRevision.current){setPageImage("");setError("previewError")}
 }finally{
  try{await pdf?.destroy?.()}catch{}
  if(ticket===renderRevision.current)setRendering(false);
 }
},[signingOnly]);

 async function persistDraft(){setDraftSaved(false);if(!file||!draftId)throw new Error(deliveryText(lang,"draftSaveFailed"));try{await savePaidTaskDraft({id:draftId,toolId:signingOnly?"e-sign-pdf":"pdf-editor",file,fileName:file.name,fileType:file.type,state:{pages,overlays,selectedPage,pageRange,stamp,seamSide}});setDraftSaved(true)}catch{throw new Error(deliveryText(lang,"draftSaveFailed"))}}
 // PDF_EDITOR_DRAFT_V22
 useEffect(()=>{void fetch("/api/tools/document/capabilities",{cache:"no-store"}).then(r=>r.json()).then(d=>{const f=Array.isArray(d?.formats)?d.formats:["pdf"];setOfficeFormats(f);setOfficeReady(d?.officeReady===true)}).catch(()=>{setOfficeFormats(["pdf"]);setOfficeReady(false)}).finally(()=>setOfficeChecked(true))},[]);
 useEffect(()=>{const id=new URLSearchParams(location.search).get("resumeDraft")||"";if(!id)return;void(async()=>{const d=await loadPaidTaskDraft<any>(id);if(!d?.file)return;const tool=signingOnly?"e-sign-pdf":"pdf-editor";if(d.toolId!==tool)return;const st=d.state||{},f=new File([d.file],d.fileName||"document.pdf",{type:d.fileType||"application/pdf"});if(st.pendingIntake){void load(f);return}setDraftId(id);setFile(f);setPages(Number(st.pages||0));setOverlays(st.overlays||[]);setSelectedPage(Number(st.selectedPage||1));setSelectedPageInput(String(st.selectedPage||1));setPageRange(st.pageRange||"");setStamp(st.stamp||null);setSeamSide(st.seamSide||"right");await renderSourcePage(f,Number(st.selectedPage||1))})().catch(()=>setError("restoreError"))},[signingOnly,renderSourcePage]);
 useEffect(()=>{setDraftSaved(false);if(!file||!draftId)return;let active=true;const timer=setTimeout(()=>void savePaidTaskDraft({id:draftId,toolId:signingOnly?"e-sign-pdf":"pdf-editor",file,fileName:file.name,fileType:file.type,state:{pages,overlays,selectedPage,pageRange,stamp,seamSide}}).then(()=>{if(active)setDraftSaved(true)}).catch(()=>{if(active)setError(plainText(lang,"draftError"))}),250);return()=>{active=false;clearTimeout(timer)}},[file,draftId,pages,overlays,selectedPage,pageRange,stamp,seamSide,signingOnly,lang]);
 async function recognizeScannedPage(){
  if(!file||!pageImage||busy||recognizingPage||signingOnly)return;
  const ticket=renderRevision.current,ctrl=new AbortController();recognitionAbort.current=ctrl;
  setRecognizingPage(true);setRecognitionMessage(sourceUi.scanning);
  let worker:any=null;
  try{
   worker=await createOcrWorker(PAGE_OCR_LANG[lang]||"eng",{signal:ctrl.signal});
   if(ctrl.signal.aborted||ticket!==renderRevision.current)return;
   const result=await worker.recognize(pageImage,{}, {text:true,blocks:true});
   if(ctrl.signal.aborted||ticket!==renderRevision.current)return;
   const targets=pdfOcrTextRegions(result.data?.blocks,pageImageSize.width,pageImageSize.height);
   setSourceTextRegions(v=>[...v.filter(row=>row.source==="pdf"),...targets]);
   setRecognitionMessage(targets.length?sourceUi.ready:sourceUi.empty);
  }catch{if(!ctrl.signal.aborted&&ticket===renderRevision.current)setRecognitionMessage(sourceUi.failure)}
  finally{try{await worker?.terminate()}catch{}if(recognitionAbort.current===ctrl)recognitionAbort.current=null;setRecognizingPage(false)}
 }
 async function editExistingVisualText(region:PdfTextRegion){
  if(signingOnly||busy||!file)return;
  let nativeTarget:NativePdfTextTarget|undefined;
  const page=selectedPage,sourceFile=file;
  if(region.source==="pdf"){
   if(!Number.isFinite(region.pdfX)||!Number.isFinite(region.pdfY)){setRecognitionMessage(nativeCopy.blocked);return}
   setBusy(true);setRecognitionMessage(nativeCopy.processing);
   try{
    const {findNativePdfTextTarget}=await import("@/lib/tools/pdf-native/native-text-edit");
    const bytes=new Uint8Array(await sourceFile.arrayBuffer());
    const target=await findNativePdfTextTarget(bytes,page-1,{x:region.pdfX!,y:region.pdfY!});
    if(!target){setRecognitionMessage(nativeCopy.blocked);return}
    nativeTarget=target;
   }catch{setRecognitionMessage(nativeCopy.blocked);return}
   finally{setBusy(false)}
   if(file!==sourceFile||selectedPage!==page)return;
  }
  const id=Date.now()+Math.floor(Math.random()*10000);
  const px=Math.max(8,Math.min(48,region.h/100*(stageRef.current?.clientHeight||760)));
  setOverlays(v=>[...v,{id,kind:"text",page,x:region.x,y:region.y,w:Math.min(100-region.x,Math.max(4,region.w)),h:Math.min(100-region.y,Math.max(3,region.h)),text:region.text,size:px,coverOriginal:true,sourceKey:region.key,nativeTarget}]);
  if(nativeTarget)setRecognitionMessage(nativeCopy.explain);
  setSelectedOverlayId(id);setEditingTextId(id);
 }
 async function selectNativeImage(region:NativeImageRegion){
  if(signingOnly||busy||!file||!pageImage||overlays.some(o=>o.page===selectedPage&&o.sourceKey===region.key))return;
  const initialFile=file,page=selectedPage;
  setBusy(true);
  try{
   const pic=new Image();
   await new Promise<void>((ok,fail)=>{pic.onload=()=>ok();pic.onerror=()=>fail(Error("PREVIEW_IMAGE"));pic.src=pageImage});
   const sx=Math.max(0,Math.floor(pic.naturalWidth*region.x/100)),sy=Math.max(0,Math.floor(pic.naturalHeight*region.y/100));
   const sw=Math.max(1,Math.ceil(pic.naturalWidth*region.w/100)),sh=Math.max(1,Math.ceil(pic.naturalHeight*region.h/100));
   const crop=document.createElement("canvas");crop.width=sw;crop.height=sh;
   const ctx=crop.getContext("2d");if(!ctx)throw Error("PREVIEW_CANVAS");
   ctx.drawImage(pic,sx,sy,sw,sh,0,0,sw,sh);
   if(file!==initialFile||selectedPage!==page)return;
   const id=Date.now()+Math.floor(Math.random()*10000);
   setOverlays(items=>[...items,{id,kind:"image",page,x:region.x,y:region.y,w:region.w,h:region.h,ratio:region.aspect,data:crop.toDataURL("image/png"),sourceKey:region.key,nativeImageTarget:region.target,nativeImageOriginal:{x:region.x,y:region.y,w:region.w,h:region.h}}]);
   setSelectedOverlayId(id);
  }catch{setRecognitionMessage(imageCopy.rejected)}finally{setBusy(false)}
 }
 async function replaceNativeImage(o:Overlay,f:File){
  if(!o.nativeImageTarget||busy||f.size>20*1024*1024||!["image/png","image/jpeg"].includes(f.type)){setRecognitionMessage(imageCopy.rejected);return}
  setBusy(true);
  try{
   const data=await new Promise<string>((ok,fail)=>{const r=new FileReader();r.onload=()=>ok(String(r.result));r.onerror=()=>fail(Error("FILE_READ"));r.readAsDataURL(f)});
   const pic=new Image();await new Promise<void>((ok,fail)=>{pic.onload=()=>ok();pic.onerror=()=>fail(Error("IMAGE_DECODE"));pic.src=data});
   if(pic.naturalWidth<1||pic.naturalHeight<1)throw Error("EMPTY_IMAGE");
   setOverlays(items=>items.map(v=>v.id===o.id?{...v,data,nativeImageReplacement:true,nativeImageDeleted:false}:v));
   setSelectedOverlayId(o.id);
  }catch{setRecognitionMessage(imageCopy.rejected)}finally{setBusy(false)}
 }
 function deleteNativeImage(o:Overlay){setOverlays(items=>items.map(v=>v.id===o.id?{...v,nativeImageDeleted:true}:v));setSelectedOverlayId(null)}
 async function load(f:File){
  if(loadingDocument.current)return;
  // Honest gating: when no conversion provider is configured, say so before
  // the user confirms an upload that is guaranteed to fail.
  if(isOfficeDocument(f)&&!isBrowserConvertibleDocument(f)&&officeChecked&&!officeReady){setError(documentIntakeText(lang,"unavailable"));return}
  if(!confirmDocumentUpload([f],lang))return;
  setDoneNote("");setError("");
  if(!isDocumentInputFile(f)){setError(c.unsupported);return}
  loadingDocument.current=true;
  setBusy(true);
  try{
   let accessRequestId:string|undefined;
   try{accessRequestId=(await claimToolStart(toolId,1)).requestId}catch(e){
    const code=e instanceof ToolAccessError?e.code:"TOOL_ACCESS_UNAVAILABLE";
    // Keep the chosen file so signing in returns straight to this task
    // instead of making the user start over.
    const resumeId=newPaidTaskDraftId();
    await savePaidTaskDraft({id:resumeId,toolId,file:f,fileName:f.name,fileType:f.type,state:{pendingIntake:true}}).catch(()=>{});
    setAccessError({code,resumeDraftId:resumeId});
    setError(toolAccessMessage(lang,code));
    return;
   }
   setAccessError(null);
   const normalized=await normalizeDocumentFile(f,accessRequestId?{toolSlug:toolId,accessRequestId,operationId:accessRequestId}:undefined);
   let document;
   try{document=await PDFDocument.load(await normalized.arrayBuffer())}
   catch(e){const msg=e instanceof Error?e.message:"";if(/encrypt/i.test(msg)){setError(ult.encrypted);return}throw e}
   const count=document.getPageCount();
   if(count<1)throw new Error("EMPTY_PDF");
   setPreviewImages([]);setOverlays([]);setPageImage("");setSelectedOverlayId(null);setEditingTextId(null);
   const id=newPaidTaskDraftId();
   setOutput(null);pendingDownload.current=null;setStamp(null);setInkPreview(null);setInkError("");setSeamNote("");
   await deletePaidTaskDraft(resultKey).catch(()=>{});
   setDraftId(id);setAuthorizedDraftId(id);setFile(normalized);setPages(count);
   setSelectedPage(1);setSelectedPageInput("1");setPageRange(`1-${count}`);
  }catch(e){
   setError(e instanceof Error&&e.message.startsWith("DOCUMENT_")?documentIntakeError(lang,e):plainText(lang,"pdfError"));
  }finally{loadingDocument.current=false;setBusy(false)}
 }
 useEffect(()=>{if(file)void renderSourcePage(file,selectedPage)},[file,selectedPage,renderSourcePage]);
 function commitPageInput(){const n=Number(selectedPageInput);if(Number.isInteger(n)&&n>=1&&n<=pages){setSelectedPage(n);setSelectedPageInput(String(n));}else setSelectedPageInput(String(selectedPage));}
 function patch(id:number,k:Partial<Overlay>){setOverlays(v=>v.map(o=>o.id===id?{...o,...k}:o));}
 function patchDimension(id:number,key:"w"|"h",value:number){setOverlays(v=>v.map(o=>{if(o.id!==id)return o;const safe=Math.max(.5,Math.min(100,Number.isFinite(value)?value:o[key]));if(o.kind==="image"&&o.ratio){if(key==="w")return{...o,w:safe,h:Math.max(.5,Math.min(100,safe/o.ratio))};return{...o,h:safe,w:Math.max(.5,Math.min(100,safe*o.ratio))};}return{...o,[key]:safe};}));}
 function addText(preset?:string){const v=(preset??text).trim();if(!v)return;pushHistory();const id=Date.now(),lines=v.split("\n");const w=Math.min(85,Math.max(6,Math.max(...lines.map(x=>Array.from(x).length))*1.65+2)),h=Math.min(65,Math.max(3.5,lines.length*3.2));setOverlays(prev=>[...prev,{id,kind:"text",page:selectedPage,x:preset?58:10,y:preset?72:12,w,h,text:v,size:fontSize,color:textColor,fontFamily:fontId,bold,italic,underline,align,lineHeight}]);setSelectedOverlayId(id);if(!preset)setEditingTextId(id);setText("");}
 function addCover(){pushHistory();setOverlays(v=>[...v,{id:Date.now(),kind:"cover",page:selectedPage,x:10,y:12,w:35,h:8}]);}
 function placeImage(image:Overlay){
  pushHistory();
  setOverlays(current=>{
   const existing=current.filter(item=>item.page===image.page&&!item.nativeImageDeleted);
   const preferred={x:image.x,y:Math.min(image.y,100-image.h)};
   const positions=[preferred,{x:14,y:preferred.y},{x:preferred.x,y:24},{x:14,y:24}];
   const position=positions.find(({x,y})=>existing.every(item=>x+image.w+2<=item.x||x>=item.x+item.w+2||y+image.h+2<=item.y||y>=item.y+item.h+2))||preferred;
   return [...current,{...image,...position}];
  });
  setSelectedOverlayId(image.id);
 }
 async function addImage(f:File,asStamp=false,kind:"signature"|"stamp"="stamp"){
  setError("");setInkError("");
  try{
   if(asStamp){
    const prepared=await prepareSignatureOrStamp(f,kind,inkSensitivity);
    const ratio=prepared.width/prepared.height;
    const id=Date.now();
    if(kind==="stamp")setStamp({data:prepared.dataUrl,ratio,overlayId:id});
    const w=kind==="signature"?32:22,pageAspect=stageRef.current?stageRef.current.clientWidth/Math.max(1,stageRef.current.clientHeight):.707,h=Math.min(30,w*pageAspect/ratio);
    placeImage({id,kind:"image",page:selectedPage,x:kind==="signature"?58:50,y:58,w,h,ratio,data:prepared.dataUrl});
    if(kind==="signature")setInkPreview({file:f,id,data:prepared.dataUrl});
   }else{
    const data=await new Promise<string>((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result));r.onerror=()=>rej(new Error("IMAGE_READ_FAILED"));r.readAsDataURL(f)});
    const im=await new Promise<HTMLImageElement>((res,rej)=>{const x=new Image();x.onload=()=>res(x);x.onerror=rej;x.src=data});
    const ratio=im.naturalWidth/im.naturalHeight,w=22,pageAspect=stageRef.current?stageRef.current.clientWidth/Math.max(1,stageRef.current.clientHeight):.707,h=Math.min(30,w*pageAspect/ratio);
    const id=Date.now();placeImage({id,kind:"image",page:selectedPage,x:50,y:58,w,h,ratio,data});
   }
  }catch(e){
   if(kind==="signature")setInkError(sw.failure);
   else setError(plainText(lang,"imageError"));
  }
 }
 async function repeatInkExtraction(){
  if(!inkPreview)return;
  try{
   setInkError("");
   const prepared=await prepareSignatureOrStamp(inkPreview.file,"signature",inkSensitivity);
   const ratio=prepared.width/prepared.height;
   setInkPreview(v=>v?{...v,data:prepared.dataUrl}:v);
   const pageAspect=stageRef.current?stageRef.current.clientWidth/Math.max(1,stageRef.current.clientHeight):.707;
   setOverlays(v=>v.map(o=>o.id===inkPreview.id?{...o,data:prepared.dataUrl,ratio,h:Math.max(.7,Math.min(30,o.w*pageAspect/ratio))}:o));
  }catch{setInkError(sw.failure)}
 }

 function stagePoint(e:React.PointerEvent){const r=stageRef.current?.getBoundingClientRect();if(!r)return{x:0,y:0};return{x:Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)),y:Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100))}}
 function beginDraw(e:React.PointerEvent){
  if(tool==="select"||tool==="eraser")return;e.preventDefault();e.stopPropagation();
  const pt=stagePoint(e);pushHistory();const id=Date.now()+Math.floor(Math.random()*10000);
  if(tool==="check"||tool==="cross"){setOverlays(v=>[...v,{id,kind:"shape",shape:tool,page:selectedPage,x:pt.x-2,y:pt.y-1.4,w:4,h:2.8,stroke:tool==="check"?"#15803d":"#b91c1c",strokeWidth:3}]);setSelectedOverlayId(id);return}
  if(tool==="note"){setOverlays(v=>[...v,{id,kind:"note",page:selectedPage,x:pt.x,y:pt.y,w:26,h:9,text:lang==="zh"?"批注":"Note",size:13,color:"#713f12"}]);setSelectedOverlayId(id);setEditingTextId(id);return}
  drawRef.current={id,startX:pt.x,startY:pt.y};
  const base:Overlay=tool==="pen"?{id,kind:"ink",page:selectedPage,x:pt.x,y:pt.y,w:.5,h:.5,stroke:strokeColor,strokeWidth,points:[{x:0,y:0}]}
   :tool==="highlight"?{id,kind:"highlight",page:selectedPage,x:pt.x,y:pt.y,w:.5,h:2.2,stroke:hlColor,opacity:.45}
   :{id,kind:"shape",shape:tool,page:selectedPage,x:pt.x,y:pt.y,w:.5,h:.5,stroke:strokeColor,strokeWidth};
  setOverlays(v=>[...v,base]);setSelectedOverlayId(id);
  try{(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)}catch{}
 }
 function moveDraw(e:React.PointerEvent){
  const d=drawRef.current;if(!d)return;const pt=stagePoint(e);
  setOverlays(v=>v.map(o=>{if(o.id!==d.id)return o;
   if(o.kind==="ink"){const pts=[...(o.points||[]),{x:pt.x-o.x,y:pt.y-o.y}];const xs=pts.map(q=>q.x),ys=pts.map(q=>q.y);const minX=Math.min(...xs),minY=Math.min(...ys);return{...o,x:o.x+minX,y:o.y+minY,w:Math.max(.5,Math.max(...xs)-minX),h:Math.max(.5,Math.max(...ys)-minY),points:pts.map(q=>({x:q.x-minX,y:q.y-minY}))}}
   const x=Math.min(d.startX,pt.x),y=o.kind==="highlight"?d.startY:Math.min(d.startY,pt.y);
   return{...o,x,y,w:Math.max(.5,Math.abs(pt.x-d.startX)),h:o.kind==="highlight"?o.h:Math.max(.5,Math.abs(pt.y-d.startY))}}));
 }
 function endDraw(){const d=drawRef.current;drawRef.current=null;if(!d)return;setOverlays(v=>v.filter(o=>o.id!==d.id||o.kind==="ink"||o.w>1||o.h>1))}
 async function pageOp(op:"delete"|"duplicate"|"blank"|"rotate"|"extract"|"left"|"right",pageNum:number){
  if(!file||busy)return;setBusy(true);setError("");
  try{
   const doc=await PDFDocument.load(await file.arrayBuffer());const idx=pageNum-1;const total=doc.getPageCount();
   if(op==="extract"){const out=await PDFDocument.create();const[pg]=await out.copyPages(doc,[idx]);out.addPage(pg);await downloadBlob(blobBytes(await out.save()),`page-${pageNum}.pdf`);return}
   pushHistory();
   let remap=(p:number)=>p;let nextSelected=selectedPage;
   if(op==="delete"){if(total<=1)return;doc.removePage(idx);remap=p=>p===pageNum?-1:p>pageNum?p-1:p;nextSelected=Math.min(pageNum,total-1)}
   else if(op==="duplicate"){const[pg]=await doc.copyPages(doc,[idx]);doc.insertPage(idx+1,pg);remap=p=>p>pageNum?p+1:p;nextSelected=pageNum+1}
   else if(op==="blank"){const src=doc.getPage(idx);doc.insertPage(idx+1,[src.getWidth(),src.getHeight()]);remap=p=>p>pageNum?p+1:p;nextSelected=pageNum+1}
   else if(op==="rotate"){const pg=doc.getPage(idx);pg.setRotation(degrees((pg.getRotation().angle+90)%360))}
   else if(op==="left"||op==="right"){const other=op==="left"?idx-1:idx+1;if(other<0||other>=total)return;const pagesArr=doc.getPages();const a=pagesArr[idx],b=pagesArr[other];doc.removePage(Math.max(idx,other));doc.removePage(Math.min(idx,other));doc.insertPage(Math.min(idx,other),op==="left"?a:b);doc.insertPage(Math.max(idx,other),op==="left"?b:a);remap=p=>p===pageNum?other+1:p===other+1?pageNum:p;nextSelected=other+1}
   const bytes=new Uint8Array(await doc.save());const nf=new File([blobBytes(bytes)],file.name,{type:"application/pdf"});
   setOverlays(v=>v.map(o=>({...o,page:remap(o.page)})).filter(o=>o.page>0));
   setFile(nf);setPages(doc.getPageCount());setPageRange(`1-${doc.getPageCount()}`);setSelectedPage(nextSelected);setSelectedPageInput(String(nextSelected));setSelectedOverlayId(null);
  }catch{setError(plainText(lang,"pdfError"))}finally{setBusy(false)}
 }
 async function seam(){
  setSeamNote("");
  if(!stamp||!plan.valid)return;
  const img=await new Promise<HTMLImageElement>((resolve,reject)=>{
   const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=stamp.data;
  });
  const horizontal=seamSide==="top"||seamSide==="bottom";
  const sourceLength=horizontal?img.naturalHeight:img.naturalWidth;
  const pieces=plan.pages.map((page,index)=>{
   const start=Math.floor(sourceLength*index/plan.pages.length);
   const length=Math.max(1,Math.floor(sourceLength*(index+1)/plan.pages.length)-start);
   const part=document.createElement("canvas");
   part.width=horizontal?img.naturalWidth:length;
   part.height=horizontal?length:img.naturalHeight;
   const ctx=part.getContext("2d");
   if(!ctx)throw new Error("STAMP_CANVAS_UNAVAILABLE");
   ctx.drawImage(img,horizontal?0:start,horizontal?start:0,part.width,part.height,0,0,part.width,part.height);
   const ratio=part.width/part.height;
   const w=horizontal?52:9;
   const h=horizontal?Math.max(2,Math.min(12,w/ratio)):Math.max(18,Math.min(65,w/ratio));
   return{kind:"image" as const,page,x:seamSide==="right"?100-w:seamSide==="left"?0:24,
    y:seamSide==="bottom"?100-h:seamSide==="top"?0:22,w,h,ratio,data:part.toDataURL("image/png")};
  });
  pushHistory();
  const legacyStampId=[...overlays].reverse().find(item=>item.kind==="image"&&item.data===stamp.data)?.id;
  const sliceGroupId=stamp.overlayId??legacyStampId??Date.now();
  setOverlays(current=>{
   const originalId=stamp.overlayId??legacyStampId;
   const remaining=current.filter(item=>item.id!==originalId&&(originalId===undefined||item.stampSliceOf!==originalId));
   const firstId=current.reduce((next,item)=>Math.max(next,item.id+1),Date.now());
   return[...remaining,...pieces.map((piece,index)=>({...piece,id:firstId+index,stampSliceOf:sliceGroupId}))];
  });
  if(stamp.overlayId===undefined)setStamp({...stamp,overlayId:sliceGroupId});
  setSelectedOverlayId(null);
  setSeamNote(plainText(lang,"appliedCount",{count:plan.pages.length}));
 }
 async function verifyPdfPageCount(bytes:Uint8Array){const copy=new Uint8Array(bytes.length);copy.set(bytes);const candidate=new File([copy.buffer],"verify.pdf",{type:"application/pdf"});const reopened=await openPdf(candidate);try{return reopened.numPages}finally{await reopened.destroy?.()}}
  async function build(){if(!file)throw new Error("NO_FILE");if(!plan.valid)throw new Error(plan.error||"INVALID_EXPORT_PLAN");let baseBytes:Uint8Array=new Uint8Array(await file.arrayBuffer());const nativeEdits=overlays.filter(o=>o.kind==="text"&&o.nativeTarget).map(o=>({pageIndex:o.page-1,target:o.nativeTarget!}));if(nativeEdits.length){const {removeNativePdfTextRuns}=await import("@/lib/tools/pdf-native/native-text-edit");baseBytes=await removeNativePdfTextRuns(baseBytes,nativeEdits)}const imageOverlays=overlays.filter(o=>o.kind==="image"&&o.nativeImageTarget);
 if(imageOverlays.length){
  const {applyNativeImageChanges}=await import("@/lib/tools/pdf-native/native-image-edit");
  const changes:import("@/lib/tools/pdf-native/native-image-edit").NativeImageChange[]=[];
  const pdoc=await PDFDocument.load(baseBytes);
  for(const image of imageOverlays){
   const target=image.nativeImageTarget!,pageIndex=image.page-1,p=pdoc.getPage(pageIndex);
   if(!p||!Number.isFinite(image.x+image.y+image.w+image.h)||image.w<=0||image.h<=0)throw Error("PDF_IMAGE_GEOMETRY_INVALID");
   if(image.nativeImageDeleted){changes.push({pageIndex,target,action:{kind:"delete"}});continue}
   const rect={x:p.getWidth()*image.x/100,y:p.getHeight()*(1-(image.y+image.h)/100),width:p.getWidth()*image.w/100,height:p.getHeight()*image.h/100};
   const original=target.rect;
   const moved=Math.max(Math.abs(rect.x-original.x),Math.abs(rect.y-original.y),Math.abs(rect.width-original.width),Math.abs(rect.height-original.height))>.02;
   if(moved)changes.push({pageIndex,target,action:{kind:"move",rect}});
   if(image.nativeImageReplacement&&image.data){
    const mime=image.data.startsWith("data:image/png")?"image/png":image.data.startsWith("data:image/jpeg")?"image/jpeg":null;
    if(!mime)throw Error("PDF_IMAGE_REPLACE_FORMAT_INVALID");
    changes.push({pageIndex,target:moved?{...target,rect}:target,action:{kind:"replace",mime,dataUrl:image.data}});
   }
  }
  if(changes.length)baseBytes=await applyNativeImageChanges(baseBytes,changes);
 }
 const doc=await PDFDocument.load(baseBytes);
 if(formFields.length&&Object.keys(formValues).length){
  try{const form=doc.getForm();
   for(const f of formFields){const v=formValues[f.name];if(v===undefined)continue;
    try{if(f.type.includes("CheckBox")){const cb=form.getCheckBox(f.name);if(v)cb.check();else cb.uncheck()}
     else if(f.type.includes("Dropdown"))form.getDropdown(f.name).select(String(v));
     else if(f.type.includes("RadioGroup"))form.getRadioGroup(f.name).select(String(v));
     else if(f.type.includes("OptionList"))form.getOptionList(f.name).select(String(v));
     else form.getTextField(f.name).setText(String(v));}catch{}}
   try{form.updateFieldAppearances()}catch{}
   if(flattenForm)try{form.flatten()}catch{}
  }catch{}
 }
 for(const overlay of overlays){
  if(overlay.nativeImageTarget)continue;
  const page=doc.getPage(overlay.page-1);
  if(!page)continue;
  const media=page.getMediaBox(),crop=page.getCropBox();
  const left=Math.max(media.x,crop.x),bottom=Math.max(media.y,crop.y);
  const right=Math.min(media.x+media.width,crop.x+crop.width),top=Math.min(media.y+media.height,crop.y+crop.height);
  const box=right>left&&top>bottom?{x:left,y:bottom,width:right-left,height:top-bottom}:media;
  const turn=((page.getRotation().angle%360)+360)%360;
  const sideways=turn===90||turn===270;
  const viewWidth=sideways?box.height:box.width,viewHeight=sideways?box.width:box.height;
  const w=viewWidth*overlay.w/100,h=viewHeight*overlay.h/100;
  const vx=viewWidth*(overlay.x+overlay.w/2)/100,vy=viewHeight*(overlay.y+overlay.h/2)/100;
  const [cx,cy]=turn===90?[box.x+vy,box.y+vx]:turn===180?[box.x+box.width-vx,box.y+vy]:turn===270?[box.x+box.width-vy,box.y+box.height-vx]:[box.x+vx,box.y+box.height-vy];
  const angle=turn-(overlay.angle||0),radians=angle*Math.PI/180;
  const position=(width:number,height:number)=>({
   x:cx-(width*Math.cos(radians)-height*Math.sin(radians))/2,
   y:cy-(width*Math.sin(radians)+height*Math.cos(radians))/2,
   width,height,rotate:degrees(angle),
  });
  if(overlay.kind==="cover"||(overlay.kind==="text"&&overlay.coverOriginal&&!overlay.nativeTarget))page.drawRectangle({...position(w,h),color:rgb(1,1,1)});
  const rotPt=(fx:number,fy:number)=>{const lx=(fx-.5)*w,ly=(.5-fy)*h;return{x:cx+lx*Math.cos(radians)-ly*Math.sin(radians),y:cy+lx*Math.sin(radians)+ly*Math.cos(radians)}};
  if(overlay.kind==="highlight"){page.drawRectangle({...position(w,h),color:hexRgb(overlay.stroke||"#fde047"),opacity:overlay.opacity??.45})}
  else if(overlay.kind==="shape"){
   const col=hexRgb(overlay.stroke||"#b91c1c"),bw=Math.max(.5,overlay.strokeWidth||2.5);
   if(overlay.shape==="rect")page.drawRectangle({...position(w,h),borderColor:col,borderWidth:bw});
   else if(overlay.shape==="ellipse")page.drawEllipse({x:cx,y:cy,xScale:w/2,yScale:h/2,borderColor:col,borderWidth:bw,rotate:degrees(angle)});
   else if(overlay.shape==="line"||overlay.shape==="arrow"){const a=rotPt(0,1),b=rotPt(1,0);page.drawLine({start:a,end:b,thickness:bw,color:col});
    if(overlay.shape==="arrow"){const ang=Math.atan2(b.y-a.y,b.x-a.x),hl=Math.max(8,bw*4);for(const da of[2.65,-2.65])page.drawLine({start:b,end:{x:b.x+hl*Math.cos(ang+da),y:b.y+hl*Math.sin(ang+da)},thickness:bw,color:col})}}
   else if(overlay.shape==="check"){const pts=[rotPt(.05,.55),rotPt(.38,.9),rotPt(.95,.1)];for(let i=0;i<2;i++)page.drawLine({start:pts[i],end:pts[i+1],thickness:Math.max(1.5,bw),color:col})}
   else if(overlay.shape==="cross"){page.drawLine({start:rotPt(.1,.1),end:rotPt(.9,.9),thickness:Math.max(1.5,bw),color:col});page.drawLine({start:rotPt(.9,.1),end:rotPt(.1,.9),thickness:Math.max(1.5,bw),color:col})}
  }
  else if(overlay.kind==="ink"&&overlay.points&&overlay.points.length>1){
   const col=hexRgb(overlay.stroke||"#b91c1c");
   for(let i=1;i<overlay.points.length;i++){const a=rotPt(overlay.w?overlay.points[i-1].x/overlay.w:0,overlay.h?overlay.points[i-1].y/overlay.h:0),b=rotPt(overlay.w?overlay.points[i].x/overlay.w:0,overlay.h?overlay.points[i].y/overlay.h:0);page.drawLine({start:a,end:b,thickness:Math.max(.6,overlay.strokeWidth||2.5),color:col})}
  }
  else if(overlay.kind==="note"){
   page.drawRectangle({...position(w,h),color:rgb(1,.98,.85),borderColor:rgb(.85,.7,.2),borderWidth:1});
   if(overlay.text?.trim()){const png=await doc.embedPng(await renderPdfTextImage(overlay.text,Math.max(18,(overlay.size||13)*2),overlay.color||"#713f12"));const ratio=png.width/png.height,dh=Math.min(h*.9,Math.max(10,(w*.94)/ratio)),dw=Math.min(w*.94,dh*ratio);page.drawImage(png,position(dw,dh))}
  }
  else if(overlay.kind==="text"&&overlay.text?.trim()){
   const fontCss=(FONT_OPTIONS.find(f=>f.id===overlay.fontFamily)||FONT_OPTIONS[0]).css;
   const png=await doc.embedPng(await renderPdfTextImage(overlay.text,Math.max(18,(overlay.size||14)*2),overlay.color||"#142033",{fontFamily:fontCss,bold:overlay.bold,italic:overlay.italic,underline:overlay.underline,align:overlay.align,lineHeight:overlay.lineHeight}));
   const ratio=png.width/png.height,dh=Math.min(h,Math.max(10,w/ratio)),dw=Math.min(w,dh*ratio);
   page.drawImage(png,position(dw,dh));
  }else if(overlay.kind==="image"&&overlay.data){
   const bytes=Uint8Array.from(atob(overlay.data.split(",")[1]),value=>value.charCodeAt(0));
   const image=overlay.data.startsWith("data:image/png")?await doc.embedPng(bytes):await doc.embedJpg(bytes);
   const ratio=image.width/image.height,dw=Math.min(w,h*ratio),dh=dw/ratio;
   page.drawImage(image,position(dw,dh));
  }
 }
  if(pnOn||wmOn){
  const total=doc.getPageCount();
  for(const n of plan.pages){const page=doc.getPage(n-1);if(!page)continue;const pw=page.getWidth(),ph=page.getHeight();
   if(wmOn&&wmText.trim()){const png=await doc.embedPng(await renderPdfTextImage(wmText,54,"#64748b",{bold:true}));const ratio=png.width/png.height,ww=pw*.62,hh=ww/ratio;
    for(const fy of[.22,.5,.78])for(const fx of[.28,.72])page.drawImage(png,{x:pw*fx-ww/2,y:ph*fy-hh/2,width:ww,height:hh,rotate:degrees(32),opacity:wmOpacity});}
   if(pnOn){const label=pnFormat.replace("{n}",String(n)).replace("{total}",String(total));const png=await doc.embedPng(await renderPdfTextImage(label,22,"#475569"));const ratio=png.width/png.height,hh=13,ww=hh*ratio;
    const x=pnPos==="bottomR"?pw-ww-36:pw/2-ww/2,y=pnPos==="top"?ph-30:22;page.drawImage(png,{x,y,width:ww,height:hh});}
  }
 }
 const ids=plan.pages.map(n=>n-1);if(ids.length!==doc.getPageCount()||ids.some((v,i)=>v!==i)){const out=await PDFDocument.create();for(const p of await out.copyPages(doc,ids))out.addPage(p);return await savePdfWithReopenCheck(out,ids.length,verifyPdfPageCount)}return await savePdfWithReopenCheck(doc,doc.getPageCount(),verifyPdfPageCount);}
 async function previewNow(){
 setSelectedOverlayId(null);setEditingTextId(null);
 setBusy(true);setError("");setPreviewImages([]);setPreviewNote("");
 let pdf:any=null;
 try{
  const bytes=await build();pdf=await openPdf(new File([blobBytes(bytes)],"preview.pdf",{type:"application/pdf"}));
  const limit=Math.min(pdf.numPages,12),images:string[]=[];
  for(let i=1;i<=limit;i++){
   const page=await pdf.getPage(i),bounds=page.getViewport({scale:1});
   const scale=pdfEditorPreviewScale(bounds.width,bounds.height,window.devicePixelRatio||1,"preview");
   const rendered=await renderPdfPage(pdf,i,scale);
   images.push(rendered.canvas.toDataURL("image/png"));
  }
  previewFor.current={file,overlays,pageRange};
  setPreviewImages(images);setPreviewNote(c.ready+": "+(pdf.numPages>limit?limit+"/"+pdf.numPages:pdf.numPages));
 }catch{setError(plainText(lang,"previewError"))}
 finally{try{await pdf?.destroy?.()}catch{}setBusy(false)}
}
 // PDF_PAID_TASK_RESET_V46
 async function resetPaidTask(){const old=draftId;setDraftSaved(false);setFile(null);setPages(0);setDraftId("");setAuthorizedDraftId("");setOverlays([]);setSourceImageRegions([]);setEditingTextId(null);setSelectedPage(1);setSelectedPageInput("1");setText("");setError("");setPageRange("");setStamp(null);setInkPreview(null);setInkError("");setPageImage("");setPreviewImages([]);setPreviewNote("");setSeamNote("");if(old)await deletePaidTaskDraft(old).catch(()=>{});try{const u=new URL(location.href);u.searchParams.delete("resumeQuote");u.searchParams.delete("resumeDraft");history.replaceState(null,"",u.pathname+(u.search?u.search:"")+u.hash)}catch{}}
 async function buildExport(){const raw=(exportName||`lingxifield-${file?.name||"edited.pdf"}`).trim().replace(/[\\/:*?"<>|]/g,"-");return {blob:blobBytes(await build()),name:/\.pdf$/i.test(raw)?raw:raw+".pdf"}}
 async function exportNow(){setBusy(true);setError("");try{const result=await buildExport();setOutput(result);pendingDownload.current=result;await savePaidTaskDraft({id:resultKey,toolId:resultKey,file:result.blob,fileName:result.name,fileType:result.blob.type,state:{ready:true}}).catch(()=>{});setDoneNote(deliveryText(lang,"ready"))}catch(e){setError(plainText(lang,"fileError"));throw e}finally{setBusy(false)}}
 async function saveLocalPdf(){
  if(busy||!localExportAllowed)return;
  setBusy(true);
  setError("");
  try{
   const result=await buildExport();
   await downloadBlob(result.blob,result.name);
  }catch{setError(plainText(lang,"fileError"))}
  finally{setBusy(false)}
 }
 async function completeExport(){await resetPaidTask();const result=pendingDownload.current;pendingDownload.current=null;if(result)await downloadBlob(result.blob,result.name);else setDoneNote(deliveryText(lang,"existing"));}
 async function rotateCurrent(){if(!file||busy||visible.length>0)return;setBusy(true);try{const d=await PDFDocument.load(await file.arrayBuffer()),p=d.getPage(selectedPage-1);p.setRotation(degrees((p.getRotation().angle+90)%360));const bytes=new Uint8Array(await d.save()),nf=new File([blobBytes(bytes)],file.name,{type:"application/pdf"});setFile(nf);await renderSourcePage(nf,selectedPage)}catch{setError(plainText(lang,"pdfError"))}finally{setBusy(false)}}
 // A touch can land on the overlay's 44px corner target yet dispatch its
 // pointer event to the overlay itself after mobile hit-testing/reflow. Resolve
 // the intended handle from its actual rendered rectangle before choosing move.
 function overlayDragGrip(host:HTMLElement,target:EventTarget|null,x:number,y:number):Grip|null{
  const targetElement=target instanceof Element?target:null;
  const interactive=targetElement?.closest("button,input,textarea,a");
  if(interactive&&host.contains(interactive))return null; // Child controls own their gestures.
  for(const grip of ["rotate","se"] as const){
   const control=host.querySelector<HTMLElement>('[data-testid="pdf-grip-'+grip+'"]');
   if(!control)continue;
   const r=control.getBoundingClientRect();
   if(r.width>0&&r.height>0&&x>=r.left-2&&x<=r.right+2&&y>=r.top-2&&y<=r.bottom+2)return grip;
  }
  return "move";
 }
 function overlayTouchGrip(host:HTMLElement,target:EventTarget|null,x:number,y:number):"se"|"rotate"|null{
  const targetElement=target instanceof Element?target:null;
  const direct=targetElement?.closest('[data-testid^="pdf-grip-"]');
  if(direct&&host.contains(direct)){
   const name=direct.getAttribute("data-testid")?.slice("pdf-grip-".length);
   return name==="se"||name==="rotate"?name:null;
  }
  const geometric=overlayDragGrip(host,target,x,y);
  if(geometric==="se"||geometric==="rotate")return geometric;
  // Mobile touch may hit the overlay instead of the visible corner after
  // scrolling. Keep an accessible finger-sized capture zone around the grip.
  const corner=host.querySelector<HTMLElement>('[data-testid="pdf-grip-se"]');
  if(corner&&corner.getClientRects().length){
   const r=host.getBoundingClientRect(),radius=40;
   if(x>=r.right-radius&&x<=r.right+radius&&y>=r.bottom-radius&&y<=r.bottom+radius)return "se";
  }
  return null;
 }
 function beginGesture(id:number,grip:Grip,clientX:number,clientY:number,pointerId:number){
  const stage=stageRef.current,o=overlays.find(v=>v.id===id);
  if(!stage||!o||editingTextId===id||o.nativeImageDeleted||(o.nativeImageTarget&&grip==="rotate"))return;
  setSelectedOverlayId(id);
  const r=stage.getBoundingClientRect(),cx=r.left+(o.x+o.w/2)*r.width/100,cy=r.top+(o.y+o.h/2)*r.height/100;
  gestureRef.current={id,pointerId,grip,startX:clientX,startY:clientY,angle0:Math.atan2(clientY-cy,clientX-cx),rect:r,origin:{...o}};
 }
 function startGesture(e:React.PointerEvent,id:number,grip:Grip){
  if(grip!=="move")e.preventDefault();e.stopPropagation();
  // Never downgrade an active corner resize to "move" during bubbling.
  const prior=gestureRef.current;
  if(grip==="move"&&prior?.id===id&&prior.pointerId===e.pointerId&&prior.grip!=="move")return;
  beginGesture(id,grip,e.clientX,e.clientY,e.pointerId);
  if(gestureRef.current?.pointerId===e.pointerId)try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
 }
 function startTouchGesture(e:React.TouchEvent,id:number,grip:Grip){
  if(e.touches.length!==1)return;
  const t=e.changedTouches[0];if(!t)return;
  e.stopPropagation();if(e.cancelable)e.preventDefault();
  activeTouchRef.current=t.identifier;
  // Most browsers start PointerEvents first; touch-only devices can also begin here.
  const current=gestureRef.current;
  // Mobile touchstart is the second opportunity to correct a pointerdown that
  // was hit-tested against the moving overlay rather than its corner handle.
  if(!current||current.id!==id||(grip!=="move"&&current.grip==="move"))
   beginGesture(id,grip,t.clientX,t.clientY,current?.id===id?current.pointerId:-1);
 }
gestureUpdate.current=(px,py,pid)=>{
 const g=gestureRef.current;if(!g||g.pointerId!==pid)return;
 if(!g.historyPushed&&(Math.abs(px-g.startX)>2||Math.abs(py-g.startY)>2)){g.historyPushed=true;pushHistory()}
 const o=g.origin,dx=(px-g.startX)/g.rect.width*100,dy=(py-g.startY)/g.rect.height*100;
 const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
 if(g.grip==="move"){const a=(o.angle||0)*Math.PI/180,c=Math.abs(Math.cos(a)),sn=Math.abs(Math.sin(a)),bw=c*o.w+sn*o.h*g.rect.height/g.rect.width,bh=sn*o.w*g.rect.width/g.rect.height+c*o.h;const cx=clamp(o.x+o.w/2+dx,bw/2,100-bw/2),cy=clamp(o.y+o.h/2+dy,bh/2,100-bh/2);patch(g.id,{x:cx-o.w/2,y:cy-o.h/2});return}
 if(g.grip==="rotate"){const cx=g.rect.left+(o.x+o.w/2)*g.rect.width/100,cy=g.rect.top+(o.y+o.h/2)*g.rect.height/100;patch(g.id,{angle:snappedAngle((o.angle||0)+(Math.atan2(py-cy,px-cx)-g.angle0)*180/Math.PI*0.65)});return}
 const west=g.grip.includes("w"),east=g.grip.includes("e"),north=g.grip.includes("n"),south=g.grip.includes("s");
 let w=Math.max(.7,o.w+(east?dx:west?-dx:0)),h=Math.max(.7,o.h+(south?dy:north?-dy:0));
 if(o.kind==="image"&&o.ratio&&o.ratio>0){const rel=o.ratio*g.rect.height/g.rect.width;if(!east&&!west)w=h*rel;else h=w/rel}
 const maxW=west?o.x+o.w:100-o.x,maxH=north?o.y+o.h:100-o.y,f=Math.min(1,maxW/w,maxH/h);
 w=Math.max(.7,w*f);h=Math.max(.7,h*f);
 const x=west?o.x+o.w-w:o.x,y=north?o.y+o.h-h:o.y,size=o.kind==="text"?clamp((o.size||14)*Math.min(w/Math.max(o.w,.7),h/Math.max(o.h,.7)),6,144):o.size;
 patch(g.id,{x:clamp(x,0,100-w),y:clamp(y,0,100-h),w,h,size});
};
// A captured mobile finger may target the overlay instead of its corner button.
 // Apply the real touch displacement from the original overlay snapshot, avoiding
 // pointer-id mismatches and accidental replacement by a move gesture.
 touchCornerUpdate.current=(px,py)=>{
  const corner=touchCornerRef.current;if(!corner)return;
  const o=corner.origin,r=corner.rect;
  if(!r.width||!r.height)return;
  const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
  if(corner.grip==="rotate"){
   const cx=r.left+(o.x+o.w/2)*r.width/100,cy=r.top+(o.y+o.h/2)*r.height/100;
   const originalAngle=Math.atan2(corner.startY-cy,corner.startX-cx);
   patch(corner.id,{angle:snappedAngle((o.angle||0)+(Math.atan2(py-cy,px-cx)-originalAngle)*180/Math.PI*0.65)});
   return;
  }
  const dx=(px-corner.startX)/r.width*100,dy=(py-corner.startY)/r.height*100;
  let w=Math.max(.7,o.w+dx),h=Math.max(.7,o.h+dy);
  if(o.kind==="image"&&o.ratio&&o.ratio>0)h=w/(o.ratio*r.height/r.width);
  const f=Math.min(1,(100-o.x)/w,(100-o.y)/h);
  w=Math.max(.7,w*f);h=Math.max(.7,h*f);
  const size=o.kind==="text"?clamp((o.size||14)*Math.min(w/Math.max(o.w,.7),h/Math.max(o.h,.7)),6,144):o.size;
  patch(corner.id,{w,h,size});
 };
function handlePointerMove(e:React.PointerEvent){const corner=touchCornerRef.current;if(corner?.pointerId===e.pointerId){touchCornerUpdate.current(e.clientX,e.clientY);return}if(activeTouchRef.current!==null&&corner)return;gestureUpdate.current(e.clientX,e.clientY,e.pointerId)}
function stopPointer(e:React.PointerEvent){
 // The last CDP/mobile touch movement can be coalesced into pointerup.
 // Commit the final real pointer position before releasing the gesture.
 gestureUpdate.current(e.clientX,e.clientY,e.pointerId);
 if(activeTouchRef.current===null)gestureRef.current=null;
}
function cancelPointer(){if(activeTouchRef.current===null)gestureRef.current=null}
 return <div ref={rootRef} className="space-y-5 bg-[var(--lx-bg)]">{!signingOnly&&<div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"><span>{ult.quota}</span><a href="/tools/pass" className="font-semibold underline">{ult.pass}</a><span className="text-xs">{ult.boundary}</span></div>}{output&&<section data-testid="paid-export-result" className="rounded-2xl border p-5 space-y-3"><h2 className="font-semibold">{deliveryText(lang,"complete")}</h2><p className="break-all">{output.name}</p><p className="text-sm">{deliveryText(lang,"ready")}</p><div className="flex flex-wrap gap-3"><ResultFileActions blob={output.blob} name={output.name}/><button className="rounded-xl border px-4 py-3" onClick={()=>{setOutput(null);setDoneNote("");void deletePaidTaskDraft(resultKey);void resetPaidTask()}}>{deliveryText(lang,"fresh")}</button></div></section>}{!output&&doneNote&&<div role="status" className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-4 py-3 text-sm"><b>{doneNote}</b></div>}<label onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const f=e.dataTransfer.files?.[0];if(f)void load(f)}} className="block cursor-pointer rounded-2xl border border-dashed border-[var(--lx-line)] bg-[var(--lx-soft)] p-7 text-center"><input type="file" accept={DOCUMENT_INPUT_ACCEPT} disabled={!hydrated||busy} className="hidden" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void load(f)}}/><b>{busy&&!file?c.opening:c.upload}</b><span className="mt-1 block text-sm text-[var(--lx-muted)]">{ux.drag}</span><span className="mt-2 block text-xs text-[var(--lx-muted)]">{ux.formats}</span><span className="mt-1 block text-xs text-[var(--lx-muted)]">{ux.free}</span></label>{file&&<><div className="flex flex-wrap items-center gap-2 text-sm"><span data-testid="pdf-source-page-count" className="rounded-full bg-[var(--lx-soft)] px-3 py-2">{plainText(lang,"pageCount",{count:pages})}</span><button disabled={selectedPage<=1} onClick={()=>{const n=Math.max(1,selectedPage-1);setSelectedPage(n);setSelectedPageInput(String(n))}} className="rounded-full border px-3 py-2">{c.prev}</button><label className="rounded-full border px-3 py-2">{c.page} <input data-testid="pdf-page-number-input" aria-label={c.page} inputMode="numeric" value={selectedPageInput} onChange={e=>setSelectedPageInput(e.target.value)} onBlur={commitPageInput} onKeyDown={e=>{if(e.key==="Enter")commitPageInput()}} className="w-12 bg-transparent text-center"/></label><button disabled={selectedPage>=pages} onClick={()=>{const n=Math.min(pages,selectedPage+1);setSelectedPage(n);setSelectedPageInput(String(n))}} className="rounded-full border px-3 py-2">{c.next}</button><button disabled={busy||visible.length>0} aria-describedby={visible.length>0?"pdf-rotate-before-edit":undefined} onClick={()=>void rotateCurrent()} className="rounded-full border px-3 py-2 disabled:opacity-40">{c.rotate}</button><button type="button" disabled={!historyCount} onClick={undoEdit} className="rounded-full border px-3 py-2 disabled:opacity-40">{ux.undo}</button><button type="button" disabled={!redoCount} onClick={redoEdit} className="rounded-full border px-3 py-2 disabled:opacity-40">{ult.redo}</button><button type="button" onClick={()=>{try{void rootRef.current?.requestFullscreen()}catch{}}} className="rounded-full border px-3 py-2">{ult.fullscreen}</button>{visible.length>0&&<p id="pdf-rotate-before-edit" className="basis-full text-xs text-[var(--lx-muted)]">{ROTATE_BEFORE_EDIT[lang]||ROTATE_BEFORE_EDIT.en}</p>}{!signingOnly&&<button type="button" disabled={!pageImage||busy||recognizingPage} onClick={()=>void recognizeScannedPage()} className="rounded-full border px-3 py-2 disabled:opacity-40">{recognizingPage?sourceUi.scanning:sourceUi.scan}</button>}</div>{!signingOnly&&sourceTextRegions.length>0&&<p className="text-xs text-[var(--lx-muted)]">{sourceUi.hint} · {nativeCopy.explain}</p>}{recognitionMessage&&<p role="status" className="text-xs text-[var(--lx-muted)]">{recognitionMessage}</p>}{!signingOnly&&<div className="space-y-3">
<div className="sticky top-2 z-20 rounded-2xl border bg-[var(--lx-bg)]/95 p-3 backdrop-blur">
 <div className="mb-2 flex flex-wrap items-center gap-2"><b className="text-sm">{ult.tools}</b>
 {([["select",ult.select],["rect",ult.rect],["ellipse",ult.ellipse],["line",ult.line],["arrow",ult.arrow],["pen",ult.pen],["highlight",ult.highlight],["eraser",ult.eraser],["check",ult.check],["cross",ult.cross],["note",ult.note]] as const).map(([id,label])=><button key={id} type="button" data-testid={"pdf-tool-"+id} onClick={()=>setTool(id)} className={"rounded-full border px-3 py-1.5 text-sm "+(tool===id?"bg-[var(--lx-ink)] text-[var(--lx-bg)]":"")}>{label}</button>)}
 </div>
 <div className="flex flex-wrap items-center gap-3 text-sm">
  <label className="flex items-center gap-1">{ult.stroke}<input type="color" value={strokeColor} onChange={e=>setStrokeColor(e.target.value)} className="h-8 w-10 cursor-pointer rounded border"/></label>
  <label className="flex items-center gap-1">{ult.width}<input type="range" min="1" max="8" step=".5" value={strokeWidth} onChange={e=>setStrokeWidth(Number(e.target.value))}/><span>{strokeWidth}</span></label>
  <span className="flex items-center gap-1">{ult.hl}{["#fde047","#86efac","#f9a8d4","#93c5fd"].map(c=><button key={c} type="button" aria-label={c} onClick={()=>{setHlColor(c);setTool("highlight")}} className={"h-6 w-6 rounded-full border-2 "+(hlColor===c?"border-sky-600":"border-transparent")} style={{backgroundColor:c}}/>)}</span>
 </div>
 <div className="mt-2 flex flex-wrap items-center gap-2 text-sm"><b>{ult.style}</b>
  <select aria-label={ult.font} value={fontId} onChange={e=>{setFontId(e.target.value);const sel=overlays.find(o=>o.id===selectedOverlayId&&o.kind==="text");if(sel)patch(sel.id,{fontFamily:e.target.value})}} className="rounded-lg border px-2 py-1.5">{FONT_OPTIONS.map(f=><option key={f.id} value={f.id}>{f.label}</option>)}</select>
  <label className="flex items-center gap-1">{ult.size}<input type="number" min="8" max="72" value={fontSize} onChange={e=>{const v=Math.max(8,Math.min(72,Number(e.target.value)||14));setFontSize(v);const sel=overlays.find(o=>o.id===selectedOverlayId&&o.kind==="text");if(sel)patch(sel.id,{size:v})}} className="w-16 rounded-lg border px-2 py-1.5"/></label>
  {([["B",bold,setBold,"bold"],["I",italic,setItalic,"italic"],["U",underline,setUnderline,"underline"]] as const).map(([label,val,setter,key])=><button key={key} type="button" aria-pressed={val} onClick={()=>{setter(!val);const sel=overlays.find(o=>o.id===selectedOverlayId&&o.kind==="text");if(sel)patch(sel.id,{[key]:!val} as Partial<Overlay>)}} className={"rounded-lg border px-2.5 py-1.5 "+(val?"bg-[var(--lx-ink)] text-[var(--lx-bg)]":"")+(key==="bold"?" font-bold":key==="italic"?" italic":" underline")}>{label}</button>)}
  <select aria-label={ult.align} value={align} onChange={e=>{const v=e.target.value as "left"|"center"|"right";setAlign(v);const sel=overlays.find(o=>o.id===selectedOverlayId&&o.kind==="text");if(sel)patch(sel.id,{align:v})}} className="rounded-lg border px-2 py-1.5"><option value="left">左</option><option value="center">中</option><option value="right">右</option></select>
  <label className="flex items-center gap-1">{ult.lh}<input type="range" min="1" max="2" step=".05" value={lineHeight} onChange={e=>{const v=Number(e.target.value);setLineHeight(v);const sel=overlays.find(o=>o.id===selectedOverlayId&&o.kind==="text");if(sel)patch(sel.id,{lineHeight:v})}}/></label>
 </div>
</div>
{thumbs.length>0&&<div className="rounded-2xl border p-3"><div className="mb-2 flex flex-wrap items-center gap-2 text-sm"><b>{ult.pages}</b>
 <button type="button" disabled={busy||pages<=1} onClick={()=>void pageOp("delete",selectedPage)} className="rounded-full border px-3 py-1 disabled:opacity-40">{ult.delPage}</button>
 <button type="button" disabled={busy} onClick={()=>void pageOp("duplicate",selectedPage)} className="rounded-full border px-3 py-1">{ult.dupPage}</button>
 <button type="button" disabled={busy} onClick={()=>void pageOp("blank",selectedPage)} className="rounded-full border px-3 py-1">{ult.blankPage}</button>
 <button type="button" disabled={busy} onClick={()=>void pageOp("rotate",selectedPage)} className="rounded-full border px-3 py-1">{c.rotate}</button>
 <button type="button" disabled={busy} onClick={()=>void pageOp("extract",selectedPage)} className="rounded-full border px-3 py-1">{ult.extractPage}</button>
 <button type="button" disabled={busy||selectedPage<=1} onClick={()=>void pageOp("left",selectedPage)} className="rounded-full border px-3 py-1 disabled:opacity-40">{ult.moveL}</button>
 <button type="button" disabled={busy||selectedPage>=pages} onClick={()=>void pageOp("right",selectedPage)} className="rounded-full border px-3 py-1 disabled:opacity-40">{ult.moveR}</button></div>
 <div className="flex gap-2 overflow-x-auto pb-1">{thumbs.map((src,i)=><button key={i} type="button" draggable onDragStart={()=>{dragPageRef.current=i+1}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const from=dragPageRef.current;dragPageRef.current=null;if(!from||from===i+1)return;void (async()=>{let cur=from;const step=i+1>from?1:-1;while(cur!==i+1){await pageOp(step>0?"right":"left",cur);cur+=step}})()}} onClick={()=>{setSelectedPage(i+1);setSelectedPageInput(String(i+1))}} className={"shrink-0 rounded-lg border-2 p-1 text-xs "+(selectedPage===i+1?"border-sky-600":"border-transparent")}><img src={src} alt="" className="h-24 w-auto rounded"/><span>{i+1}</span></button>)}</div>
</div>}
{formFields.length>0&&<div className="rounded-2xl border p-4"><b className="text-sm">{ult.form}</b><p className="mb-2 text-xs text-[var(--lx-muted)]">{ult.formHint}</p>
 <div className="grid gap-2 sm:grid-cols-2">{formFields.map(f=><label key={f.name} className="flex items-center gap-2 text-sm"><span className="min-w-24 break-all">{f.name}</span>
 {f.type.includes("CheckBox")?<input type="checkbox" checked={!!formValues[f.name]} onChange={e=>setFormValues(v=>({...v,[f.name]:e.target.checked}))}/>
 :f.options&&f.options.length?<select value={String(formValues[f.name]??"")} onChange={e=>setFormValues(v=>({...v,[f.name]:e.target.value}))} className="flex-1 rounded-lg border px-2 py-1.5"><option value=""></option>{f.options.map(o=><option key={o} value={o}>{o}</option>)}</select>
 :<input value={String(formValues[f.name]??"")} onChange={e=>setFormValues(v=>({...v,[f.name]:e.target.value}))} className="flex-1 rounded-lg border px-2 py-1.5"/>}</label>)}</div>
 <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={flattenForm} onChange={e=>setFlattenForm(e.target.checked)}/>{lang==="zh"?"导出时锁定表单（扁平化）":"Flatten form on export"}</label>
</div>}
</div>}
<section className="rounded-2xl border bg-[var(--lx-soft)] p-3 sm:p-5"
 onPointerDown={e=>{
  if(e.target instanceof Element&&e.target.closest('button, [role="group"]'))return;
  setSelectedOverlayId(null);setEditingTextId(null);
 }}
 onKeyDown={e=>{
  if(e.key!=="Escape"||e.defaultPrevented)return;
  setSelectedOverlayId(null);setEditingTextId(null);
 }}><div className="mb-3"><b>{c.edit}</b><p className="text-xs text-[var(--lx-muted)]">{c.editHint}</p></div><div ref={stageRef} data-testid="pdf-stage" onPointerMove={handlePointerMove} onPointerUp={stopPointer} onPointerCancel={cancelPointer} className="relative mx-auto w-full max-w-[760px] overflow-visible rounded-xl border bg-white shadow-sm touch-none">{pageImage?<img src={pageImage} alt="" className="block h-auto w-full select-none"/>:<div className="aspect-[0.707/1] w-full"/>}{!signingOnly&&tool!=="select"&&tool!=="eraser"&&<div data-testid="pdf-draw-layer" className="absolute inset-0 z-[6] cursor-crosshair touch-none" onPointerDown={beginDraw} onPointerMove={moveDraw} onPointerUp={endDraw} onPointerCancel={endDraw}/>}{!signingOnly&&sourceTextRegions.filter(r=>!visible.some(o=>o.sourceKey===r.key)).map(region=><button type="button" key={region.key} data-testid="pdf-source-text-region" data-source={region.source} aria-label={sourceUi.hint+": "+region.text} title={region.text} onDoubleClick={e=>{e.stopPropagation();void editExistingVisualText(region)}} className="absolute z-[3] cursor-text border border-transparent bg-transparent hover:border-sky-500 hover:bg-sky-300/10 focus:border-sky-600 focus:outline-none" style={{left:region.x+"%",top:region.y+"%",width:region.w+"%",height:region.h+"%",minHeight:"8px"}}/>)}{visible.filter(o=>o.nativeImageTarget&&o.nativeImageOriginal).map(o=><div key={"mask-"+o.id} data-testid="pdf-native-image-source-mask" aria-hidden="true" className="pointer-events-none absolute z-[1] bg-white" style={{left:o.nativeImageOriginal!.x+"%",top:o.nativeImageOriginal!.y+"%",width:o.nativeImageOriginal!.w+"%",height:o.nativeImageOriginal!.h+"%"}}/>)}{!signingOnly&&sourceImageRegions.filter(region=>!visible.some(o=>o.sourceKey===region.key)).map(region=><button key={region.key} type="button" data-testid="pdf-source-image-region" aria-label={imageCopy.select} title={imageCopy.select} onClick={e=>{e.stopPropagation();void selectNativeImage(region)}} className="absolute z-[1] cursor-pointer border border-transparent bg-transparent hover:border-sky-500 hover:bg-sky-300/10 focus:border-sky-600 focus:outline-none" style={{left:region.x+"%",top:region.y+"%",width:region.w+"%",height:region.h+"%"}}/>)}{visible.filter(o=>!o.nativeImageDeleted).map(o=><div key={o.id} data-testid="pdf-overlay" data-kind={o.kind} data-native={o.nativeTarget?"true":"false"} data-native-image={o.nativeImageTarget?"true":"false"} role="group" tabIndex={0}
 onPointerDownCapture={e=>{
  if(editingTextId===o.id||e.pointerType!=="touch")return;
  const grip=overlayTouchGrip(e.currentTarget,e.target,e.clientX,e.clientY);
  if(!grip)return;
  // Capture can retarget the bubbling event to this focusable overlay. Prevent
  // the browser's default focus scroll here, before it moves the PDF under the
  // active finger (the page otherwise uses smooth scrolling).
  e.preventDefault();
  const rect=stageRef.current?.getBoundingClientRect();if(!rect)return;
  touchCornerRef.current={id:o.id,grip,startX:e.clientX,startY:e.clientY,pointerId:e.pointerId,rect,origin:{...o}};
  beginGesture(o.id,grip,e.clientX,e.clientY,e.pointerId);
  try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
 }}
 onTouchStartCapture={e=>{
  if(editingTextId===o.id||e.touches.length!==1)return;
  const t=e.changedTouches[0];if(!t)return;
  const detected=overlayTouchGrip(e.currentTarget,e.target,t.clientX,t.clientY);
  const grip=detected??(touchCornerRef.current?.id===o.id?touchCornerRef.current.grip:null);
  if(!grip)return;
  activeTouchRef.current=t.identifier;
  const prior=gestureRef.current;
  const pointerId=prior?.id===o.id?prior.pointerId:touchCornerRef.current?.id===o.id?touchCornerRef.current.pointerId:-1;
  const rect=stageRef.current?.getBoundingClientRect();if(!rect)return;
  touchCornerRef.current={id:o.id,grip,startX:t.clientX,startY:t.clientY,pointerId,rect,origin:{...o}};
  beginGesture(o.id,grip,t.clientX,t.clientY,pointerId);
 }}
 onTouchMoveCapture={e=>{
  const start=touchCornerRef.current,t=e.touches[0];
  if(!start||start.id!==o.id||!t||activeTouchRef.current!==t.identifier)return;
  if(e.cancelable)e.preventDefault();
  touchCornerUpdate.current(t.clientX,t.clientY);
 }}
 onTouchEndCapture={e=>{
  const start=touchCornerRef.current;
  if(start?.id!==o.id)return;
  const t=e.changedTouches[0];
  if(t)touchCornerUpdate.current(t.clientX,t.clientY);
  // Native window touchend cleans the snapshot after the final position is applied.
 }}
 onPointerDown={e=>{
  if(tool==="eraser"&&!o.nativeImageTarget){e.preventDefault();e.stopPropagation();pushHistory();setOverlays(v=>v.filter(x=>x.id!==o.id));setSelectedOverlayId(null);return}
  if(editingTextId===o.id)return;
  // The capture phase has resolved the corner from touch geometry.
  // Bubbling must not replace that immutable drag origin with "move".
  if(e.pointerType==="touch"&&touchCornerRef.current?.id===o.id)return;
  const grip=overlayDragGrip(e.currentTarget,e.target,e.clientX,e.clientY);
  if(grip)startGesture(e,o.id,grip);
 }}
 onTouchStart={e=>{
  if(editingTextId===o.id||touchCornerRef.current?.id===o.id)return;
  const t=e.changedTouches[0];
  if(t){const grip=overlayTouchGrip(e.currentTarget,e.target,t.clientX,t.clientY);
   if(grip)startTouchGesture(e,o.id,grip);}
 }}
 onFocus={e=>{if(e.target===e.currentTarget)setSelectedOverlayId(o.id)}}
 onDoubleClick={e=>{if(o.kind==="text"||o.kind==="note"){e.stopPropagation();setSelectedOverlayId(o.id);setEditingTextId(o.id)}}}
 onKeyDown={e=>{if(e.target!==e.currentTarget)return;if(e.key==="Delete"||e.key==="Backspace"){e.preventDefault();if(o.nativeImageTarget)deleteNativeImage(o);else setOverlays(v=>v.filter(x=>x.id!==o.id))}else if(e.key==="Enter"&&o.kind==="text"){e.preventDefault();setEditingTextId(o.id)}}}
 className={"absolute z-[4] select-none border-2 "+(selectedOverlayId===o.id&&editingTextId!==o.id?"border-sky-500":"border-transparent")}
 style={{left:o.x+"%",top:o.y+"%",width:o.w+"%",height:o.h+"%",transform:"rotate("+(o.angle||0)+"deg)",transformOrigin:"center center",touchAction:"none",scrollMarginTop:"160px",overflow:"visible",backgroundColor:o.coverOriginal?"#ffffff":undefined}}>
 {o.kind==="image"&&o.data&&!o.nativeImageDeleted&&<img src={o.data} alt="" draggable={false} className="pointer-events-none h-full w-full object-contain"/>}
 {o.kind==="cover"&&<div className="pointer-events-none h-full w-full bg-white"/>}
 {o.kind==="highlight"&&<div className="pointer-events-none h-full w-full rounded-sm" style={{backgroundColor:o.stroke||"#fde047",opacity:o.opacity??.45}}/>}
 {o.kind==="shape"&&<svg className="pointer-events-none h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
  {o.shape==="rect"&&<rect x="2" y="2" width="96" height="96" fill="none" stroke={o.stroke} strokeWidth={o.strokeWidth} vectorEffect="non-scaling-stroke"/>}
  {o.shape==="ellipse"&&<ellipse cx="50" cy="50" rx="48" ry="48" fill="none" stroke={o.stroke} strokeWidth={o.strokeWidth} vectorEffect="non-scaling-stroke"/>}
  {(o.shape==="line"||o.shape==="arrow")&&<><line x1="0" y1="100" x2="100" y2="0" stroke={o.stroke} strokeWidth={o.strokeWidth} vectorEffect="non-scaling-stroke"/>{o.shape==="arrow"&&<polyline points="78,2 100,0 98,22" fill="none" stroke={o.stroke} strokeWidth={o.strokeWidth} vectorEffect="non-scaling-stroke"/>}</>}
  {o.shape==="check"&&<polyline points="5,55 38,90 95,10" fill="none" stroke={o.stroke} strokeWidth={Math.max(2,o.strokeWidth||3)} vectorEffect="non-scaling-stroke" strokeLinecap="round"/>}
  {o.shape==="cross"&&<><line x1="10" y1="10" x2="90" y2="90" stroke={o.stroke} strokeWidth={Math.max(2,o.strokeWidth||3)} vectorEffect="non-scaling-stroke" strokeLinecap="round"/><line x1="90" y1="10" x2="10" y2="90" stroke={o.stroke} strokeWidth={Math.max(2,o.strokeWidth||3)} vectorEffect="non-scaling-stroke" strokeLinecap="round"/></>}
 </svg>}
 {o.kind==="ink"&&o.points&&<svg className="pointer-events-none h-full w-full overflow-visible" viewBox={`0 0 ${Math.max(o.w,.5)} ${Math.max(o.h,.5)}`} preserveAspectRatio="none"><polyline points={o.points.map(pt=>pt.x+","+pt.y).join(" ")} fill="none" stroke={o.stroke} strokeWidth={o.strokeWidth} vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round"/></svg>}
 {o.kind==="note"&&(editingTextId===o.id?
  <textarea autoFocus aria-label={ult.note} value={o.text||""} onChange={e=>patch(o.id,{text:e.target.value})} onPointerDown={e=>e.stopPropagation()} onBlur={()=>{setEditingTextId(null)}} className="h-full w-full resize-none rounded border border-amber-400 bg-amber-50 p-1.5 text-amber-900 outline-none" style={{fontSize:Math.max(8,o.size||13)+"px"}}/>:
  <div className="pointer-events-none h-full w-full whitespace-pre-wrap break-words rounded border border-amber-400 bg-amber-50/95 p-1.5 text-amber-900 shadow-sm" style={{fontSize:Math.max(8,o.size||13)+"px"}}>{o.text}</div>)}
 {o.kind==="text"&&(editingTextId===o.id?
  <textarea autoFocus aria-label={lang==="zh"?"编辑已添加文字":"Edit added text"} value={o.text||""}
   onChange={e=>{const next=e.target.value,lines=next.split("\n"),length=Math.max(1,...lines.map(v=>Array.from(v).length));patch(o.id,{text:next,w:Math.min(85,Math.max(6,length*1.65+2)),h:Math.min(65,Math.max(3.5,lines.length*3.2))})}}
   onPointerDown={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==="Escape"||(e.key==="Enter"&&!e.shiftKey)){e.preventDefault();setEditingTextId(null);setSelectedOverlayId(null)}}}
   onBlur={()=>{setEditingTextId(null);setSelectedOverlayId(null)}} rows={Math.max(1,(o.text||"").split("\n").length)}
   className="h-full w-full resize-none overflow-visible border-0 bg-white/95 p-0 text-slate-900 outline outline-1 outline-sky-400"
   style={{fontSize:Math.max(8,o.size||14)+"px",lineHeight:1.25}}/>:
  <div className="pointer-events-none h-full w-full whitespace-pre-wrap break-words p-0" style={{fontSize:Math.max(8,o.size||14)+"px",lineHeight:o.lineHeight||1.25,color:o.color||"#142033",fontFamily:(FONT_OPTIONS.find(f=>f.id===o.fontFamily)||FONT_OPTIONS[0]).css,fontWeight:o.bold?700:400,fontStyle:o.italic?"italic":"normal",textDecoration:o.underline?"underline":"none",textAlign:o.align||"left"}}>{o.text}</div>)}
 {selectedOverlayId===o.id&&editingTextId!==o.id&&<>
  {(["nw","n","ne","e","se","s","sw","w"] as const).map(grip=><button key={grip} type="button" data-testid={"pdf-grip-"+grip}
    aria-label={(RESIZE_LABEL[lang]||RESIZE_LABEL.en)+" "+grip}
    onPointerDown={e=>startGesture(e,o.id,grip)} onTouchStart={e=>startTouchGesture(e,o.id,grip)} onPointerMove={handlePointerMove}
    className={grip==="se"
     ?"absolute z-30 flex h-11 w-11 items-center justify-center rounded-full bg-transparent touch-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-700 sm:h-4 sm:w-4 sm:border-2 sm:border-sky-600 sm:bg-white sm:shadow-sm"
     :"absolute z-30 hidden h-4 w-4 rounded-full border-2 border-sky-600 bg-white shadow-sm touch-none sm:block"}
    style={{left:grip.includes("w")?"0%":grip.includes("e")?"100%":"50%",top:grip.includes("n")?"0%":grip.includes("s")?"100%":"50%",transform:"translate(-50%,-50%)"}}>
    {grip==="se"&&<span aria-hidden="true" className="pointer-events-none h-5 w-5 rounded-full border-2 border-sky-600 bg-white shadow-sm sm:hidden"/>}
   </button>)}
  {!o.nativeImageTarget&&<button type="button" data-testid="pdf-grip-rotate" aria-label={lang==="zh"?"自由旋转":"Rotate freely"}
    onPointerDown={e=>startGesture(e,o.id,"rotate")} onTouchStart={e=>startTouchGesture(e,o.id,"rotate")} onPointerMove={handlePointerMove}
    className="absolute left-1/2 top-0 z-30 flex h-8 w-8 -translate-x-1/2 -translate-y-12 items-center justify-center rounded-full border-2 border-sky-600 bg-white text-sky-800 shadow touch-none">↻</button>}
  {!!o.angle&&<span className="pointer-events-none absolute left-1/2 top-0 z-30 -translate-x-1/2 -translate-y-20 whitespace-nowrap rounded-full bg-slate-900/85 px-2 py-0.5 text-xs text-white">{ux.angle} {Math.round(o.angle)}°</span>}
  <button type="button" aria-label={c.delete} onPointerDown={e=>e.stopPropagation()} onClick={()=>{pushHistory();if(o.nativeImageTarget)deleteNativeImage(o);else{setOverlays(v=>v.filter(x=>x.id!==o.id));setSelectedOverlayId(null)}}}
    className="absolute -right-2 -top-11 z-30 rounded-full border bg-white px-2 py-1 text-rose-600 shadow">×</button>
 </>}
 </div>)}</div>{rendering&&<p className="text-xs text-[var(--lx-muted)]">…</p>}</section>{!signingOnly&&visible.some(o=>o.nativeImageTarget)&&<div data-testid="pdf-native-image-actions" className="mt-3 space-y-2 rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-slate-800"><p>{imageCopy.hint}</p>{visible.filter(o=>o.nativeImageTarget).map(o=><div key={o.id} className="flex flex-wrap items-center gap-2"><label className="cursor-pointer rounded-lg border bg-white px-3 py-2"><input data-testid="pdf-native-image-replace-file" type="file" accept="image/png,image/jpeg" className="sr-only" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void replaceNativeImage(o,f)}}/>{imageCopy.replace}</label><button type="button" data-testid="pdf-native-image-delete" className="rounded-lg border bg-white px-3 py-2" onClick={()=>deleteNativeImage(o)}>{imageCopy.delete}</button>{o.nativeImageDeleted&&<button type="button" data-testid="pdf-native-image-restore" className="rounded-lg border bg-white px-3 py-2" onClick={()=>{setOverlays(items=>items.map(v=>v.id===o.id?{...v,nativeImageDeleted:false}:v));setSelectedOverlayId(o.id)}}>{imageCopy.undo}</button>}</div>)}</div>}<div className="grid gap-3 md:grid-cols-[1fr_auto_auto_auto]"><input value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")addText()}} placeholder={c.textPlaceholder} className="rounded-xl border px-3 py-2.5"/><span className="flex items-center gap-1.5" aria-label={ux.textColor}>{TEXT_COLORS.map(color=><button key={color} type="button" aria-label={color} onClick={()=>{setTextColor(color);const sel=overlays.find(o=>o.id===selectedOverlayId&&o.kind==="text");if(sel)patch(sel.id,{color})}} className={"h-7 w-7 rounded-full border-2 "+(textColor===color?"border-sky-600":"border-transparent")} style={{backgroundColor:color}}/>)}</span><button onClick={()=>addText()} className="rounded-xl border px-4 py-2">{c.addText}</button>{signingOnly?<button onClick={()=>addText(new Date().toLocaleDateString(lang==="zh"?"zh-CN":lang,{year:"numeric",month:"long",day:"numeric"}))} className="rounded-xl border px-4 py-2">{ux.addDate}</button>:<button onClick={addCover} className="rounded-xl border px-4 py-2">{c.addCover}</button>}</div><div className="sticky top-2 z-20 grid gap-3 rounded-2xl bg-[var(--lx-bg)]/95 py-2 backdrop-blur sm:grid-cols-2 lg:grid-cols-5"><label className="cursor-pointer rounded-2xl border p-4 text-sm"><input type="file" accept="image/*" className="hidden" onChange={e=>{const f=e.target.files?.[0];if(f)void addImage(f)}}/><b>{c.addImage}</b><p className="text-xs text-[var(--lx-muted)]">{ux.imageHint}</p></label><label className="cursor-pointer rounded-2xl border p-4 text-sm"><input type="file" accept="image/*" className="hidden" onChange={e=>{const f=e.target.files?.[0];if(f)void addImage(f,true)}}/><b>{sw.seal}</b><p className="text-xs text-[var(--lx-muted)]">{c.stampHint}</p></label><label className="cursor-pointer rounded-2xl border p-4 text-sm"><input type="file" accept="image/*" className="hidden" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void addImage(f,true,"signature")}}/><b>{sw.ink}</b><p className="text-xs text-[var(--lx-muted)]">{sw.hint}</p></label><button type="button" onClick={()=>setShowDrawPad(x=>!x)} className="rounded-2xl border p-4 text-left text-sm">{DRAW_SIGN[lang]||DRAW_SIGN.en}</button><button onClick={()=>{if(!visible.length)return;if(!window.confirm(ux.clearConfirm))return;pushHistory();setOverlays(v=>v.filter(o=>o.page!==selectedPage));setSelectedOverlayId(null)}} className="rounded-2xl border p-4 text-left text-sm">{c.clear}</button></div>{showDrawPad&&<SignatureDrawPad onClose={()=>setShowDrawPad(false)} onApply={(data,ratio)=>{const id=Date.now(),w=28,pageAspect=stageRef.current?stageRef.current.clientWidth/Math.max(1,stageRef.current.clientHeight):.707,h=Math.max(2,Math.min(24,w*pageAspect/ratio));placeImage({id,kind:"image",page:selectedPage,x:58,y:65,w,h,ratio,data});setShowDrawPad(false)}}/>}{inkPreview&&<div className="space-y-3 rounded-2xl border p-4" data-testid="signature-ink-preview"><b>{sw.preview}</b><HandwrittenSignatureCleanup key={inkPreview.id+":"+inkSensitivity} source={inkPreview.data} onChange={next=>{setInkPreview(v=>v?{...v,data:next}:v);setOverlays(items=>items.map(item=>item.id===inkPreview.id?{...item,data:next}:item))}}/><div className="flex items-center justify-center rounded-xl border p-4" style={{backgroundColor:"#fff",backgroundImage:"linear-gradient(45deg,#eee 25%,transparent 25%),linear-gradient(-45deg,#eee 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#eee 75%),linear-gradient(-45deg,transparent 75%,#eee 75%)",backgroundSize:"16px 16px",backgroundPosition:"0 0,0 8px,8px -8px,-8px 0"}}><img src={inkPreview.data} alt={sw.preview} className="max-h-32 max-w-full object-contain"/></div><div className="flex flex-wrap items-center gap-3"><label className="text-sm">{sw.extract} <input aria-label={sw.extract} type="range" min="0" max="100" value={inkSensitivity} onChange={e=>setInkSensitivity(Number(e.target.value))}/></label><button type="button" className="rounded-xl border px-4 py-2" onClick={()=>void repeatInkExtraction()}>{sw.again}</button><button type="button" className="rounded-xl border px-4 py-2" onClick={()=>{void fetch(inkPreview.data).then(r=>r.blob()).then(b=>downloadBlob(b,"lingxifield-handwritten-signature.png")).catch(()=>setInkError(sw.failure))}}>{sw.download}</button></div></div>}{inkError&&<p role="alert" className="text-sm text-[var(--lx-danger)]">{inkError}</p>}{stamp&&<div className="rounded-2xl border p-4"><div className="flex flex-wrap gap-3"><b>{c.seam}</b><select value={seamSide} onChange={e=>setSeamSide(e.target.value as any)} className="rounded-xl border px-3 py-2"><option value="right">{plainText(lang,"right")}</option><option value="left">{plainText(lang,"left")}</option><option value="top">{plainText(lang,"top")}</option><option value="bottom">{plainText(lang,"bottom")}</option></select><button disabled={!plan.valid} onClick={()=>void seam().catch(()=>setError(plainText(lang,"imageError")))} className="rounded-xl border px-4 py-2">{c.apply}</button></div>{seamNote&&<p className="mt-2 text-sm">{seamNote}</p>}</div>}{!signingOnly&&<div className="grid gap-3 rounded-2xl border p-4 text-sm md:grid-cols-2">
 <div className="space-y-2"><label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={pnOn} onChange={e=>setPnOn(e.target.checked)}/>{ult.pnOn}</label>
 {pnOn&&<div className="flex flex-wrap gap-2"><select aria-label={ult.pnPos} value={pnPos} onChange={e=>setPnPos(e.target.value as any)} className="rounded-lg border px-2 py-1.5"><option value="bottom">{ult.bottom}</option><option value="bottomR">{ult.bottomR}</option><option value="top">{ult.top}</option></select>
 <select aria-label="format" value={pnFormat} onChange={e=>setPnFormat(e.target.value)} className="rounded-lg border px-2 py-1.5"><option value="{n} / {total}">1 / 10</option><option value="{n}">1</option><option value="第 {n} 页">第 1 页</option><option value="Page {n} of {total}">Page 1 of 10</option></select></div>}</div>
 <div className="space-y-2"><label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={wmOn} onChange={e=>setWmOn(e.target.checked)}/>{ult.wmOn}</label>
 {wmOn&&<div className="flex flex-wrap items-center gap-2"><input aria-label={ult.wmText} value={wmText} onChange={e=>setWmText(e.target.value)} className="flex-1 rounded-lg border px-2 py-1.5"/>
 <label className="flex items-center gap-1">{ult.wmOpacity}<input type="range" min=".05" max=".4" step=".01" value={wmOpacity} onChange={e=>setWmOpacity(Number(e.target.value))}/></label></div>}</div>
 <label className="block md:col-span-2">{ult.exportName}<input value={exportName} onChange={e=>setExportName(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2.5"/></label>
 <p className="text-xs text-[var(--lx-muted)] md:col-span-2">{ult.quota} <a href="/tools/pass" className="underline">{ult.pass}</a></p>
</div>}
<label className="block text-sm">{c.range}<input data-testid="pdf-export-range-input" aria-label={c.range} value={pageRange} onChange={e=>setPageRange(e.target.value)} placeholder="1-10,12" className="mt-1 w-full rounded-xl border px-3 py-2.5"/><span data-testid="pdf-export-plan-summary" className="block text-xs text-[var(--lx-muted)]">{plan.valid?plainText(lang,"exportCount",{count:plan.quantity}):c.invalid} · {c.rangeHint}</span></label>{!localExportAllowed&&<p className="text-sm text-[var(--lx-muted)]">{deliveryText(lang,"tier")}</p>}<div className="flex flex-wrap gap-3"><button onClick={()=>void previewNow()} disabled={busy||!plan.valid} className="rounded-xl border px-5 py-2.5">{busy?c.working:c.preview}</button>{localExportAllowed?<button type="button" data-testid={freeAcceptance?"acceptance-save-pdf":"save-authorized-pdf"} disabled={busy||!plan.valid} onClick={()=>void saveLocalPdf()} className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-[var(--lx-bg)] disabled:opacity-40">{lang==="zh"?"保存 PDF":"Save PDF"}</button>
  :<PaidExportButton toolId={toolId} quantity={1} disabled={busy||!plan.valid} draftId={draftId} metadata={{kind:"pdf-export",pages:plan.valid?plan.quantity:0}} beforePayment={persistDraft} onUnlocked={exportNow} onCompleted={completeExport} label={c.confirm}/>}</div>{previewFor.current?.file===file&&previewFor.current.overlays===overlays&&previewFor.current.pageRange===pageRange&&<>{previewNote&&<p className="text-sm text-[var(--lx-muted)]">{previewNote}</p>}{previewImages.map((src,i)=><img data-testid="pdf-output-preview-page" key={i} src={src} alt="" className="mx-auto w-full max-w-[760px] rounded-lg border bg-white"/>)}</>}</>}{file&&draftSaved&&<p role="status" data-testid="draft-saved" className="text-xs text-[var(--lx-muted)]">{plainText(lang,"draftSaved")}</p>}{error&&<div role="alert" className="rounded-xl border p-4 text-sm text-[var(--lx-danger)]"><p>{plainMessage(lang,error)}</p>{accessError?.code==="LOGIN_REQUIRED"&&<p className="mt-2 flex flex-wrap items-center gap-3"><a className="rounded-lg bg-[var(--lx-ink)] px-4 py-2 font-medium text-[var(--lx-bg)]" href={"/account?next="+encodeURIComponent(location.pathname+"?resumeDraft="+accessError.resumeDraftId)}>{ux.login}</a><span className="text-xs text-[var(--lx-muted)]">{ux.loginHint}</span></p>}</div>}</div>
}
