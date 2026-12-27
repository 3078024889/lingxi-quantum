export type RenderedPdfPage = {
  pageNumber:number;
  canvas:HTMLCanvasElement;
  width:number;
  height:number;
};

let configured=false;

export async function loadPdfJs(){
  const pdfjs=await import("pdfjs-dist/legacy/build/pdf.mjs");
  if(!configured){
    pdfjs.GlobalWorkerOptions.workerSrc="/pdfjs/pdf.worker.min.mjs";
    configured=true;
  }
  return pdfjs;
}

export async function openPdf(file:File,signal?:AbortSignal){
  const pdfjs=await loadPdfJs();
  const data=new Uint8Array(await file.arrayBuffer());
  signal?.throwIfAborted();
  // Uploaded documents cannot opt into dynamic font-code evaluation or XFA.
  const loading=pdfjs.getDocument({data,isEvalSupported:false,enableXfa:false});
  const cancel=()=>{void loading.destroy().catch(()=>{});};
  signal?.addEventListener("abort",cancel,{once:true});
  try{return await loading.promise;}
  catch(error){
    if(!signal?.aborted)await loading.destroy().catch(()=>{});
    signal?.throwIfAborted();
    throw error;
  }finally{signal?.removeEventListener("abort",cancel);}
}

export async function renderPdfPage(pdf:any,pageNumber:number,scale=1.5,signal?:AbortSignal):Promise<RenderedPdfPage>{
  const page=await pdf.getPage(pageNumber);
  signal?.throwIfAborted();
  const viewport=page.getViewport({scale});
  // Reject oversized raster output explicitly; never silently omit PDF images.
  const width=Math.ceil(viewport.width),height=Math.ceil(viewport.height);
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height>40_000_000)
    throw new Error("PDF_PAGE_TOO_LARGE");
  const canvas=document.createElement("canvas");
  canvas.width=width;
  canvas.height=height;
  const ctx=canvas.getContext("2d",{alpha:false});
  if(!ctx)throw new Error("Canvas is not available.");
  const rendering=page.render({canvasContext:ctx,viewport});
  const cancel=()=>rendering.cancel();
  signal?.addEventListener("abort",cancel,{once:true});
  try{await rendering.promise;}
  catch(error){canvas.width=0;throw error;}
  finally{signal?.removeEventListener("abort",cancel);}
  return {pageNumber,canvas,width:canvas.width,height:canvas.height};
}

export function canvasToBlob(canvas:HTMLCanvasElement,type="image/jpeg",quality=.9){
  return new Promise<Blob>((resolve,reject)=>{
    canvas.toBlob(b=>b?resolve(b):reject(new Error("Image export failed.")),type,quality);
  });
}

export {downloadBlob} from "@/lib/tools/shared/download";
