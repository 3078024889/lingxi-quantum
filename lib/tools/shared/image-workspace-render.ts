import {workspaceImageSize,type ImageBox} from './image-workspace-geometry';
import {validateStaticBatchImage} from './batch-image-client';

/** 调色参数，均为 -100..100，0 为原图。 */
export type ImageAdjust={brightness:number;contrast:number;saturation:number;temperature:number;sharpness:number;hue:number;grayscale:number;sepia:number};
export const NEUTRAL_ADJUST:ImageAdjust={brightness:0,contrast:0,saturation:0,temperature:0,sharpness:0,hue:0,grayscale:0,sepia:0};
/** 滤镜预设：点一下套用，之后仍可微调滑杆。 */
export const FILTER_PRESETS:{id:string;zh:string;en:string;adjust:Partial<ImageAdjust>}[]=[
 {id:'original',zh:'原图',en:'Original',adjust:{}},
 {id:'vivid',zh:'鲜艳',en:'Vivid',adjust:{saturation:45,contrast:18,brightness:4,sharpness:25}},
 {id:'fresh',zh:'清新',en:'Fresh',adjust:{brightness:14,contrast:-8,saturation:12,temperature:-14}},
 {id:'warm',zh:'暖阳',en:'Warm',adjust:{temperature:42,saturation:16,brightness:6,sepia:12}},
 {id:'cool',zh:'冷调',en:'Cool',adjust:{temperature:-42,saturation:-6,contrast:10}},
 {id:'film',zh:'胶片',en:'Film',adjust:{contrast:22,saturation:-24,sepia:26,brightness:-4}},
 {id:'mono',zh:'黑白',en:'Mono',adjust:{grayscale:100,contrast:24,sharpness:20}},
 {id:'soft',zh:'柔光',en:'Soft',adjust:{brightness:12,contrast:-22,saturation:-10}},
 {id:'food',zh:'美食',en:'Food',adjust:{saturation:38,temperature:24,contrast:12,sharpness:30}},
 {id:'night',zh:'夜景',en:'Night',adjust:{brightness:18,contrast:26,saturation:14,sharpness:35}},
];
export type DrawStroke={tool:'brush'|'mosaic'|'highlight';color:string;size:number;points:{x:number;y:number}[]};
export type StickerItem={id:string;content:string;x:number;y:number;size:number;color:string};
export type ImageWorkspaceEdits={
 crop:ImageBox;scale:number;mime:string;
 text:string;textBox:ImageBox;font:number;color:string;opacity:number;
 signature?:Blob;signatureBox:ImageBox;
 /* 极致版新增，全部可选，旧调用方不受影响 */
 adjust?:Partial<ImageAdjust>;
 rotate?:0|90|180|270;flipH?:boolean;flipV?:boolean;straighten?:number;
 strokes?:DrawStroke[];stickers?:StickerItem[];
 textBold?:boolean;textStroke?:boolean;textShadow?:boolean;tileWatermark?:boolean;
};
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
function filterCss(a:ImageAdjust){
 return `brightness(${1+a.brightness/100}) contrast(${1+a.contrast/100}) saturate(${1+a.saturation/100}) hue-rotate(${a.hue*1.8}deg) grayscale(${a.grayscale/100}) sepia(${a.sepia/100})`;
}
function sharpen(ctx:CanvasRenderingContext2D,w:number,h:number,amount:number){
 if(amount<=0||w<3||h<3)return;
 const src=ctx.getImageData(0,0,w,h),out=ctx.createImageData(w,h),d=src.data,o=out.data,k=amount/100;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4;
  if(x===0||y===0||x===w-1||y===h-1){o.set(d.subarray(i,i+4),i);continue}
  for(let c=0;c<3;c++){
   const center=d[i+c],neighbors=d[i-w*4+c]+d[i+w*4+c]+d[i-4+c]+d[i+4+c];
   o[i+c]=clamp(center+(center*4-neighbors)*k,0,255);
  }
  o[i+3]=d[i+3];
 }
 ctx.putImageData(out,0,0);
}
/** Shared by the visible canvas editor and real raster-output acceptance tests.
 *  坐标系：crop 相对原图；文字/签名/贴纸/涂鸦坐标相对裁剪后的画面（所见即所得）。 */
export async function renderWorkspaceImage(source:Blob,edits:ImageWorkspaceEdits,opts:{maxDimension?:number;quality?:number}={}){
 if(!['image/png','image/jpeg','image/webp'].includes(edits.mime)||!Number.isFinite(edits.font)||edits.font<=0||!Number.isFinite(edits.opacity)||edits.opacity<0||edits.opacity>1)throw Error('IMAGE_EDITS_INVALID');
 await validateStaticBatchImage(source as File);
 const bitmap=await createImageBitmap(source);
 try{
  const adjust={...NEUTRAL_ADJUST,...edits.adjust};
  const rotate=edits.rotate??0,straighten=clamp(edits.straighten??0,-45,45);
  /* 1) 旋转/翻转/拉直：先把原图摆正到中间画布 */
  const swapped=rotate===90||rotate===270;
  const rad=Math.abs(straighten)*Math.PI/180;
  const baseW=swapped?bitmap.height:bitmap.width,baseH=swapped?bitmap.width:bitmap.height;
  const mid=document.createElement('canvas');
  mid.width=Math.max(1,Math.round(baseW*Math.cos(rad)+baseH*Math.sin(rad)));
  mid.height=Math.max(1,Math.round(baseW*Math.sin(rad)+baseH*Math.cos(rad)));
  const mctx=mid.getContext('2d');if(!mctx)throw Error('IMAGE_CANVAS_UNAVAILABLE');
  if(edits.mime==='image/jpeg'){mctx.fillStyle='#fff';mctx.fillRect(0,0,mid.width,mid.height)}
  mctx.translate(mid.width/2,mid.height/2);
  mctx.rotate((rotate+straighten)*Math.PI/180);
  mctx.scale(edits.flipH?-1:1,edits.flipV?-1:1);
  mctx.filter=filterCss(adjust);
  mctx.drawImage(bitmap,-bitmap.width/2,-bitmap.height/2);
  mctx.filter='none';
  /* 2) 裁剪 + 缩放（预览时限制最大边，保证拖动流畅） */
  const size=workspaceImageSize(mid.width,mid.height,edits.crop,edits.scale);
  let outW=size.width,outH=size.height;
  if(opts.maxDimension&&Math.max(outW,outH)>opts.maxDimension){const f=opts.maxDimension/Math.max(outW,outH);outW=Math.max(1,Math.round(outW*f));outH=Math.max(1,Math.round(outH*f))}
  const canvas=document.createElement('canvas');canvas.width=outW;canvas.height=outH;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('IMAGE_CANVAS_UNAVAILABLE');
  if(edits.mime==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,outW,outH)}
  ctx.drawImage(mid,size.crop.x*mid.width,size.crop.y*mid.height,size.crop.w*mid.width,size.crop.h*mid.height,0,0,outW,outH);
  /* 3) 色温 + 锐化（像素级后处理） */
  if(adjust.temperature!==0){
   ctx.save();ctx.globalCompositeOperation='overlay';
   ctx.fillStyle=adjust.temperature>0?`rgba(255,140,40,${adjust.temperature/100*.38})`:`rgba(60,120,255,${-adjust.temperature/100*.38})`;
   ctx.fillRect(0,0,outW,outH);ctx.restore();
  }
  sharpen(ctx,outW,outH,adjust.sharpness);
  /* 4) 涂鸦 / 马赛克 / 高亮 */
  for(const stroke of edits.strokes??[]){
   if(stroke.points.length<1)continue;
   const lineW=Math.max(1,stroke.size*outW);
   if(stroke.tool==='mosaic'){
    const block=Math.max(4,Math.round(lineW/2));
    ctx.save();ctx.imageSmoothingEnabled=false;
    let last:{x:number;y:number}|null=null;
    for(const p of stroke.points){
     const cx=p.x*outW,cy=p.y*outH;
     if(last&&Math.hypot(cx-last.x,cy-last.y)<block*.6)continue;
     last={x:cx,y:cy};
     const sx=clamp(cx-lineW/2,0,outW-1),sy=clamp(cy-lineW/2,0,outH-1);
     const sw=Math.min(lineW,outW-sx),sh=Math.min(lineW,outH-sy);
     if(sw<1||sh<1)continue;
     const tiny=document.createElement('canvas');
     tiny.width=Math.max(1,Math.round(sw/block));tiny.height=Math.max(1,Math.round(sh/block));
     tiny.getContext('2d')!.drawImage(canvas,sx,sy,sw,sh,0,0,tiny.width,tiny.height);
     ctx.drawImage(tiny,sx,sy,sw,sh);
    }
    ctx.restore();continue;
   }
   ctx.save();
   ctx.strokeStyle=stroke.color;ctx.lineWidth=lineW;ctx.lineCap='round';ctx.lineJoin='round';
   if(stroke.tool==='highlight'){ctx.globalAlpha=.38;ctx.globalCompositeOperation='multiply'}
   ctx.beginPath();
   stroke.points.forEach((p,index)=>{const x=p.x*outW,y=p.y*outH;if(index===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)});
   if(stroke.points.length===1)ctx.lineTo(stroke.points[0].x*outW+.01,stroke.points[0].y*outH+.01);
   ctx.stroke();ctx.restore();
  }
  /* 5) 贴纸 */
  for(const sticker of edits.stickers??[]){
   ctx.save();ctx.font=`${sticker.size*outW}px system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif`;
   ctx.fillStyle=sticker.color;ctx.textBaseline='middle';ctx.textAlign='center';
   ctx.fillText(sticker.content,sticker.x*outW,sticker.y*outH);ctx.restore();
  }
  /* 6) 文字 / 平铺水印 */
  if(edits.text){
   const fontPx=edits.font*outW;
   ctx.save();ctx.globalAlpha=edits.opacity;
   ctx.font=`${edits.textBold?'700 ':''}${fontPx}px system-ui,sans-serif`;
   ctx.fillStyle=edits.color;ctx.textBaseline='top';
   if(edits.textShadow){ctx.shadowColor='rgba(0,0,0,.5)';ctx.shadowBlur=fontPx*.12;ctx.shadowOffsetY=fontPx*.04}
   const drawLine=(value:string,x:number,y:number)=>{
    if(edits.textStroke){ctx.lineWidth=Math.max(1,fontPx*.09);ctx.strokeStyle=edits.color==='#ffffff'?'#172033':'#ffffff';ctx.strokeText(value,x,y)}
    ctx.fillText(value,x,y);
   };
   if(edits.tileWatermark){
    const stepX=Math.max(ctx.measureText(edits.text).width*1.7,fontPx*4),stepY=fontPx*3.4;
    ctx.translate(outW/2,outH/2);ctx.rotate(-Math.PI/6);ctx.translate(-outW/2,-outH/2);
    for(let y=-outH;y<outH*2;y+=stepY)for(let x=-outW;x<outW*2;x+=stepX)drawLine(edits.text,x,y);
   }else{
    edits.text.split('\n').forEach((line,index)=>drawLine(line,edits.textBox.x*outW,edits.textBox.y*outH+index*fontPx*1.25));
   }
   ctx.restore();
  }
  /* 7) 签名 */
  if(edits.signature){
   const stamp=await createImageBitmap(edits.signature);
   try{ctx.save();ctx.globalAlpha=edits.opacity;ctx.drawImage(stamp,edits.signatureBox.x*outW,edits.signatureBox.y*outH,edits.signatureBox.w*outW,edits.signatureBox.h*outH);ctx.restore()}finally{stamp.close?.()}
  }
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(Error('IMAGE_EXPORT_FAILED')),edits.mime,opts.quality??.92));
  return{blob,width:size.width,height:size.height};
 }finally{bitmap.close?.()}
}
