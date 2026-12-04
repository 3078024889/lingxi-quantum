"use client";

import {presetPixels,type IdPhotoPreset} from "./presets";
import {inspectFace,inspectMatte,type PhotoFrame} from "./portrait-vision";

export type IdPhotoProcessOptions = {background:string;preset:IdPhotoPreset;zoom:number;offsetX:number;offsetY:number};
export type IdPhotoProcessResult = {blob:Blob;hdBlob:Blob;width:number;height:number;hdWidth:number;hdHeight:number};

const backgrounds:Record<string,[number,number,number]> = {
  white:[255,255,255],blue:[67,142,219],red:[217,54,62],gray:[229,231,235],
};

function cropFrame(image:ImageBitmap,face:Awaited<ReturnType<typeof inspectFace>>,headTop:number,options:IdPhotoProcessOptions,width:number,height:number):PhotoFrame {
  const aspect=width/height;
  const zoom=Math.max(.85,Math.min(1.8,options.zoom));
  const w=Math.max(face.width/.59,(face.chin-headTop)*aspect/.62)/zoom;
  const h=w/aspect;
  const x=face.x-w/2+options.offsetX*w*.16;
  const y=headTop-h*.065+options.offsetY*h*.16;
  if (x<0 || y < -h*.10 || x+w>image.width || y+h>image.height || headTop<image.height*.012 ||
    headTop-y<h*.035 || y+h-face.chin<h*.12 ||
    Math.abs(x+w/2-face.x)>w*.09 || face.width/w<.43 || face.width/w>.78) {
    throw Error("ID_PHOTO_FRAMING");
  }
  return {x,y,width:w,height:h};
}

function png(canvas:HTMLCanvasElement) {
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error("IMAGE_EXPORT_FAILED")),"image/png"));
}

function composite(
  pixels:ImageData,
  frame:PhotoFrame,
  alphaAt:(x:number,y:number)=>number,
  background:[number,number,number],
) {
  const {width,height,data}=pixels;
  const original=data.slice();
  const opacity=new Float32Array(width*height);
  for(let y=0;y<height;y++){
    for(let x=0;x<width;x++){
      const index=y*width+x;
      opacity[index]=original[index*4+3]===0?0:alphaAt(frame.x+(x+.5)*frame.width/width,frame.y+(y+.5)*frame.height/height);
    }
  }
  for(let y=0;y<height;y++){
    for(let x=0;x<width;x++){
      const index=y*width+x,offset=index*4;
      let alpha=opacity[index],oldBackground=-1;
      if(alpha>.04 && alpha<.97 && x>2 && x<width-3 && y>2 && y<height-3){
        // Refine the resampled mask only at the boundary, using the original photo as a guide.
        let weight=2,weightedAlpha=2*alpha;
        for(let oy=-2;oy<=2;oy+=2){
          for(let ox=-2;ox<=2;ox+=2){
            if(ox===0&&oy===0)continue;
            const neighbor=index+oy*width+ox, p=neighbor*4;
            const difference=Math.abs(original[offset]-original[p])+Math.abs(original[offset+1]-original[p+1])+Math.abs(original[offset+2]-original[p+2]);
            const similarity=1/(1+(difference/54)**2);
            weightedAlpha+=opacity[neighbor]*similarity;
            weight+=similarity;
          }
        }
        alpha=weightedAlpha/weight;
        const dx=opacity[index-2]-opacity[index+2],dy=opacity[index-width*2]-opacity[index+width*2];
        const length=Math.hypot(dx,dy);
        if(length>.025){
          for(let distance=3;distance<=18;distance+=3){
            const sx=Math.round(x+dx/length*distance),sy=Math.round(y+dy/length*distance);
            if(sx<0 || sy<0 || sx>=width || sy>=height)break;
            const neighbor=sy*width+sx;
            if(opacity[neighbor]<.04 && original[neighbor*4+3]===255){oldBackground=neighbor*4;break;}
          }
        }
      }
      const correction=.75*(1-alpha)*Math.min(1,alpha/.20);
      for(let c=0;c<3;c++){
        const source=original[offset+c];
        const recovered=oldBackground<0?source:Math.max(0,Math.min(255,source+(source-original[oldBackground+c])*correction));
        data[offset+c]=recovered*alpha+background[c]*(1-alpha);
      }
      data[offset+3]=255;
    }
  }
}

export async function processIdPhoto(file:File,options:IdPhotoProcessOptions):Promise<IdPhotoProcessResult> {
  const image=await createImageBitmap(file,{imageOrientation:"from-image"});
  try {
    if (Math.min(image.width,image.height)<600) throw Error("PHOTO_TOO_SMALL");
    const face=await inspectFace(image);
    const {width,height}=presetPixels(options.preset);
    const {frame,alphaAt}=await inspectMatte(image,face,headTop=>cropFrame(image,face,headTop,options,width,height));
    const canvas=document.createElement("canvas");
    const hdWidth=canvas.width=width*3, hdHeight=canvas.height=height*3;
    const context=canvas.getContext("2d",{willReadFrequently:true});
    if (!context) throw Error("IMAGE_EXPORT_FAILED");
    context.imageSmoothingQuality="high";
    context.drawImage(image,frame.x,frame.y,frame.width,frame.height,0,0,hdWidth,hdHeight);
    const pixels=context.getImageData(0,0,hdWidth,hdHeight);
    composite(pixels,frame,alphaAt,backgrounds[options.background]??backgrounds.white);
    context.putImageData(pixels,0,0);
    const hdBlob=await png(canvas);
    const preview=document.createElement("canvas");
    preview.width=width;preview.height=height;
    const previewContext=preview.getContext("2d");
    if (!previewContext) throw Error("IMAGE_EXPORT_FAILED");
    previewContext.imageSmoothingQuality="high";
    previewContext.drawImage(canvas,0,0,width,height);
    return {blob:await png(preview),hdBlob,width,height,hdWidth,hdHeight};
  } finally {
    image.close();
  }
}
