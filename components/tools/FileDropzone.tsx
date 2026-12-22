"use client";
import {plainText,plainMessage} from "@/lib/tools/plain-copy";
import Link from "next/link";
import {usePathname} from "next/navigation";
import LxText from "@/components/LxText";
import {claimToolStart,checkToolBatchAllowance,TOOL_PASS_ENFORCED,ToolAccessError,toolAccessMessage} from "@/lib/tools/commerce/tool-start-client";
import {toolSlugFromPathname} from "@/lib/tools/commerce/tool-route-slug";


import {useCallback,useEffect,useRef,useState,type ReactNode} from "react";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {uploadText} from "@/lib/upload-ui-i18n";
import {
  DOCUMENT_INPUT_ACCEPT, confirmDocumentUpload, documentConversionReceipt,
  documentIntakeError, documentIntakeText, isOfficeDocument, normalizeDocumentFile,
} from "@/lib/tools/document/intake-client";


function normalizeExt(name:string){const i=name.lastIndexOf(".");return i>=0?name.slice(i).toLowerCase():""}
function fileMatchesAccept(file:File,accept:string){
  const rules=accept.split(",").map(x=>x.trim().toLowerCase()).filter(Boolean);
  if(!rules.length||rules.includes("*/*"))return true;
  const mime=(file.type||"").toLowerCase(),ext=normalizeExt(file.name);
  return rules.some(rule=>rule.startsWith(".")?ext===rule:rule.endsWith("/*")?mime.startsWith(rule.slice(0,-1)):mime===rule);
}
function fileIdentity(file:File){return`${file.name}\u0000${file.size}\u0000${file.lastModified}`}
type Props={accept?:string;multiple?:boolean;maxFiles?:number;maxSizeMB?:number;files:File[];onChange:(files:File[])=>void;disabled?:boolean;kind?:"file"|"image"|"media"|"pdf"|"subtitle";append?:boolean;normalizeDocuments?:boolean;authorize?:boolean;picker?:{className:string;action:ReactNode}};
type Preview={key:string;name:string;url:string};

export default function FileDropzone({
  accept="*/*",multiple=false,maxFiles=1,maxSizeMB=40,files,onChange,disabled:disabledProp,kind="file",append=false,normalizeDocuments=true,authorize=true,picker,
}:Props){
  const[hydrated,setHydrated]=useState(false);useEffect(()=>setHydrated(true),[]);
  const disabled=Boolean(disabledProp||!hydrated);
  const{lang}=useLingxiLang();
  const pathname=usePathname();
  const inputRef=useRef<HTMLInputElement>(null);
  const[drag,setDrag]=useState(false);
  const[error,setError]=useState<string|null>(null);
  const[passRequired,setPassRequired]=useState(false);
  const[loginFiles,setLoginFiles]=useState<File[]>([]);
  const[previews,setPreviews]=useState<Preview[]>([]);
  const[normalizing,setNormalizing]=useState(false);
  const[authorizing,setAuthorizing]=useState(false);
  const pendingRef=useRef(false);
  const pdfDocumentMode=normalizeDocuments&&(accept.toLowerCase().includes(".pdf")||accept.toLowerCase().includes("application/pdf"));
  const effectiveAccept=pdfDocumentMode?Array.from(new Set([...accept.split(","),...DOCUMENT_INPUT_ACCEPT.split(",")])).join(","):accept;

  useEffect(()=>{
    if(!["image","media"].includes(kind)){setPreviews([]);return}
    const next=files.slice(0,8).filter(f=>kind==="image"?(f.type||"").startsWith("image/"):(f.type||"").startsWith("video/")||(f.type||"").startsWith("audio/")).map(file=>({
      key:fileIdentity(file),name:file.name,url:URL.createObjectURL(file),
    }));
    setPreviews(next);
    return()=>{for(const item of next)URL.revokeObjectURL(item.url)}
  },[files,kind]);

  const apply=useCallback(async(list:FileList|File[])=>{
    if(pendingRef.current)return;
    const incoming=Array.from(list);if(!incoming.length)return;
    setPassRequired(false);
    setLoginFiles([]);
    const maxBytes=maxSizeMB*1024*1024;
    const tooBig=incoming.find(file=>file.size>maxBytes);
    if(tooBig){setError(uploadText(lang,"tooLarge",{name:tooBig.name,size:maxSizeMB}));return}
    const unsupported=incoming.find(file=>!fileMatchesAccept(file,effectiveAccept));
    if(unsupported){setError(`${unsupported.name} · ${uploadText(lang,"unsupported")}`);return}
    // Validate the *raw* upload count before charging and before external conversion.
    const initial=multiple&&append?[...files,...incoming]:incoming;
    const distinct=Array.from(new Map(initial.map(file=>[fileIdentity(file),file])).values());
    if(!multiple&&distinct.length>1){setError(plainText(lang,"oneFile"));return}
    if(multiple&&distinct.length>maxFiles){setError(plainText(lang,"fileLimit",{count:maxFiles}));return}
    if(pdfDocumentMode&&!confirmDocumentUpload(incoming,lang))return;

    pendingRef.current=true;
    try{
      const officeFiles=pdfDocumentMode?incoming.filter(isOfficeDocument):[];
      const uniqueOfficeFiles=[...new Map(officeFiles.map(file=>[fileIdentity(file),file])).values()];
      let toolSlug:string|null=null;
      if(TOOL_PASS_ENFORCED&&authorize){
        toolSlug=toolSlugFromPathname(location.pathname);
        if(!toolSlug)throw new ToolAccessError("INVALID_TOOL_USE");
        if(toolSlug&&toolSlug!=="pay"&&toolSlug!=="pass"){
          setAuthorizing(true);
          const previous=new Map<string,number>();
          for(const f of files){const k=fileIdentity(f);previous.set(k,(previous.get(k)||0)+1)}
          // Re-selecting the same file to replace it is a NEW use; append duplicates
          // already represented in the current batch are not counted again.
          let newUnits=multiple&&append?0:incoming.length;
          if(multiple&&append){
            for(const f of distinct){const k=fileIdentity(f),n=previous.get(k)||0;
              if(n>0)previous.set(k,n-1);else newUnits++}
          }
          const officeUnits=multiple&&append?uniqueOfficeFiles.length:officeFiles.length;
          const localUnits=newUnits-officeUnits;
          if(officeUnits>0&&newUnits>1)await checkToolBatchAllowance(toolSlug,newUnits);
          if(localUnits>0)await claimToolStart(toolSlug,localUnits);
          setAuthorizing(false);
        }
      }
      let prepared=incoming;
      if(officeFiles.length){
        setNormalizing(true);
        const converted=new Map<string,File>();
        // Each server-side conversion redeems its own use. Process them in order
        // because the conversion gateway handles one document at a time.
        for(const file of uniqueOfficeFiles){
          const use=toolSlug?await claimToolStart(toolSlug,1):undefined;
          converted.set(fileIdentity(file),await normalizeDocumentFile(file,
            toolSlug?documentConversionReceipt(toolSlug,use?.requestId):undefined));
        }
        prepared=incoming.map(file=>converted.get(fileIdentity(file))??file);
        setNormalizing(false);
      }
      const merged=multiple&&append?[...files,...prepared]:prepared;
      const unique=Array.from(new Map(merged.map(file=>[fileIdentity(file),file])).values());
      if(!multiple&&unique.length>1){setError(plainText(lang,"oneFile"));return}
      if(multiple&&unique.length>maxFiles){setError(plainText(lang,"fileLimit",{count:maxFiles}));return}
      setError(null);
      onChange(multiple?unique:unique.slice(0,1));
    }catch(e){
      setPassRequired(e instanceof ToolAccessError&&["DAILY_TOOL_FREE_USED","TOOL_PASS_REQUIRED"].includes(e.code));
      if(e instanceof ToolAccessError&&e.code==='LOGIN_REQUIRED')setLoginFiles(incoming);
      setError(e instanceof ToolAccessError
        ?toolAccessMessage(lang,e.code)
        :documentIntakeError(lang,e));
    }finally{
      pendingRef.current=false;
      setNormalizing(false);
      setAuthorizing(false);
    }
  },[append,authorize,effectiveAccept,files,lang,maxFiles,maxSizeMB,multiple,onChange,pdfDocumentMode]);

  const promptKey=kind==="image"?"dropImagesOrChoose":kind==="media"?"dropMediaOrChoose":kind==="pdf"?"dropPdfOrChoose":kind==="subtitle"?"dropSubtitleOrChoose":"dropOrChoose";

  return <div>
    <div data-workspace-dropzone data-custom-picker={picker ? "" : undefined} role="button" tabIndex={disabled?-1:0} aria-disabled={(disabled||normalizing||authorizing)||undefined} aria-busy={(normalizing||authorizing)||undefined}
      onKeyDown={e=>{if(!disabled&&!normalizing&&!authorizing&&(e.key==="Enter"||e.key===" ")){e.preventDefault();inputRef.current?.click()}}}
      onClick={()=>!disabled&&!normalizing&&!authorizing&&inputRef.current?.click()}
      onDragEnter={e=>{e.preventDefault();if(!disabled)setDrag(true)}}
      onDragOver={e=>{e.preventDefault();if(!disabled)setDrag(true)}}
      onDragLeave={e=>{if(e.currentTarget.contains(e.relatedTarget as Node|null))return;setDrag(false)}}
      onDrop={e=>{e.preventDefault();setDrag(false);if(!disabled&&!normalizing&&!authorizing)void apply(e.dataTransfer.files)}}
      className={`${picker?.className??""} cursor-pointer rounded-2xl border border-dashed px-6 py-9 text-center transition ${drag?"border-[var(--lx-line-strong)] bg-[var(--lx-soft)] ring-4 ring-[var(--lx-soft)]":"border-[var(--lx-line)] bg-[var(--lx-soft)] hover:border-[var(--lx-line-strong)]"} ${disabled?"pointer-events-none opacity-50":""}`}>
      {picker ? <span data-picker-icon aria-hidden="true">⇧</span> : <span data-workspace-marker className="hidden" aria-hidden="true">↑</span>}
      <p className="text-base font-medium text-[var(--lx-ink)]">{uploadText(lang,drag?"dragActive":promptKey)}</p>
      {picker ? <span data-picker-action>{picker.action}</span> :
        <span data-workspace-picker className="hidden" aria-hidden="true">
          <LxText zh="选择文件" en="Choose files" ja="ファイルを選択" ko="파일 선택"
            fr="Choisir des fichiers" de="Dateien auswählen" es="Elegir archivos"
            pt="Selecionar arquivos" ar="اختر الملفات" />
        </span>}
      <p className="mt-2 text-xs leading-5 text-[var(--lx-faint)]">
        {normalizing||authorizing?documentIntakeText(lang,"busy"):uploadText(lang,"maxFile",{size:maxSizeMB})}{multiple?` · ${uploadText(lang,"maxFiles",{count:maxFiles})}`:""}
      </p>
      <input ref={inputRef} type="file" className="hidden" accept={effectiveAccept} multiple={multiple} disabled={disabled||normalizing||authorizing}
        onChange={e=>{if(e.target.files)void apply(e.target.files);e.target.value=""}}/>
    </div>

    {error&&<p role="alert" className="mt-3 text-sm text-[var(--lx-danger)]">{error}</p>}
    {loginFiles.length>0&&<div className="mt-3 flex flex-wrap gap-2 text-sm">
      <Link className="rounded-xl border px-4 py-2" href={`/account?next=${encodeURIComponent(pathname||'/tools')}`} target="_blank" rel="noopener noreferrer">
        <LxText zh="打开登录页" en="Open sign-in" ja="ログイン画面を開く" ko="로그인 페이지 열기" fr="Ouvrir la connexion" de="Anmeldung öffnen" es="Abrir inicio de sesión" pt="Abrir página de login" ar="افتح صفحة تسجيل الدخول" />
      </Link>
      <button type="button" className="rounded-xl border px-4 py-2" disabled={disabled||normalizing||authorizing} onClick={()=>void apply(loginFiles)}>
        <LxText zh="继续使用已选文件" en="Continue with selected files" ja="選択したファイルで続ける" ko="선택한 파일로 계속" fr="Continuer avec les fichiers sélectionnés" de="Mit ausgewählten Dateien fortfahren" es="Continuar con los archivos seleccionados" pt="Continuar com os arquivos selecionados" ar="تابع باستخدام الملفات المحددة" />
      </button>
    </div>}
    {passRequired&&<Link href="/tools/pass" className="mt-3 inline-flex rounded-xl border border-[var(--lx-line)] px-4 py-2 text-sm font-semibold text-[var(--lx-ink)] underline underline-offset-4">{({
      zh:"查看7天、月、季、年全场工具包",en:"View 7-day, monthly, quarterly and annual tools passes",
      ja:"全ツール共通パスを見る",ko:"전체 도구 이용권 보기",fr:"Voir les forfaits outils",
      de:"Werkzeug-Pässe ansehen",es:"Ver los pases de herramientas",
      pt:"Ver os passes de ferramentas",ar:"عرض باقات جميع الأدوات"
    } as Record<typeof lang,string>)[lang]}</Link>}

    {previews.length>0&&<div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {previews.map(item=><figure key={item.key} className="overflow-hidden rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)]">
        {kind==="media"&&item.url.match(/^(blob:)/)&&files.find(f=>fileIdentity(f)===item.key)?.type.startsWith("video/")
          ?<video src={item.url} muted playsInline preload="metadata" className="aspect-video w-full object-cover"/>
          :kind==="media"&&files.find(f=>fileIdentity(f)===item.key)?.type.startsWith("audio/")
          ?<div className="flex aspect-video items-center justify-center px-2"><audio src={item.url} controls className="w-full"/></div>
          :<img src={item.url} alt={item.name} className="aspect-square w-full object-cover"/>}
        <figcaption className="truncate px-2 py-1.5 text-[10px] text-[var(--lx-muted)]">{item.name}</figcaption>
      </figure>)}
    </div>}

    {files.length>0&&<ul className="mt-4 space-y-2">
      {files.map(file=><li key={`${file.name}-${file.size}-${file.lastModified}`} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-4 py-2 text-sm text-[var(--lx-muted)]">
        <span className="truncate">{file.name} · {(file.size/1024/1024).toFixed(2)} MB</span>
        <button type="button" disabled={disabled||authorizing||normalizing} className="shrink-0 text-xs text-[var(--lx-ink)] hover:underline"
          onClick={e=>{e.stopPropagation();onChange(files.filter(item=>item!==file))}}>{uploadText(lang,"remove")}</button>
      </li>)}
    </ul>}
  </div>
}
