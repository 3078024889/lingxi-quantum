"use client";
import {useEffect,useState} from "react";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {originalsCopy} from "@/lib/tools/originals/copy";

export default function OriginalsFilePreview({file,mode="contain",focalX=.5,focalY=.5,className="",pdfPage}:{file:File;mode?:"cover"|"contain";focalX?:number;focalY?:number;className?:string;pdfPage?:number}){
 const {lang}=useLingxiLang();
 const [url,setUrl]=useState("");
 const image=/^image\/(?:jpeg|png|gif|webp)$/i.test(file.type);
 const pdf=Boolean(pdfPage&&(/\.pdf$/i.test(file.name)||file.type==="application/pdf"));
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
   let source="",cancelled=false;
   setUrl("");setFailed(false);
   if(image){source=URL.createObjectURL(file);setUrl(source);}
   if(pdf&&pdfPage)void (async()=>{
     const {openPdf,renderPdfPage,canvasToBlob}=await import("@/lib/tools/pdf-render-client");
     if(cancelled)return;
     const document=await openPdf(file);
     try{
       if(cancelled)return;
       const page=await document.getPage(Math.min(pdfPage,document.numPages));
       const viewport=page.getViewport({scale:1});
       const {canvas}=await renderPdfPage(document,page.pageNumber,Math.min(1,420/Math.max(viewport.width,viewport.height)));
       try{
         const blob=await canvasToBlob(canvas,"image/png");
         if(!cancelled){source=URL.createObjectURL(blob);setUrl(source);}
       }finally{canvas.width=canvas.height=1;}
     }finally{await document.destroy();}
   })().catch(()=>{if(!cancelled)setFailed(true);});
   return ()=>{cancelled=true;if(source)URL.revokeObjectURL(source);};
 },[file,image,pdf,pdfPage]);
 return <div className={"flex min-h-24 flex-col items-center justify-center overflow-hidden rounded-xl bg-[var(--lx-soft)] p-2 "+className}>
   {url?<img src={url} alt={file.name} className="h-full w-full min-h-0" style={{objectFit:mode,objectPosition:`${focalX*100}% ${focalY*100}%`}}/>:<strong className="rounded-xl bg-violet-100 px-3 py-2 text-violet-800">{file.name.split(".").at(-1)?.toUpperCase().slice(0,8)||"FILE"}</strong>}
   {!image&&!url&&<span className="max-w-full break-all pt-3 text-center text-sm">{file.name}</span>}
   {failed&&<span className="text-sm">{originalsCopy(lang,"此页无法预览，可下载后打开。")}</span>}
 </div>;
}
