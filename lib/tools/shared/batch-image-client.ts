export type BatchImageMime="image/jpeg"|"image/png"|"image/webp";
const MAX_PIXELS=40_000_000;
const MAX_SIDE=16_384;

function signature(bytes:Uint8Array):BatchImageMime|null{
 if(bytes.length>=3&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)return "image/jpeg";
 if(bytes.length>=8&&[137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n))return "image/png";
 const str=(i:number,n:number)=>String.fromCharCode(...bytes.subarray(i,i+n));
 if(bytes.length>=12&&str(0,4)==="RIFF"&&str(8,4)==="WEBP")return "image/webp";
 return null;
}
async function animatedPng(file:File,bytes:Uint8Array){
 // A valid APNG may place large ancillary chunks before acTL/IDAT.
 // Read only the next 8-byte chunk header beyond the initial preview; never decode
 // while the animation state is unknown, and cap scanning to bound CPU work.
 let i=8,chunks=0;
 while(i+12<=file.size&&chunks++<4096){
  const header=i+8<=bytes.length?bytes.subarray(i,i+8):
   new Uint8Array(await file.slice(i,i+8).arrayBuffer());
  if(header.length!==8)break;
  const length=((header[0]*2**24)+(header[1]<<16)+(header[2]<<8)+header[3])>>>0;
  const tag=String.fromCharCode(...header.subarray(4,8));
  if(length>file.size-i-12)throw Error("IMAGE_STRUCTURE_UNVERIFIED");
  if(tag==="acTL")return true;
  if(tag==="IDAT")return false;
  if(tag==="IEND")break;
  i+=12+length;
 }
 throw Error("IMAGE_STRUCTURE_UNVERIFIED");
}
function animatedWebp(bytes:Uint8Array){
 let i=12;
 while(i+8<=bytes.length){
  const tag=String.fromCharCode(...bytes.subarray(i,i+4));
  const len=(bytes[i+4]+bytes[i+5]*256+bytes[i+6]*65536+bytes[i+7]*16777216)>>>0;
  if(tag==="ANIM"||tag==="ANMF")return true;
  if(tag==="VP8X"&&len>0&&i+9<=bytes.length&&(bytes[i+8]&0x02)!==0)return true;
  if(len>bytes.length-i-8)break;
  i+=8+len+(len&1);
 }
 return false;
}

/** Reject oversized headers before createImageBitmap allocates decoded pixels. */
function imageSizeHeader(bytes:Uint8Array,type:BatchImageMime):{width:number;height:number}|null{
 const be=(i:number)=>(bytes[i]*16777216+bytes[i+1]*65536+bytes[i+2]*256+bytes[i+3])>>>0;
 if(type==="image/png"){
  if(bytes.length>=24&&String.fromCharCode(...bytes.subarray(12,16))==="IHDR")return{width:be(16),height:be(20)};
  return null;
 }
 if(type==="image/jpeg"){
  let i=2;
  while(i+9<bytes.length){
   if(bytes[i]!==255){i++;continue}
   let marker=i+1;
   while(marker<bytes.length&&bytes[marker]===255)marker++;
   if(marker>=bytes.length)break;
   const code=bytes[marker];
   if(code===0xda||code===0xd9)break;
   if(code===0xd8||code===0x01||(code>=0xd0&&code<=0xd7)){i=marker+1;continue}
   if(marker+2>=bytes.length)break;
   const segment=(bytes[marker+1]<<8)|bytes[marker+2];
   if(segment<2||marker+1+segment>bytes.length)break;
   if(((code>=0xc0&&code<=0xc3)||(code>=0xc5&&code<=0xc7)||(code>=0xc9&&code<=0xcb)||(code>=0xcd&&code<=0xcf))&&segment>=7){
    return{height:(bytes[marker+4]<<8)|bytes[marker+5],width:(bytes[marker+6]<<8)|bytes[marker+7]};
   }
   i=marker+1+segment;
  }
  return null;
 }
 if(bytes.length<30)return null;
 const tag=String.fromCharCode(...bytes.subarray(12,16));
 if(tag==="VP8X")return{
  width:1+bytes[24]+(bytes[25]<<8)+(bytes[26]<<16),
  height:1+bytes[27]+(bytes[28]<<8)+(bytes[29]<<16)
 };
 if(tag==="VP8 ")return{width:((bytes[27]&63)<<8)|bytes[26],height:((bytes[29]&63)<<8)|bytes[28]};
 if(tag==="VP8L"&&bytes[20]===47)return{
  width:1+bytes[21]+((bytes[22]&63)<<8),
  height:1+(bytes[22]>>6)+(bytes[23]<<2)+((bytes[24]&15)<<10)
 };
 return null;
}

/** Protect users against animation flattening, including mislabeled file extensions. */
export async function validateStaticBatchImage(file:File){
 const head=new Uint8Array(await file.slice(0,Math.min(file.size,1024*1024)).arrayBuffer());
 const found=signature(head);
 if(!found)throw Error("UNSUPPORTED_IMAGE_BYTES");
 if(file.type&&file.type!==found)throw Error("IMAGE_MIME_MISMATCH");
 if(found==="image/png"&&await animatedPng(file,head))throw Error("ANIMATED_IMAGE_UNSUPPORTED");
 if(found==="image/webp"&&animatedWebp(head))throw Error("ANIMATED_IMAGE_UNSUPPORTED");
 const dimensions=imageSizeHeader(head,found);
 if(!dimensions)throw Error("IMAGE_STRUCTURE_UNVERIFIED");
 if(dimensions&&(!dimensions.width||!dimensions.height||dimensions.width>MAX_SIDE||dimensions.height>MAX_SIDE||dimensions.width*dimensions.height>MAX_PIXELS))throw Error("IMAGE_DIMENSIONS_TOO_LARGE");
 return found;
}

export type BatchImageDimensions={width:number;height:number;fit:"contain"|"cover"};
export function validateBatchImageDimensions({width,height}:BatchImageDimensions){
 if(![width,height].every(side=>Number.isSafeInteger(side)&&side>=1&&side<=MAX_SIDE))throw Error("IMAGE_WIDTH_INVALID");
 if(width*height>MAX_PIXELS)throw Error("IMAGE_DIMENSIONS_TOO_LARGE");
}

export async function convertBatchImage(file:File,maxWidth:number,quality:number,mime:BatchImageMime,dimensions?:BatchImageDimensions):Promise<Blob>{
 await validateStaticBatchImage(file);
 if(!Number.isSafeInteger(maxWidth)||maxWidth<0||maxWidth>MAX_SIDE)throw Error("IMAGE_WIDTH_INVALID");
 if(dimensions)validateBatchImageDimensions(dimensions);
 const image=await createImageBitmap(file);
 let canvas:HTMLCanvasElement|null=null;
 try{
  const sourceW=image.width,sourceH=image.height;
  if(!sourceW||!sourceH||sourceW>MAX_SIDE||sourceH>MAX_SIDE||sourceW*sourceH>MAX_PIXELS)throw Error("IMAGE_DIMENSIONS_TOO_LARGE");
  const scale=dimensions
   ? (dimensions.fit==="cover"?Math.max:Math.min)(dimensions.width/sourceW,dimensions.height/sourceH)
   : maxWidth>0?Math.min(1,maxWidth/sourceW):1;
  const drawWidth=Math.max(1,Math.round(sourceW*scale));
  const drawHeight=Math.max(1,Math.round(sourceH*scale));
  const width=dimensions?.width??drawWidth;
  const height=dimensions?.height??drawHeight;
  if(width*height>MAX_PIXELS)throw Error("IMAGE_DIMENSIONS_TOO_LARGE");
  canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
  const context=canvas.getContext("2d",{alpha:mime!=="image/jpeg"});
  if(!context)throw Error("IMAGE_CANVAS_UNAVAILABLE");
  if(mime==="image/jpeg"||dimensions?.fit==="contain"){context.fillStyle="#fff";context.fillRect(0,0,width,height)}
  context.imageSmoothingEnabled=true;context.imageSmoothingQuality="high";
  context.drawImage(image,Math.floor((width-drawWidth)/2),Math.floor((height-drawHeight)/2),drawWidth,drawHeight);
  return await new Promise<Blob>((resolve,reject)=>canvas!.toBlob(blob=>blob?resolve(blob):reject(Error("IMAGE_EXPORT_FAILED")),mime,mime==="image/png"?undefined:Math.max(.4,Math.min(.95,quality))));
 }finally{
  image.close?.();
  if(canvas){canvas.width=1;canvas.height=1}
 }
}
export function makeUniqueBatchName(name:string,ext:"jpg"|"png"|"webp",used:Set<string>){
 const clean=name.replace(/[\u0000-\u001f\u007f\\/:*?"<>|]/g,"_").trim()||"image";
 const base=(clean.replace(/\.[^.]+$/,"")||"image").slice(0,100);
 let output=base+"."+ext,index=2;
 while(used.has(output.toLowerCase()))output=base+"-"+index++ +"."+ext;
 used.add(output.toLowerCase());
 return output;
}

/* ---- 批量图片处理极致版：水印 / 旋转翻转 / 目标KB / EXIF ---- */
export type WatermarkPosition="bottom-right"|"bottom-left"|"top-right"|"top-left"|"center"|"tile";
export type BatchWatermark={
 kind:"none"|"text"|"image";
 text?:string;
 image?:ImageBitmap|null;
 position:WatermarkPosition;
 opacity:number; // 0.05–1
 scale:number; // 水印宽占图宽比例 0.05–0.6
 color?:string;
};
export type BatchImageProOptions={
 maxWidth:number;quality:number;mime:BatchImageMime;dimensions?:BatchImageDimensions;
 rotate?:0|90|180|270;flipH?:boolean;flipV?:boolean;
 watermark?:BatchWatermark;
 targetKB?:number; // >0 时迭代质量/尺寸逼近目标（仅 JPG/WebP 有效，PNG 自动降尺寸）
 stripExif?:boolean; // 默认 true；false 且源/出均为 JPG 时移植 EXIF 段
};
export type BatchImageProResult={blob:Blob;width:number;height:number;sourceWidth:number;sourceHeight:number;qualityUsed:number;targetMet:boolean|null};

function drawWatermark(ctx:CanvasRenderingContext2D,W:number,H:number,wm:BatchWatermark){
 if(wm.kind==="none")return;
 const opacity=Math.min(1,Math.max(.05,wm.opacity||.5));
 const scale=Math.min(.6,Math.max(.05,wm.scale||.25));
 ctx.save();ctx.globalAlpha=opacity;
 const drawOne=(cx:number,cy:number,boxW:number)=>{
  if(wm.kind==="image"&&wm.image){
   const iw=boxW,ih=boxW*wm.image.height/Math.max(1,wm.image.width);
   ctx.drawImage(wm.image,cx-iw/2,cy-ih/2,iw,ih);return;
  }
  const text=(wm.text||"").trim();if(!text)return;
  let size=Math.max(12,Math.round(W*scale*.28));
  ctx.font=`600 ${size}px system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif`;
  const tw=ctx.measureText(text).width;
  if(tw>boxW){size=Math.max(10,Math.floor(size*boxW/tw));ctx.font=`600 ${size}px system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif`;}
  ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.shadowColor="rgba(0,0,0,.45)";ctx.shadowBlur=Math.max(2,size*.08);ctx.shadowOffsetY=1;
  ctx.fillStyle=wm.color||"#ffffff";ctx.fillText(text,cx,cy);
 };
 const boxW=W*scale,pad=Math.max(10,W*.025);
 if(wm.position==="tile"){
  const stepX=Math.max(boxW*1.7,W/3),stepY=Math.max(H/4,boxW*.9);
  ctx.translate(W/2,H/2);ctx.rotate(-Math.PI/12);ctx.translate(-W/2,-H/2);
  for(let y=-stepY;y<H+stepY;y+=stepY)for(let x=-stepX;x<W+stepX;x+=stepX)drawOne(x+boxW/2,y+boxW/4,boxW);
 }else{
  const pos:Record<string,[number,number]>={"bottom-right":[W-pad-boxW/2,H-pad-boxW/6],"bottom-left":[pad+boxW/2,H-pad-boxW/6],"top-right":[W-pad-boxW/2,pad+boxW/6],"top-left":[pad+boxW/2,pad+boxW/6],center:[W/2,H/2]};
  const[cx,cy]=pos[wm.position]||pos["bottom-right"];drawOne(cx,cy,boxW);
 }
 ctx.restore();
}

/** 从源 JPG 提取 EXIF APP1 段（保留模式用）；无则 null。 */
async function extractJpegExif(file:File):Promise<Uint8Array|null>{
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(bytes.length<4||bytes[0]!==0xff||bytes[1]!==0xd8)return null;
 let i=2;
 while(i+4<=bytes.length){
  if(bytes[i]!==0xff)break;
  const marker=bytes[i+1];
  if(marker===0xda||marker===0xd9)break;
  const len=(bytes[i+2]<<8)|bytes[i+3];
  if(len<2||i+2+len>bytes.length)break;
  if(marker===0xe1&&len>8&&String.fromCharCode(...bytes.subarray(i+4,i+8))==="Exif")
   return bytes.slice(i,i+2+len);
  i+=2+len;
 }
 return null;
}
async function transplantExif(blob:Blob,segment:Uint8Array):Promise<Blob>{
 const out=new Uint8Array(await blob.arrayBuffer());
 if(out.length<2||out[0]!==0xff||out[1]!==0xd8)return blob;
 const merged=new Uint8Array(out.length+segment.length);
 merged.set(out.subarray(0,2),0);merged.set(segment,2);merged.set(out.subarray(2),2+segment.length);
 return new Blob([merged],{type:"image/jpeg"});
}

export async function convertBatchImagePro(file:File,opts:BatchImageProOptions):Promise<BatchImageProResult>{
 const sourceType=await validateStaticBatchImage(file);
 const{maxWidth,mime,dimensions}=opts;
 if(!Number.isSafeInteger(maxWidth)||maxWidth<0||maxWidth>MAX_SIDE)throw Error("IMAGE_WIDTH_INVALID");
 if(dimensions)validateBatchImageDimensions(dimensions);
 const image=await createImageBitmap(file);
 let canvas:HTMLCanvasElement|null=null;
 try{
  const sourceW=image.width,sourceH=image.height;
  if(!sourceW||!sourceH||sourceW>MAX_SIDE||sourceH>MAX_SIDE||sourceW*sourceH>MAX_PIXELS)throw Error("IMAGE_DIMENSIONS_TOO_LARGE");
  const rotate=opts.rotate||0,swap=rotate===90||rotate===270;
  const rotW=swap?sourceH:sourceW,rotH=swap?sourceW:sourceH;
  const scale=dimensions
   ? (dimensions.fit==="cover"?Math.max:Math.min)(dimensions.width/rotW,dimensions.height/rotH)
   : maxWidth>0?Math.min(1,maxWidth/rotW):1;
  const drawWidth=Math.max(1,Math.round(rotW*scale));
  const drawHeight=Math.max(1,Math.round(rotH*scale));
  const width=dimensions?.width??drawWidth;
  const height=dimensions?.height??drawHeight;
  if(width*height>MAX_PIXELS)throw Error("IMAGE_DIMENSIONS_TOO_LARGE");
  canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext("2d",{alpha:mime!=="image/jpeg"});
  if(!ctx)throw Error("IMAGE_CANVAS_UNAVAILABLE");
  if(mime==="image/jpeg"||dimensions?.fit==="contain"){ctx.fillStyle="#fff";ctx.fillRect(0,0,width,height)}
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
  ctx.save();
  ctx.translate(width/2,height/2);
  ctx.rotate(rotate*Math.PI/180);
  ctx.scale((opts.flipH?-1:1)*(drawWidth/rotW),(opts.flipV?-1:1)*(drawHeight/rotH));
  ctx.drawImage(image,-sourceW/2,-sourceH/2);
  ctx.restore();
  if(opts.watermark)drawWatermark(ctx,width,height,opts.watermark);
  const encode=(c:HTMLCanvasElement,q:number)=>new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error("IMAGE_EXPORT_FAILED")),mime,mime==="image/png"?undefined:q));
  let quality=Math.max(.4,Math.min(.95,opts.quality));
  let blob=await encode(canvas,quality);
  let finalW=width,finalH=height,targetMet:boolean|null=null;
  const target=opts.targetKB&&opts.targetKB>0?opts.targetKB*1024:0;
  if(target){
   targetMet=blob.size<=target;
   // 先降质量二分，再降尺寸，直到达标或到下限
   let lo=.35,hi=quality,guard=0;
   while(!targetMet&&mime!=="image/png"&&guard++<7){
    const mid=(lo+hi)/2;const trial=await encode(canvas,mid);
    if(trial.size<=target){blob=trial;quality=mid;targetMet=true;hi=mid}else{lo=mid;if(mid<=.36)break}
   }
   guard=0;
   while(!targetMet&&guard++<5&&finalW>320){
    const ratio=Math.max(.55,Math.sqrt(target/blob.size)*.96);
    const nw=Math.max(320,Math.round(finalW*ratio)),nh=Math.max(1,Math.round(finalH*nw/finalW));
    const small=document.createElement("canvas");small.width=nw;small.height=nh;
    const sctx=small.getContext("2d",{alpha:mime!=="image/jpeg"});
    if(!sctx)break;
    if(mime==="image/jpeg"){sctx.fillStyle="#fff";sctx.fillRect(0,0,nw,nh)}
    sctx.imageSmoothingEnabled=true;sctx.imageSmoothingQuality="high";
    sctx.drawImage(canvas,0,0,nw,nh);
    const trial=await encode(small,mime==="image/png"?quality:Math.max(.5,quality));
    canvas.width=1;canvas.height=1;canvas=small;finalW=nw;finalH=nh;blob=trial;
    targetMet=blob.size<=target;
   }
  }
  // 画布重编码天然不带 EXIF；保留模式仅 JPG→JPG 移植原始 EXIF 段
  if(opts.stripExif===false&&sourceType==="image/jpeg"&&mime==="image/jpeg"){
   const seg=await extractJpegExif(file);
   if(seg)blob=await transplantExif(blob,seg);
  }
  return{blob,width:finalW,height:finalH,sourceWidth:sourceW,sourceHeight:sourceH,qualityUsed:quality,targetMet};
 }finally{
  image.close?.();
  if(canvas){canvas.width=1;canvas.height=1}
 }
}

/** 批量重命名：前缀 + 序号（补零）+ 可选日期；无前缀时保留原名。 */
export function batchRename(original:string,ext:"jpg"|"png"|"webp",index:number,total:number,opts:{prefix?:string;withDate?:boolean;used:Set<string>}):string{
 const prefix=(opts.prefix||"").replace(/[\u0000-\u001f\u007f\\/:*?"<>|]/g,"").trim();
 if(!prefix&&!opts.withDate)return makeUniqueBatchName(original,ext,opts.used);
 const pad=String(total).length>=3?3:2;
 const seq=String(index+1).padStart(pad,"0");
 const date=opts.withDate?"-"+new Date().toISOString().slice(0,10).replace(/-/g,""):"";
 const base=((prefix||original.replace(/\.[^.]+$/,""))+date+"-"+seq).slice(0,110);
 let output=base+"."+ext,n=2;
 while(opts.used.has(output.toLowerCase()))output=base+"-"+n++ +"."+ext;
 opts.used.add(output.toLowerCase());
 return output;
}
