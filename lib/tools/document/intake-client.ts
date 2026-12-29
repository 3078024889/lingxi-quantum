import type{LingxiLang}from"@/lib/lingxi-i18n";
import {documentUploadDisclosure} from './upload-disclosure';
import { ToolAccessError } from '../commerce/tool-start-client';

export const DOCUMENT_INPUT_ACCEPT=[
 "application/pdf",".pdf",
 ".doc",".docx",".docm",".dot",".dotm",".dotx",".odt",".fodt",".ott",".rtf",".txt",
 ".xls",".xlsx",".xlsm",".xlt",".xltx",".ods",".csv",".tsv",
 ".ppt",".pptx",".pptm",".pot",".potx",".odp"
].join(",");

const OFFICE_EXT=new Set(["doc","docx","docm","dot","dotm","dotx","odt","fodt","ott","rtf","txt","xls","xlsx","xlsm","xlt","xltx","ods","csv","tsv","ppt","pptx","pptm","pot","potx","odp"]);
function extOf(name:string){return(name.split(".").pop()||"").toLowerCase()}
export function isDocumentInputFile(file:File){const e=extOf(file.name);return e==="pdf"||file.type==="application/pdf"||OFFICE_EXT.has(e)}
export function isOfficeDocument(file:File){return OFFICE_EXT.has(extOf(file.name))}
export function confirmDocumentUpload(files:File[],lang:LingxiLang){return !files.some(isOfficeDocument)||(typeof window!=='undefined'&&window.confirm(documentUploadDisclosure(lang).confirm))}

type Ticket={mode:"direct"|"same-origin";version?:"v1";url?:string;exp?:number;nonce?:string;token?:string;maxBytes:number};
export type ConversionReceipt={toolSlug:string;accessRequestId:string;operationId:string};
export function documentConversionReceipt(toolSlug:string,requestId:string|undefined):ConversionReceipt|undefined{
 return requestId?{toolSlug,accessRequestId:requestId,operationId:requestId}:undefined;
}

async function rejectConversion(response:Response):Promise<never>{
 let code="";
 try{code=String((await response.json())?.error||"")}catch{}
 if(response.status===401||code==="LOGIN_REQUIRED")throw new ToolAccessError("LOGIN_REQUIRED");
 if(response.status===413)throw new Error("DOCUMENT_SIZE_UNSUPPORTED");
 if(response.status===408||response.status===504)throw new Error("DOCUMENT_CONVERSION_TIMEOUT");
 if(response.status===409&&code==="TOOL_STAGE_ALREADY_STARTED")throw new Error("DOCUMENT_CONVERSION_ALREADY_STARTED");
 if(code.startsWith("DOCUMENT_"))throw new Error(code);
 if(response.status===415)throw new Error("DOCUMENT_TYPE_UNSUPPORTED");
 throw new Error("DOCUMENT_CONVERSION_UNAVAILABLE");
}
async function ticketFor(file:File,receipt:ConversionReceipt|undefined,signal:AbortSignal):Promise<Ticket>{
 const r=await fetch("/api/tools/document/ticket",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({name:file.name,size:file.size,type:file.type||"application/octet-stream",...receipt}),cache:"no-store",signal});
 if(!r.ok)await rejectConversion(r);
 return await r.json() as Ticket;
}
async function viaDirectGateway(file:File,t:Ticket,signal:AbortSignal){
 if(t.version!=="v1"||!t.url||!t.exp||!t.nonce||!t.token)throw new Error("DOCUMENT_CONVERSION_UNAVAILABLE");
 const r=await fetch(t.url,{
   method:"POST",credentials:"omit",referrerPolicy:"no-referrer",signal,
   headers:{
    "content-type":file.type||"application/octet-stream",
    "x-lingxifield-ticket-version":"v1",
    "x-lingxifield-filename":encodeURIComponent(file.name),
    "x-lingxifield-size":String(file.size),
    "x-lingxifield-exp":String(t.exp),
    "x-lingxifield-nonce":t.nonce,
    "x-lingxifield-token":t.token
   },
   body:file
 });
 if(!r.ok)throw new Error(r.status===413?"DOCUMENT_SIZE_UNSUPPORTED":r.status===415?"DOCUMENT_TYPE_UNSUPPORTED":r.status===408||r.status===504?"DOCUMENT_CONVERSION_TIMEOUT":"DOCUMENT_CONVERSION_FAILED");
 return await r.blob();
}
async function viaSameOrigin(file:File,receipt:ConversionReceipt|undefined,signal:AbortSignal){
 const fd=new FormData();fd.set("file",file,file.name);
 if(receipt)for(const [key,value] of Object.entries(receipt))fd.set(key,value);
 const r=await fetch("/api/tools/document/normalize",{method:"POST",body:fd,signal});
 if(!r.ok)await rejectConversion(r);
 return await r.blob();
}
export async function normalizeDocumentFile(file:File,receipt?:ConversionReceipt){
 if(!isOfficeDocument(file))return file;
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),90_000);
 let blob:Blob;
 try{
  const ticket=await ticketFor(file,receipt,controller.signal);
  if(file.size>ticket.maxBytes)throw new Error("DOCUMENT_DIRECT_GATEWAY_REQUIRED");
  blob=ticket.mode==="direct"?await viaDirectGateway(file,ticket,controller.signal):await viaSameOrigin(file,receipt,controller.signal);
 }catch(error){
  if(error instanceof DOMException&&error.name==="AbortError")throw new Error("DOCUMENT_CONVERSION_TIMEOUT");
  if(error instanceof TypeError)throw new Error("DOCUMENT_CONVERSION_UNAVAILABLE");
  throw error;
 }finally{
  clearTimeout(timer);
 }
 const head=new Uint8Array(await blob.slice(0,5).arrayBuffer());
 if(head.length<5||head[0]!==0x25||head[1]!==0x50||head[2]!==0x44||head[3]!==0x46||head[4]!==0x2d)throw new Error("DOCUMENT_CONVERSION_INVALID");
 const base=file.name.replace(/\.[^.]+$/,"")||"document";
 return new File([blob],`${base}.pdf`,{type:"application/pdf",lastModified:Date.now()});
}

const copy:Record<LingxiLang,{hint:string;busy:string;unavailable:string;unsupported:string;size:string}>={
 zh:{hint:"支持 PDF、Word、PPT、Excel 等文档；非 PDF 会先转换后继续处理。",busy:"正在准备文档…",unavailable:"文档转换暂时不可用，请稍后重试或先上传 PDF。",unsupported:"暂不支持这个文档格式。",size:"文件过大，请选择较小文件，或减少文档中的图片。"},
 en:{hint:"PDF, Word, PowerPoint and Excel are supported. Non-PDF files are converted before processing.",busy:"Preparing document…",unavailable:"Document conversion is temporarily unavailable. Try again later or upload a PDF.",unsupported:"This document format is not supported.",size:"The file is too large. Choose a smaller file or reduce images in the document."},
 ja:{hint:"PDF、Word、PowerPoint、Excel に対応。PDF 以外は変換してから処理します。",busy:"文書を準備中…",unavailable:"文書変換は一時的に利用できません。後でもう一度試すか、PDF をアップロードしてください。",unsupported:"この文書形式には対応していません。",size:"ファイルが大きすぎます。小さいファイルを選ぶか、文書内の画像を減らしてください。"},
 ko:{hint:"PDF, Word, PowerPoint, Excel을 지원합니다. PDF가 아닌 파일은 변환 후 처리합니다.",busy:"문서를 준비하는 중…",unavailable:"문서 변환을 일시적으로 사용할 수 없습니다. 나중에 다시 시도하거나 PDF를 업로드하세요.",unsupported:"지원하지 않는 문서 형식입니다.",size:"파일이 너무 큽니다. 더 작은 파일을 선택하거나 문서의 이미지를 줄이세요."},
 fr:{hint:"PDF, Word, PowerPoint et Excel sont pris en charge. Les autres documents sont convertis en PDF avant traitement.",busy:"Préparation du document…",unavailable:"La conversion de document est temporairement indisponible. Réessayez plus tard ou importez un PDF.",unsupported:"Ce format de document n’est pas pris en charge.",size:"Le fichier est trop volumineux. Choisissez un fichier plus petit ou réduisez les images du document."},
 de:{hint:"PDF, Word, PowerPoint und Excel werden unterstützt. Andere Dokumente werden vor der Verarbeitung in PDF umgewandelt.",busy:"Dokument wird vorbereitet…",unavailable:"Die Dokumentkonvertierung ist vorübergehend nicht verfügbar. Versuche es später erneut oder lade eine PDF hoch.",unsupported:"Dieses Dokumentformat wird nicht unterstützt.",size:"Die Datei ist zu groß. Wähle eine kleinere Datei oder reduziere die Bilder im Dokument."},
 es:{hint:"Se admiten PDF, Word, PowerPoint y Excel. Los archivos que no sean PDF se convierten antes de procesarse.",busy:"Preparando documento…",unavailable:"La conversión de documentos no está disponible temporalmente. Inténtalo más tarde o sube un PDF.",unsupported:"Este formato de documento no es compatible.",size:"El archivo es demasiado grande. Elige uno más pequeño o reduce las imágenes del documento."},
 pt:{hint:"PDF, Word, PowerPoint e Excel são compatíveis. Arquivos que não sejam PDF são convertidos antes do processamento.",busy:"Preparando documento…",unavailable:"A conversão de documentos está temporariamente indisponível. Tente novamente mais tarde ou envie um PDF.",unsupported:"Este formato de documento não é compatível.",size:"O arquivo é muito grande. Escolha um menor ou reduza as imagens do documento."},
 ar:{hint:"يدعم PDF وWord وPowerPoint وExcel. يتم تحويل الملفات غير PDF قبل المعالجة.",busy:"جارٍ تجهيز المستند…",unavailable:"تحويل المستندات غير متاح مؤقتًا. حاول لاحقًا أو ارفع ملف PDF.",unsupported:"تنسيق المستند هذا غير مدعوم.",size:"الملف كبير جداً. اختر ملفاً أصغر أو قلّل الصور في المستند."}
};
export function documentIntakeText(lang:LingxiLang,key:keyof(typeof copy.zh)){return key==='hint'?documentUploadDisclosure(lang).notice:(copy[lang]||copy.en)[key]}
const unreadableDocument:Record<LingxiLang,string>={
 zh:"无法读取这份文档。请在 Word 或相应应用中打开，检查是否损坏或设有打开密码。",
 en:"This document could not be read. Open it in its original app to check for damage or an opening password.",
 ja:"文書を読み込めませんでした。元のアプリで開き、破損や開くためのパスワードがないか確認してください。",
 ko:"문서를 읽을 수 없습니다. 원래 앱에서 열어 손상 여부나 열기 암호를 확인하세요.",
 fr:"Ce document est illisible. Ouvrez-le dans son application d’origine pour vérifier son état ou son mot de passe.",
 de:"Das Dokument konnte nicht gelesen werden. Öffnen Sie es im ursprünglichen Programm und prüfen Sie Datei und Kennwort.",
 es:"No se pudo leer el documento. Ábrelo en su aplicación original y comprueba si está dañado o requiere contraseña.",
 pt:"Não foi possível ler o documento. Abra-o no aplicativo original e verifique se está danificado ou protegido por senha.",
 ar:"تعذرت قراءة المستند. افتحه في تطبيقه الأصلي للتحقق من سلامته أو من طلب كلمة مرور للفتح.",
};
const startedConversion:Record<LingxiLang,string>={
 zh:"系统已收到这次转换请求，但结果未能返回。你可以在本机另存为 PDF 后继续处理。",
 en:"The conversion request was received, but its result could not be delivered. Save the original as a PDF on your device to continue.",
 ja:"変換リクエストは受け付けられましたが、結果を受信できませんでした。元の文書を端末で PDF として保存してから続けてください。",
 ko:"변환 요청이 접수되었지만 결과를 받지 못했습니다. 기기에서 원본을 PDF로 저장한 뒤 계속하세요.",
 fr:"La demande de conversion a été reçue, mais le résultat n’a pas pu être transmis. Enregistrez le document original en PDF sur votre appareil pour continuer.",
 de:"Die Konvertierungsanfrage wurde empfangen, aber das Ergebnis konnte nicht übermittelt werden. Speichere das Original auf deinem Gerät als PDF, um fortzufahren.",
 es:"Se recibió la solicitud de conversión, pero no se pudo entregar el resultado. Guarda el documento original como PDF en tu dispositivo para continuar.",
 pt:"O pedido de conversão foi recebido, mas o resultado não pôde ser entregue. Salve o documento original como PDF no seu dispositivo para continuar.",
 ar:"تم استلام طلب التحويل، لكن تعذر تسليم النتيجة. احفظ المستند الأصلي بصيغة PDF على جهازك للمتابعة.",
};
export function documentIntakeError(lang:LingxiLang,error:unknown){
 const code=error instanceof Error?error.message:String(error);
 if(code.includes("SIZE_UNSUPPORTED")||code==="DOCUMENT_DIRECT_GATEWAY_REQUIRED")return documentIntakeText(lang,"size");
 if(code==="DOCUMENT_INPUT_INVALID")return unreadableDocument[lang]||unreadableDocument.en;
 if(code==="DOCUMENT_CONVERSION_ALREADY_STARTED")return startedConversion[lang]||startedConversion.en;
 if(code.includes("UNSUPPORTED"))return documentIntakeText(lang,"unsupported");
 return documentIntakeText(lang,"unavailable");
}
