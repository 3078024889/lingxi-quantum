"use client";

const assets = "/media/id-photo-vision-0.10.32";
const modelTimeout = 90_000;
type Point = {x:number;y:number};
type FaceResult = {faceLandmarks:Point[][];faceBlendshapes:{categories:{categoryName:string;score:number}[]}[]};
type Mask = {width:number;height:number;getAsFloat32Array():Float32Array};
type SegmentResult = {confidenceMasks?:Mask[]};
type VisionInput = ImageBitmap|HTMLCanvasElement;
type Vision = {
  FilesetResolver:{forVisionTasks(path:string):Promise<unknown>};
  FaceLandmarker:{createFromOptions(files:unknown,options:object):Promise<{detect(image:VisionInput):FaceResult}>};
  ImageSegmenter:{createFromOptions(files:unknown,options:object):Promise<{segment(image:VisionInput,callback:(result:SegmentResult)=>void):void}>};
};

async function model(name:string) {
  const response = await fetch(`${assets}/${name}`, {signal:AbortSignal.timeout(modelTimeout)});
  if (!response.ok) throw Error("ID_PHOTO_MODEL_UNAVAILABLE");
  return {modelAssetBuffer:new Uint8Array(await response.arrayBuffer()),delegate:"CPU"};
}

const vision = retryable(async () => {
  const url = `${assets}/vision_bundle.mjs`;
  const runtime = await import(/* webpackIgnore: true */ url) as Vision;
  return {runtime,files:await runtime.FilesetResolver.forVisionTasks(`${assets}/wasm`)};
});
const faceDetector = retryable(async () => {
  const {runtime,files} = await vision();
  return runtime.FaceLandmarker.createFromOptions(files, {
    baseOptions:await model("face_landmarker.task"),runningMode:"IMAGE",numFaces:3,
    outputFaceBlendshapes:true,minFaceDetectionConfidence:.55,minFacePresenceConfidence:.6,
  });
});
const segmenter = retryable(async () => {
  const {runtime,files} = await vision();
  return runtime.ImageSegmenter.createFromOptions(files, {
    baseOptions:await model("selfie_multiclass_256x256.tflite"),runningMode:"IMAGE",
    outputConfidenceMasks:true,outputCategoryMask:false,
  });
});

function retryable<T>(initialize:()=>Promise<T>) {
  let pending:Promise<T>|undefined;
  return () => pending ??= initialize().catch(error => {
    pending = undefined;
    throw new Error("ID_PHOTO_MODEL_UNAVAILABLE",{cause:error});
  });
}

function inferenceImage(image:ImageBitmap,maximumSide:number):VisionInput {
  const scale=maximumSide/Math.max(image.width,image.height);
  if(scale>=1)return image;
  const canvas=document.createElement("canvas");
  canvas.width=Math.max(1,Math.round(image.width*scale));
  canvas.height=Math.max(1,Math.round(image.height*scale));
  const context=canvas.getContext("2d");
  if(!context)throw Error("ID_PHOTO_MODEL_UNAVAILABLE");
  context.drawImage(image,0,0,canvas.width,canvas.height);
  return canvas;
}

export async function inspectFace(image:ImageBitmap) {
  const {faceLandmarks,faceBlendshapes} = (await faceDetector()).detect(inferenceImage(image,1024));
  if (faceLandmarks.length !== 1) throw Error("ID_PHOTO_SINGLE_FACE");
  const landmarks = faceLandmarks[0].map(p=>({x:p.x*image.width,y:p.y*image.height}));
  const eyes = [landmarks[468],landmarks[473]].sort((a,b)=>a.x-b.x);
  const [left,right] = eyes;
  const between = {x:(left.x+right.x)/2,y:(left.y+right.y)/2};
  const spacing = Math.hypot(right.x-left.x,right.y-left.y);
  const nose = landmarks[1], forehead = landmarks[10], chin = landmarks[152];
  const faceWidth = Math.hypot(landmarks[454].x-landmarks[234].x,landmarks[454].y-landmarks[234].y);
  const faceHeight = chin.y-forehead.y;
  const tilt = Math.atan2(right.y-left.y,right.x-left.x);
  const noseOffset = ((nose.x-between.x)*Math.cos(tilt)+(nose.y-between.y)*Math.sin(tilt))/spacing;
  const noseHeight = (nose.y-between.y)/faceHeight;
  if (spacing<35 || faceHeight<75 || faceWidth<65) throw Error("ID_PHOTO_FACE_TOO_SMALL");
  if (Math.abs(tilt)>.14 || Math.abs(noseOffset)>.20 || noseHeight<.09 || noseHeight>.39) throw Error("ID_PHOTO_FACE_FORWARD");
  const expressions = new Map(faceBlendshapes[0]?.categories.map(c=>[c.categoryName,c.score]));
  const mouthGap = Math.abs(landmarks[14].y-landmarks[13].y)/faceHeight;
  if (Math.max(expressions.get("eyeBlinkLeft")??0,expressions.get("eyeBlinkRight")??0)>.65 || mouthGap>.045) throw Error("ID_PHOTO_EXPRESSION");
  return {x:between.x,eyeY:between.y,top:forehead.y,chin:chin.y,width:faceWidth,height:faceHeight};
}

export type PhotoFrame = {x:number;y:number;width:number;height:number};
type Face = Awaited<ReturnType<typeof inspectFace>>;
const clamp = (x:number,min:number,max:number) => Math.min(max,Math.max(min,x));
const smooth = (value:number) => {
  const t = clamp((value-.2)/.65,0,1);
  return t*t*(3-2*t);
};

export async function inspectMatte(image:ImageBitmap, face:Face, createFrame:(headTop:number)=>PhotoFrame) {
  const engine = await segmenter();
  let opacity:Float32Array|undefined, frame:PhotoFrame|undefined, width = 0, height = 0;
  engine.segment(inferenceImage(image,768),({confidenceMasks:masks})=>{
    if (!masks || masks.length!==6) throw Error("ID_PHOTO_MODEL_UNAVAILABLE");
    ({width,height} = masks[0]);
    const [background,hair,body,skin,clothes,other] = masks.map(mask=>mask.getAsFloat32Array());
    const hairSpan=new Uint16Array(height);
    for(let i=0;i<hair.length;i++){
      const x=(i%width+.5)*image.width/width;
      if(hair[i]>.55 && Math.abs(x-face.x)<face.width*.52)hairSpan[Math.floor(i/width)]++;
    }
    const topRow=hairSpan.findIndex(count=>count>=Math.max(3,face.width/image.width*width*.10));
    const headTop=topRow<0?face.top:Math.min(face.top,topRow*image.height/height);
    const crop=frame=createFrame(headTop);
    opacity = new Float32Array(width*height);
    let area=0, accessories=0, core=0, clear=0, outside=0, edge=0;
    for (let i=0;i<opacity.length;i++){
      const x = (i%width+.5)*image.width/width, y = (Math.floor(i/width)+.5)*image.height/height;
      opacity[i] = smooth(hair[i]+body[i]+skin[i]+clothes[i]);
      if (x<crop.x || x>crop.x+crop.width || y<crop.y || y>crop.y+crop.height) continue;
      area++;
      if (other[i]>.50) accessories++;
      if (Math.abs(x-face.x)<face.width*.26 && y>face.eyeY-face.height*.15 && y<face.chin-face.height*.12){
        core++;
        if (skin[i]+hair[i]>.60 && other[i]<.25) clear++;
      }
      if (y<crop.y+crop.height*.035 || y<face.chin && Math.abs(x-crop.x-crop.width/2)>crop.width*.472){
        edge++;
        if (background[i]<.55 && opacity[i]>.55) outside++;
      }
    }
    if (!area || !core || clear/core<.82 || accessories/area>.018 || edge && outside/edge>.06) throw Error("ID_PHOTO_MATTE_REJECTED");
  });
  if (!opacity || !frame) throw Error("ID_PHOTO_MATTE_REJECTED");
  const data = opacity;
  const alphaAt = (x:number,y:number) => {
    const fx = clamp(x*width/image.width-.5,0,width-1), fy = clamp(y*height/image.height-.5,0,height-1);
    const x0=Math.floor(fx), y0=Math.floor(fy), x1=Math.min(width-1,x0+1), y1=Math.min(height-1,y0+1);
    const dx=fx-x0, dy=fy-y0;
    return (data[y0*width+x0]*(1-dx)+data[y0*width+x1]*dx)*(1-dy)+
      (data[y1*width+x0]*(1-dx)+data[y1*width+x1]*dx)*dy;
  };
  return {frame,alphaAt};
}
