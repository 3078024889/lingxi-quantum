"use client";

import {presetPixels,type IdPhotoPreset} from "./presets";
import {analyzeFace,analyzeMatte,type FaceAnalysis,type PhotoCheck,type PhotoFrame} from "./portrait-vision";

export type IdPhotoProcessOptions={background:string;preset:IdPhotoPreset;zoom:number;offsetX:number;offsetY:number;beauty?:boolean};
export type IdPhotoProcessResult={blob:Blob;hdBlob:Blob;width:number;height:number;hdWidth:number;hdHeight:number;checks:PhotoCheck[]};
export type IdPhotoSession={
  image:ImageBitmap;face:FaceAnalysis;headTop:number;
  alphaAt:(x:number,y:number)=>number;checks:PhotoCheck[];dispose():void;
};

export const ID_PHOTO_BACKGROUNDS:Record<string,{rgb:[number,number,number];labelZh:string;labelEn:string}>={
  white:{rgb:[255,255,255],labelZh:"白底",labelEn:"White"},
  blue:{rgb:[67,142,219],labelZh:"蓝底",labelEn:"Blue"},
  deepBlue:{rgb:[38,84,160],labelZh:"深蓝底",labelEn:"Deep blue"},
  red:{rgb:[217,54,62],labelZh:"红底",labelEn:"Red"},
  gray:{rgb:[229,231,235],labelZh:"灰底",labelEn:"Gray"},
};

/**
 * 第一步（只做一次）：人脸分析 + 合格检测 + 人像抠图，全部浏览器端。
 * 之后换底色/尺寸/位置/美颜都是纯前端合成，即时预览，不再重新跑模型。
 */
export async function prepareIdPhoto(file:File):Promise<IdPhotoSession>{
  const image=await createImageBitmap(file,{imageOrientation:"from-image"});
  try{
    if(Math.min(image.width,image.height)<600)throw Error("PHOTO_TOO_SMALL");
    const face=await analyzeFace(image);
    const matte=await analyzeMatte(image,face);
    return{image,face,headTop:matte.headTop,alphaAt:matte.alphaAt,
      checks:[...face.checks,...matte.checks],dispose:()=>image.close()};
  }catch(error){image.close();throw error}
}

/**
 * 智能构图：按规格的头部占比与眼睛线定位，默认不再贴边。
 * zoom=1 为规范构图，用户滑杆在此基础上微调。
 */
export function smartFrame(session:IdPhotoSession,options:IdPhotoProcessOptions,width:number,height:number):PhotoFrame{
  const {image,face,headTop}=session;
  const aspect=width/height;
  const headHeight=face.chin-headTop;
  const [headMin,headMax]=options.preset.headRatio;
  const targetHead=(headMin+headMax)/2;
  const zoom=Math.max(.8,Math.min(1.8,options.zoom));
  let h=headHeight/(targetHead*zoom);
  let w=h*aspect;
  // 脸宽约束：人物不能太窄也不能溢出
  w=Math.max(w,face.width/.78);h=w/aspect;
  const eyeTargetY=h*options.preset.eyeLine;
  let x=face.x-w/2+options.offsetX*w*.16;
  let y=face.eyeY-eyeTargetY+options.offsetY*h*.16;
  // 夹紧到原图范围，优先保头顶与下巴
  x=Math.min(Math.max(x,0),Math.max(0,image.width-w));
  y=Math.min(Math.max(y,-h*.06),Math.max(-h*.06,image.height-h));
  if(w>image.width||h>image.height*1.06)throw Error("ID_PHOTO_FRAMING");
  return{x,y,width:w,height:h};
}

function toBlob(canvas:HTMLCanvasElement,type:"image/png"|"image/jpeg"){
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(
    blob=>blob?resolve(blob):reject(Error("IMAGE_EXPORT_FAILED")),type,type==="image/jpeg"?.94:undefined));
}

function composite(
  pixels:ImageData,frame:PhotoFrame,alphaAt:(x:number,y:number)=>number,
  background:[number,number,number],beauty:boolean,
){
  const{width,height,data}=pixels;
  const original=data.slice();
  const opacity=new Float32Array(width*height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const index=y*width+x;
    opacity[index]=original[index*4+3]===0?0:alphaAt(frame.x+(x+.5)*frame.width/width,frame.y+(y+.5)*frame.height/height);
  }
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const index=y*width+x,offset=index*4;
    let alpha=opacity[index],oldBackground=-1;
    if(alpha>.04&&alpha<.97&&x>2&&x<width-3&&y>2&&y<height-3){
      let weight=2,weightedAlpha=2*alpha;
      for(let oy=-2;oy<=2;oy+=2)for(let ox=-2;ox<=2;ox+=2){
        if(ox===0&&oy===0)continue;
        const neighbor=index+oy*width+ox,p=neighbor*4;
        const difference=Math.abs(original[offset]-original[p])+Math.abs(original[offset+1]-original[p+1])+Math.abs(original[offset+2]-original[p+2]);
        const similarity=1/(1+(difference/54)**2);
        weightedAlpha+=opacity[neighbor]*similarity;weight+=similarity;
      }
      alpha=weightedAlpha/weight;
      const dx=opacity[index-2]-opacity[index+2],dy=opacity[index-width*2]-opacity[index+width*2];
      const length=Math.hypot(dx,dy);
      if(length>.025)for(let distance=3;distance<=18;distance+=3){
        const sx=Math.round(x+dx/length*distance),sy=Math.round(y+dy/length*distance);
        if(sx<0||sy<0||sx>=width||sy>=height)break;
        const neighbor=sy*width+sx;
        if(opacity[neighbor]<.04&&original[neighbor*4+3]===255){oldBackground=neighbor*4;break}
      }
    }
    const correction=.75*(1-alpha)*Math.min(1,alpha/.20);
    for(let c=0;c<3;c++){
      const source=original[offset+c];
      let recovered=oldBackground<0?source:Math.max(0,Math.min(255,source+(source-original[oldBackground+c])*correction));
      if(beauty&&alpha>.6){
        // 轻美颜：肤色区向局部均值靠拢 + 轻提亮，不改变五官形状
        const skinLike=original[offset]>90&&original[offset]>original[offset+1]&&original[offset+1]>original[offset+2];
        if(skinLike){
          let sum=0,n=0;
          for(let oy=-2;oy<=2;oy+=2)for(let ox=-2;ox<=2;ox+=2){
            const nx=x+ox,ny=y+oy;
            if(nx<0||ny<0||nx>=width||ny>=height)continue;
            sum+=original[(ny*width+nx)*4+c];n++;
          }
          recovered=recovered*.62+(sum/Math.max(1,n))*.38;
          recovered=Math.min(255,recovered*1.045+3);
        }
      }
      data[offset+c]=recovered*alpha+background[c]*(1-alpha);
    }
    data[offset+3]=255;
  }
}

/** 即时合成任意规格/底色。scale=1 为标准像素，3 为高清导出。 */
export async function renderIdPhoto(
  session:IdPhotoSession,options:IdPhotoProcessOptions,
  scale=1,format:"image/png"|"image/jpeg"="image/png",
):Promise<{blob:Blob;width:number;height:number;canvas:HTMLCanvasElement}>{
  const{width,height}=presetPixels(options.preset);
  const frame=smartFrame(session,options,width,height);
  const outW=Math.round(width*scale),outH=Math.round(height*scale);
  const canvas=document.createElement("canvas");
  canvas.width=outW;canvas.height=outH;
  const context=canvas.getContext("2d",{willReadFrequently:true});
  if(!context)throw Error("IMAGE_EXPORT_FAILED");
  context.imageSmoothingQuality="high";
  context.drawImage(session.image,frame.x,frame.y,frame.width,frame.height,0,0,outW,outH);
  const pixels=context.getImageData(0,0,outW,outH);
  composite(pixels,frame,session.alphaAt,
    (ID_PHOTO_BACKGROUNDS[options.background]??ID_PHOTO_BACKGROUNDS.white).rgb,Boolean(options.beauty));
  context.putImageData(pixels,0,0);
  return{blob:await toBlob(canvas,format),width:outW,height:outH,canvas};
}

/** 打印排版：一版多张 + 裁切线，300dpi。 */
export async function renderPrintSheet(
  session:IdPhotoSession,options:IdPhotoProcessOptions,
  paper:{widthMm:number;heightMm:number},
):Promise<{blob:Blob;count:number;width:number;height:number}>{
  const dpi=300,mm=(v:number)=>Math.round(v/25.4*dpi);
  const paperW=mm(paper.widthMm),paperH=mm(paper.heightMm);
  const photo=await renderIdPhoto(session,options,1,"image/png");
  const pw=photo.width,ph=photo.height,gap=mm(3),margin=mm(5);
  const cols=Math.max(1,Math.floor((paperW-margin*2+gap)/(pw+gap)));
  const rows=Math.max(1,Math.floor((paperH-margin*2+gap)/(ph+gap)));
  const canvas=document.createElement("canvas");
  canvas.width=paperW;canvas.height=paperH;
  const context=canvas.getContext("2d");
  if(!context)throw Error("IMAGE_EXPORT_FAILED");
  context.fillStyle="#ffffff";context.fillRect(0,0,paperW,paperH);
  const startX=(paperW-(cols*pw+(cols-1)*gap))/2;
  const startY=(paperH-(rows*ph+(rows-1)*gap))/2;
  context.strokeStyle="rgba(120,130,145,.65)";context.lineWidth=1;
  context.setLineDash([6,5]);
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    const x=startX+c*(pw+gap),y=startY+r*(ph+gap);
    context.drawImage(photo.canvas,x,y);
    context.strokeRect(x-.5,y-.5,pw+1,ph+1);
  }
  return{blob:await toBlob(canvas,"image/jpeg"),count:cols*rows,width:paperW,height:paperH};
}

/** 兼容旧调用：一次完成准备+标准/高清两档。 */
export async function processIdPhoto(file:File,options:IdPhotoProcessOptions):Promise<IdPhotoProcessResult>{
  const session=await prepareIdPhoto(file);
  try{
    const standard=await renderIdPhoto(session,options,1);
    const hd=await renderIdPhoto(session,options,3);
    return{blob:standard.blob,hdBlob:hd.blob,width:standard.width,height:standard.height,
      hdWidth:hd.width,hdHeight:hd.height,checks:session.checks};
  }finally{session.dispose()}
}
