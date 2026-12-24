import {extractHandwritingPixels} from "./signature-ink";
import {detectDocumentQuad,warpQuad} from "./doc-detect";
export type CopyTone="bw"|"gray"|"color";
export type PreparedImage={dataUrl:string;width:number;height:number};

function loadImage(src:string){return new Promise<HTMLImageElement>((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(new Error("IMAGE_LOAD_FAILED"));im.src=src;});}
function fileData(file:File){return new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(new Error("IMAGE_READ_FAILED"));r.readAsDataURL(file);});}

export async function prepareSignatureOrStamp(file:File,mode:"signature"|"stamp"="stamp",sensitivity=60):Promise<PreparedImage>{
 const src=await fileData(file),im=await loadImage(src);const c=document.createElement("canvas");const scale=mode==="signature"?Math.min(1,2048/Math.max(im.naturalWidth,im.naturalHeight),Math.sqrt(4_000_000/(im.naturalWidth*im.naturalHeight))):1;c.width=Math.max(1,Math.round(im.naturalWidth*scale));c.height=Math.max(1,Math.round(im.naturalHeight*scale));const ctx=c.getContext("2d");if(!ctx)throw new Error("CANVAS_UNAVAILABLE");ctx.drawImage(im,0,0);
 if(mode==="signature"){
  const image=ctx.getImageData(0,0,c.width,c.height);
  // Keep the ink and its original alpha when a signature is already transparent.
  // Re-extraction against a white-paper model damages premade transparent PNGs.
  const imagePixels=image.data,total=c.width*c.height;
  let clear=0,visible=0,minX=c.width,minY=c.height,maxX=-1,maxY=-1;
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
   const k=(y*c.width+x)*4,a=imagePixels[k+3];
   if(a<=12){clear++;continue}
   if(a>=24){visible++;minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y)}
  }
  if(clear>total*.015&&visible>0&&visible<total*.92&&maxX>=minX){
   const pad=Math.max(3,Math.round(Math.max(maxX-minX+1,maxY-minY+1)*.05));
   const sx=Math.max(0,minX-pad),sy=Math.max(0,minY-pad),ex=Math.min(c.width,maxX+pad+1),ey=Math.min(c.height,maxY+pad+1);
   const cropped=document.createElement("canvas");cropped.width=ex-sx;cropped.height=ey-sy;
   const cropCtx=cropped.getContext("2d");if(!cropCtx)throw new Error("CANVAS_UNAVAILABLE");
   cropCtx.drawImage(c,sx,sy,cropped.width,cropped.height,0,0,cropped.width,cropped.height);
   return {dataUrl:cropped.toDataURL("image/png"),width:cropped.width,height:cropped.height};
  }
  const out=extractHandwritingPixels(image.data,c.width,c.height,sensitivity);
  const cut=document.createElement("canvas");cut.width=out.width;cut.height=out.height;
  const cutCtx=cut.getContext("2d");if(!cutCtx)throw new Error("CANVAS_UNAVAILABLE");
  const pixels=cutCtx.createImageData(out.width,out.height);pixels.data.set(out.pixels);
  cutCtx.putImageData(pixels,0,0);
  return {dataUrl:cut.toDataURL("image/png"),width:cut.width,height:cut.height};
 }
 const img=ctx.getImageData(0,0,c.width,c.height),d=img.data;
 let minX=c.width,minY=c.height,maxX=-1,maxY=-1;
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const i=(y*c.width+x)*4,r=d[i],g=d[i+1],b=d[i+2];const mx=Math.max(r,g,b),mn=Math.min(r,g,b),nearWhite=mx>238&&mn>225;if(nearWhite)d[i+3]=0;else if(d[i+3]>12){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}}
 ctx.putImageData(img,0,0);if(maxX<minX||maxY<minY)return{dataUrl:c.toDataURL("image/png"),width:c.width,height:c.height};
 const pad=Math.max(3,Math.round(Math.max(maxX-minX+1,maxY-minY+1)*.035));const sx=Math.max(0,minX-pad),sy=Math.max(0,minY-pad),ex=Math.min(c.width,maxX+pad+1),ey=Math.min(c.height,maxY+pad+1);const out=document.createElement("canvas");out.width=ex-sx;out.height=ey-sy;out.getContext("2d")!.drawImage(c,sx,sy,out.width,out.height,0,0,out.width,out.height);return{dataUrl:out.toDataURL("image/png"),width:out.width,height:out.height};
}

export async function renderDocumentCopyImage(file:File,tone:CopyTone):Promise<HTMLCanvasElement>{
 const src=await fileData(file),im=await loadImage(src);const c=document.createElement("canvas");c.width=im.naturalWidth;c.height=im.naturalHeight;const ctx=c.getContext("2d")!;ctx.drawImage(im,0,0);if(tone==="color")return c;const img=ctx.getImageData(0,0,c.width,c.height),d=img.data;
 for(let i=0;i<d.length;i+=4){const gray=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];let v=tone==="gray"?gray:(gray>210?255:gray<70?0:(gray-70)/140*255);if(tone==="gray")v=v>242?255:Math.max(0,Math.min(255,(v-18)*1.12));d[i]=d[i+1]=d[i+2]=Math.round(v);}ctx.putImageData(img,0,0);return c;
}

export type DocumentCopyOptions={tone:CopyTone;autoCorrect?:boolean;targetAspect?:number;brightness?:number;contrast?:number;rotate?:number};
export type PreparedDocument={canvas:HTMLCanvasElement;corrected:boolean};
// Full local pipeline: optional edge-detect + perspective straighten, rotate,
// brightness/contrast, then copy tone. ID photos never leave the browser.
export async function prepareDocumentCopy(file:File,opts:DocumentCopyOptions):Promise<PreparedDocument>{
 const src=await fileData(file),im=await loadImage(src);
 const maxEdge=2200,scale=Math.min(1,maxEdge/Math.max(im.naturalWidth,im.naturalHeight));
 let w=Math.max(1,Math.round(im.naturalWidth*scale)),h=Math.max(1,Math.round(im.naturalHeight*scale));
 let c=document.createElement("canvas");c.width=w;c.height=h;
 let ctx=c.getContext("2d")!;ctx.drawImage(im,0,0,w,h);
 let corrected=false;
 if(opts.autoCorrect){
  const img=ctx.getImageData(0,0,w,h);
  const quad=detectDocumentQuad(img.data,w,h);
  if(quad){
   const aspect=opts.targetAspect&&opts.targetAspect>0?opts.targetAspect:Math.hypot((quad[1].x-quad[0].x)*w,(quad[1].y-quad[0].y)*h)/Math.max(1,Math.hypot((quad[3].x-quad[0].x)*w,(quad[3].y-quad[0].y)*h));
   const outW=1400,outH=Math.max(200,Math.round(outW/aspect));
   const warped=warpQuad(img.data,w,h,quad,outW,outH);
   const wc=document.createElement("canvas");wc.width=outW;wc.height=outH;
   const wctx=wc.getContext("2d")!;const wimg=wctx.createImageData(outW,outH);wimg.data.set(warped);wctx.putImageData(wimg,0,0);
   c=wc;w=outW;h=outH;ctx=wctx;corrected=true;
  }
 }
 const rot=((opts.rotate||0)%360+360)%360;
 if(rot){
  const rc=document.createElement("canvas");
  rc.width=rot%180===0?w:h;rc.height=rot%180===0?h:w;
  const rctx=rc.getContext("2d")!;rctx.translate(rc.width/2,rc.height/2);rctx.rotate(rot*Math.PI/180);rctx.drawImage(c,-w/2,-h/2);
  c=rc;w=rc.width;h=rc.height;ctx=rctx;
 }
 const bright=opts.brightness||0,contrast=opts.contrast||0;
 const img=ctx.getImageData(0,0,w,h),d=img.data;
 const cf=(259*(contrast*2.55+255))/(255*(259-contrast*2.55));
 for(let i=0;i<d.length;i+=4){
  for(let ch=0;ch<3;ch++){let v=d[i+ch];v=cf*(v-128)+128+bright*2.55;d[i+ch]=Math.max(0,Math.min(255,v));}
  if(opts.tone!=="color"){
   const gray=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];
   let v=opts.tone==="gray"?gray:(gray>210?255:gray<70?0:(gray-70)/140*255);
   if(opts.tone==="gray")v=v>242?255:Math.max(0,Math.min(255,(v-18)*1.12));
   d[i]=d[i+1]=d[i+2]=Math.round(v);
  }
 }
 ctx.putImageData(img,0,0);
 return {canvas:c,corrected};
}
