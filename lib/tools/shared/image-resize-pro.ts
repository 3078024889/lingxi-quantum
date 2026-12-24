import {smartCrop} from "./image-smart-crop";
export type ResizeFitMode="smart"|"cover"|"contain"|"stretch";
export type ResizeOutputMime="image/jpeg"|"image/png"|"image/webp";
export type ResizeRequest={
 width:number;height:number;fit:ResizeFitMode;focusX?:number;focusY?:number;background?:string;
 output?:ResizeOutputMime;quality?:number;allowUpscale?:boolean;dpi?:number;
};
export type ResizeResult={
 blob:Blob;width:number;height:number;sourceWidth:number;sourceHeight:number;cropped:boolean;cropMethod?:string;
};
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const safe=(n:number)=>Math.max(1,Math.min(16384,Math.round(Number.isFinite(n)?n:1)));
function canvas(w:number,h:number){const c=document.createElement("canvas");c.width=safe(w);c.height=safe(h);return c}
function ctx2d(c:HTMLCanvasElement){const x=c.getContext("2d");if(!x)throw new Error("2D_CONTEXT_UNAVAILABLE");x.imageSmoothingEnabled=true;x.imageSmoothingQuality="high";return x}
function blob(c:HTMLCanvasElement,type:ResizeOutputMime,q:number){return new Promise<Blob>((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error("IMAGE_EXPORT_FAILED")),type,type==="image/png"?undefined:clamp(q,.4,1)))}
function coverCrop(sw:number,sh:number,tw:number,th:number,fx=50,fy=50){
 const sr=sw/sh,tr=tw/th;let w=sw,h=sh;if(sr>tr)w=sh*tr;else if(sr<tr)h=sw/tr;
 const mx=Math.max(0,sw-w),my=Math.max(0,sh-h);return{x:mx*clamp(fx/100,0,1),y:my*clamp(fy/100,0,1),width:w,height:h};
}
function progressive(source:CanvasImageSource,sw:number,sh:number,tw:number,th:number){
 let current=source,cw=sw,ch=sh;
 while(cw/tw>2||ch/th>2){
   const nw=Math.max(tw,Math.round(cw/2)),nh=Math.max(th,Math.round(ch/2)),step=canvas(nw,nh);
   ctx2d(step).drawImage(current,0,0,cw,ch,0,0,nw,nh);current=step;cw=nw;ch=nh;
 }
 return{source:current,width:cw,height:ch};
}
export async function resizeImagePro(file:File,r:ResizeRequest):Promise<ResizeResult>{
 if(!Number.isSafeInteger(r.width)||!Number.isSafeInteger(r.height)||r.width<1||r.height<1||r.width>16384||r.height>16384)throw Error('IMAGE_DIMENSIONS_INVALID');
 // Reject an oversized destination before decoding or allocating canvas memory.
 if(r.width*r.height>40_000_000)throw Error('IMAGE_DIMENSIONS_TOO_LARGE');
 const bmp=await createImageBitmap(file);
 try{
   const tw=safe(r.width),th=safe(r.height),type=r.output??"image/jpeg",q=r.quality??.92,bg=r.background??"#ffffff",up=r.allowUpscale??true;
   const out=canvas(tw,th),x=ctx2d(out);
   if(type!=="image/png"||r.fit==="contain"){x.fillStyle=bg;x.fillRect(0,0,tw,th)}else x.clearRect(0,0,tw,th);
   let cropped=false,cropMethod="";
   if(r.fit==="stretch"){
     const dw=up?tw:Math.min(tw,bmp.width),dh=up?th:Math.min(th,bmp.height);
     const s=progressive(bmp,bmp.width,bmp.height,dw,dh);x.drawImage(s.source,0,0,s.width,s.height,Math.round((tw-dw)/2),Math.round((th-dh)/2),dw,dh);
   }else if(r.fit==="contain"){
     const scale=Math.min(tw/bmp.width,th/bmp.height,up?Infinity:1),dw=Math.max(1,Math.round(bmp.width*scale)),dh=Math.max(1,Math.round(bmp.height*scale));
     const s=progressive(bmp,bmp.width,bmp.height,dw,dh);x.drawImage(s.source,0,0,s.width,s.height,Math.round((tw-dw)/2),Math.round((th-dh)/2),dw,dh);
   }else{
     const c=r.fit==="smart"?await smartCrop(bmp,tw/th):coverCrop(bmp.width,bmp.height,tw,th,r.focusX??50,r.focusY??50);
     cropMethod=r.fit==="smart"?(c as any).method:"manual-focus";
     cropped=Math.abs(c.width-bmp.width)>.5||Math.abs(c.height-bmp.height)>.5;
     const scale=Math.max(tw/c.width,th/c.height);
     if(!up&&scale>1){
       // Preserve requested ratio without inventing detail: contain the crop instead of upscaling.
       const dw=Math.max(1,Math.round(c.width)),dh=Math.max(1,Math.round(c.height));
       x.clearRect(0,0,tw,th);x.fillStyle=bg;x.fillRect(0,0,tw,th);
       x.drawImage(bmp,c.x,c.y,c.width,c.height,Math.round((tw-dw)/2),Math.round((th-dh)/2),dw,dh);
     }else x.drawImage(bmp,c.x,c.y,c.width,c.height,0,0,tw,th);
   }
   return{blob:await withDpi(await blob(out,type,q),type,r.dpi),width:tw,height:th,sourceWidth:bmp.width,sourceHeight:bmp.height,cropped,cropMethod};
 }finally{bmp.close?.()}
}
export function extensionForResizeMime(type:ResizeOutputMime){return type==="image/png"?"png":type==="image/webp"?"webp":"jpg"}

// Embed print density (DPI) without re-encoding pixels: PNG pHYs chunk / JPEG JFIF density.
// WebP has no standard density field, so it is returned unchanged.
const CRC_TABLE=(()=>{const t=new Int32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c}return t})();
function crc32(bytes:Uint8Array){let c=-1;for(const b of bytes)c=CRC_TABLE[(c^b)&0xff]^(c>>>8);return (c^-1)>>>0}
export async function withDpi(blob:Blob,type:ResizeOutputMime,dpi?:number):Promise<Blob>{
 if(!dpi||!Number.isFinite(dpi)||dpi<1||dpi>2400||type==="image/webp")return blob;
 const d=Math.round(dpi),buf=new Uint8Array(await blob.arrayBuffer());
 if(type==="image/png"){
  // Insert pHYs right after IHDR (8-byte signature + 25-byte IHDR chunk).
  if(buf.length<33)return blob;
  const ppm=Math.round(d/0.0254),chunk=new Uint8Array(21),v=new DataView(chunk.buffer);
  v.setUint32(0,9);chunk.set([0x70,0x48,0x59,0x73],4); // "pHYs"
  v.setUint32(8,ppm);v.setUint32(12,ppm);chunk[16]=1; // pixels per metre
  v.setUint32(17,crc32(chunk.subarray(4,17)));
  return new Blob([buf.subarray(0,33),chunk,buf.subarray(33)],{type});
 }
 // JPEG: patch JFIF APP0 density, or insert APP0 after SOI when absent.
 if(buf.length>2&&buf[0]===0xff&&buf[1]===0xd8){
  if(buf[2]===0xff&&buf[3]===0xe0&&String.fromCharCode(...buf.subarray(6,10))==="JFIF"){
   const out=new Uint8Array(buf);out[13]=1; // units: dots per inch
   out[14]=d>>8;out[15]=d&0xff;out[16]=d>>8;out[17]=d&0xff;
   return new Blob([out],{type});
  }
  const app0=new Uint8Array([0xff,0xe0,0,16,0x4a,0x46,0x49,0x46,0,1,1,1,d>>8,d&0xff,d>>8,d&0xff,0,0]);
  return new Blob([buf.subarray(0,2),app0,buf.subarray(2)],{type});
 }
 return blob;
}
