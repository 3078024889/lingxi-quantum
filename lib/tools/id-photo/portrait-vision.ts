"use client";

/**
 * 证件照人像分析：MediaPipe FaceLandmarker（468+虹膜关键点）+ Selfie Multiclass 分割。
 * 模型与 WASM 从 /media/id-photo-vision-* 动态加载（R2/CDN 长缓存），不进首屏包。
 * 输出结构化合格检测清单，而不是只抛一个笼统错误。
 */
const assets = "/media/id-photo-vision-0.10.32";
const modelTimeout = 90_000;
type Point = {x:number;y:number;z?:number};
type FaceResult = {faceLandmarks:Point[][];faceBlendshapes:{categories:{categoryName:string;score:number}[]}[]};
type Mask = {width:number;height:number;getAsFloat32Array():Float32Array};
type SegmentResult = {confidenceMasks?:Mask[]};
type VisionInput = ImageBitmap|HTMLCanvasElement;
type Vision = {
  FilesetResolver:{forVisionTasks(path:string):Promise<unknown>};
  FaceLandmarker:{createFromOptions(files:unknown,options:object):Promise<{detect(image:VisionInput):FaceResult}>};
  ImageSegmenter:{createFromOptions(files:unknown,options:object):Promise<{segment(image:VisionInput,callback:(result:SegmentResult)=>void):void}>};
};

export type CheckLevel="pass"|"warn"|"fail";
export type PhotoCheck={id:string;level:CheckLevel;labelZh:string;labelEn:string;hintZh:string;hintEn:string};
export type FaceAnalysis={
  x:number;eyeY:number;top:number;chin:number;width:number;height:number;
  faceCount:number;tiltDeg:number;yawScore:number;pitchScore:number;
  checks:PhotoCheck[];
};

async function model(name:string) {
  const response = await fetch(`${assets}/${name}`, {signal:AbortSignal.timeout(modelTimeout)});
  if (!response.ok) throw Error("ID_PHOTO_MODEL_UNAVAILABLE");
  return {modelAssetBuffer:new Uint8Array(await response.arrayBuffer()),delegate:"CPU"};
}
const vision = retryable(async () => {
  const runtime = await import(/* webpackIgnore: true */ `${assets}/vision_bundle.mjs`) as Vision;
  return {runtime,files:await runtime.FilesetResolver.forVisionTasks(`${assets}/wasm`)};
});
const faceDetector = retryable(async () => {
  const {runtime,files} = await vision();
  return runtime.FaceLandmarker.createFromOptions(files, {
    baseOptions:await model("face_landmarker.task"),runningMode:"IMAGE",numFaces:4,
    outputFaceBlendshapes:true,minFaceDetectionConfidence:.5,minFacePresenceConfidence:.55,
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
const check=(id:string,level:CheckLevel,labelZh:string,labelEn:string,hintZh="",hintEn=""):PhotoCheck=>({id,level,labelZh,labelEn,hintZh,hintEn});

/** 原图画质统计：清晰度（拉普拉斯方差）、亮度、左右光照差、眼镜反光。 */
function imageStats(image:ImageBitmap,face:{x:number;eyeY:number;width:number;height:number}) {
  const side=256,scale=side/Math.max(image.width,image.height);
  const canvas=document.createElement("canvas");
  canvas.width=Math.max(2,Math.round(image.width*scale));
  canvas.height=Math.max(2,Math.round(image.height*scale));
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  if(!ctx)return{sharpness:0,brightness:128,lightDiff:0,glare:0};
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const {data,width,height}=ctx.getImageData(0,0,canvas.width,canvas.height);
  const gray=new Float32Array(width*height);
  let sum=0;
  for(let i=0;i<gray.length;i++){gray[i]=.299*data[i*4]+.587*data[i*4+1]+.114*data[i*4+2];sum+=gray[i]}
  let lapSum=0,lapSq=0,lapN=0;
  for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
    const i=y*width+x,lap=4*gray[i]-gray[i-1]-gray[i+1]-gray[i-width]-gray[i+width];
    lapSum+=lap;lapSq+=lap*lap;lapN++;
  }
  const sharpness=lapN?lapSq/lapN-(lapSum/lapN)**2:0;
  // 人脸左右半区亮度差（侧光检测）与眼部区域高光占比（眼镜反光）
  const fx=face.x*scale,fy=face.eyeY*scale,fw=face.width*scale,fh=face.height*scale;
  let leftSum=0,leftN=0,rightSum=0,rightN=0,glareN=0,eyeN=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=y*width+x;
    if(Math.abs(x-fx)<fw*.42&&y>fy-fh*.45&&y<fy+fh*.55){
      if(x<fx){leftSum+=gray[i];leftN++}else{rightSum+=gray[i];rightN++}
    }
    if(Math.abs(x-fx)<fw*.34&&Math.abs(y-fy)<fh*.10){eyeN++;if(gray[i]>242)glareN++}
  }
  return{
    sharpness,brightness:sum/gray.length,
    lightDiff:leftN&&rightN?Math.abs(leftSum/leftN-rightSum/rightN):0,
    glare:eyeN?glareN/eyeN:0,
  };
}

export async function analyzeFace(image:ImageBitmap):Promise<FaceAnalysis> {
  const {faceLandmarks,faceBlendshapes} = (await faceDetector()).detect(inferenceImage(image,1024));
  const checks:PhotoCheck[]=[];
  if(faceLandmarks.length===0){
    checks.push(check("single-face","fail","未检测到人脸","No face detected","请上传单人正面照，脸部完整入镜、光线充足。","Upload a front-facing photo of one person with the full face in frame."));
    throw Object.assign(Error("ID_PHOTO_NO_FACE"),{checks});
  }
  checks.push(faceLandmarks.length===1
    ?check("single-face","pass","单人入镜","One person")
    :check("single-face","fail",`检测到 ${faceLandmarks.length} 张人脸`,`${faceLandmarks.length} faces detected`,"证件照只能有一人，请换单人照片，背景里不要有其他人。","ID photos allow one person only. Retake without other people in frame."));
  const landmarks = faceLandmarks[0].map(p=>({x:p.x*image.width,y:p.y*image.height,z:p.z??0}));
  const eyes = [landmarks[468],landmarks[473]].sort((a,b)=>a.x-b.x);
  const [left,right] = eyes;
  const between = {x:(left.x+right.x)/2,y:(left.y+right.y)/2};
  const spacing = Math.hypot(right.x-left.x,right.y-left.y);
  const nose = landmarks[1], forehead = landmarks[10], chin = landmarks[152];
  const faceWidth = Math.hypot(landmarks[454].x-landmarks[234].x,landmarks[454].y-landmarks[234].y);
  const faceHeight = chin.y-forehead.y;
  const tilt = Math.atan2(right.y-left.y,right.x-left.x);
  const tiltDeg=Math.abs(tilt*180/Math.PI);
  const noseOffset = ((nose.x-between.x)*Math.cos(tilt)+(nose.y-between.y)*Math.sin(tilt))/spacing;
  const noseHeight = (nose.y-between.y)/faceHeight;
  checks.push(tiltDeg<=4?check("roll","pass","头部端正","Head upright")
    :tiltDeg<=8?check("roll","warn",`头部略倾斜 ${tiltDeg.toFixed(0)}°`,`Head tilted ${tiltDeg.toFixed(0)}°`,"把头摆正、双肩放平再拍，效果更规范。","Straighten your head and level your shoulders."));
  if(tiltDeg>8)checks.push(check("roll","fail",`头部倾斜 ${tiltDeg.toFixed(0)}°`,`Head tilted ${tiltDeg.toFixed(0)}°`,"头歪得明显，请摆正头部平视镜头重拍。","Your head is visibly tilted. Hold it upright and retake."));
  checks.push(Math.abs(noseOffset)<=.12?check("yaw","pass","正脸朝向镜头","Facing the camera")
    :Math.abs(noseOffset)<=.20?check("yaw","warn","脸部略侧","Face slightly turned","把脸转正，正对镜头。","Turn your face straight to the camera.")
    :check("yaw","fail","脸部侧转明显","Face turned sideways","请正对镜头重拍，不要侧脸。","Face the camera directly and retake."));
  checks.push(noseHeight>=.14&&noseHeight<=.34?check("pitch","pass","平视镜头","Looking level")
    :check("pitch",noseHeight<.09||noseHeight>.39?"fail":"warn",noseHeight<.2?"略仰头":"略低头",noseHeight<.2?"Chin raised":"Head lowered","下巴放平、眼睛平视镜头。","Keep your chin level and look straight ahead."));
  const expressions = new Map(faceBlendshapes[0]?.categories.map(c=>[c.categoryName,c.score]));
  const blink=Math.max(expressions.get("eyeBlinkLeft")??0,expressions.get("eyeBlinkRight")??0);
  checks.push(blink<=.45?check("eyes-open","pass","双眼睁开","Eyes open")
    :check("eyes-open",blink>.65?"fail":"warn","眼睛疑似闭合或眯眼","Eyes may be closed","睁开双眼自然看镜头，不要眯眼。","Open both eyes and look at the camera."));
  const mouthGap = Math.abs(landmarks[14].y-landmarks[13].y)/faceHeight;
  const smile=Math.max(expressions.get("mouthSmileLeft")??0,expressions.get("mouthSmileRight")??0);
  checks.push(mouthGap<=.03&&smile<=.55?check("mouth","pass","嘴巴自然闭合","Mouth closed naturally")
    :check("mouth",mouthGap>.045?"fail":"warn","嘴巴张开或笑容明显","Mouth open or smiling","自然闭嘴、表情放松，不要露齿笑。","Close your mouth naturally without showing teeth."));
  checks.push(spacing>=35&&faceHeight>=75&&faceWidth>=65
    ?check("face-size","pass","人脸大小合适","Face size OK")
    :check("face-size","fail","人脸太小","Face too small","靠近镜头一些，保留完整头顶和双肩。","Move closer, keeping the full head and both shoulders in frame."));
  const stats=imageStats(image,{x:between.x,eyeY:between.y,width:faceWidth,height:faceHeight});
  checks.push(stats.sharpness>=90?check("sharpness","pass","照片清晰","Photo is sharp")
    :stats.sharpness>=35?check("sharpness","warn","照片略模糊","Photo slightly soft","擦净镜头、对焦脸部、光线充足时重拍更清晰。","Clean the lens and focus on the face in good light.")
    :check("sharpness","fail","照片模糊","Photo is blurry","请重新拍摄：对焦人脸、保持手稳、光线充足。","Retake with the face in focus and steady hands."));
  checks.push(stats.brightness>=70&&stats.brightness<=215?check("brightness","pass","曝光正常","Exposure OK")
    :check("brightness","warn",stats.brightness<70?"照片偏暗":"照片过曝",stats.brightness<70?"Photo too dark":"Photo overexposed","面对窗户或柔和光源，避免背光和强闪光。","Face soft window light; avoid backlight and harsh flash."));
  if(stats.lightDiff>26)checks.push(check("lighting","warn","左右脸光照不均","Uneven lighting","调整位置让光线均匀打在脸上，避免一侧阴影。","Move so light falls evenly on both sides of your face."));
  if(stats.glare>.10)checks.push(check("glasses-glare","warn","眼镜疑似反光","Possible glasses glare","微微低头或调整光源角度，必要时摘下眼镜。","Tilt slightly or change the light angle; remove glasses if needed."));
  return {x:between.x,eyeY:between.y,top:forehead.y,chin:chin.y,width:faceWidth,height:faceHeight,
    faceCount:faceLandmarks.length,tiltDeg,yawScore:noseOffset,pitchScore:noseHeight,checks};
}

/** 兼容旧调用：严格模式下不合格抛错。 */
export async function inspectFace(image:ImageBitmap) {
  const face=await analyzeFace(image);
  const fail=face.checks.find(c=>c.level==="fail");
  if(fail)throw Error(fail.id==="single-face"?"ID_PHOTO_SINGLE_FACE":fail.id==="face-size"?"ID_PHOTO_FACE_TOO_SMALL":fail.id==="eyes-open"||fail.id==="mouth"?"ID_PHOTO_EXPRESSION":"ID_PHOTO_FACE_FORWARD");
  return face;
}

export type PhotoFrame = {x:number;y:number;width:number;height:number};
const clamp = (x:number,min:number,max:number) => Math.min(max,Math.max(min,x));
const smooth = (value:number) => {const t=clamp((value-.2)/.65,0,1);return t*t*(3-2*t)};

export type MatteAnalysis={
  headTop:number;alphaAt:(x:number,y:number)=>number;checks:PhotoCheck[];
};

/**
 * 人像分割 + 遮挡检测：头发盖额头/眼睛、双耳被头发遮挡、头顶出画、杂物。
 * 不依赖裁剪框，抠图结果可缓存复用于任意底色/尺寸即时合成。
 */
export async function analyzeMatte(image:ImageBitmap,face:FaceAnalysis):Promise<MatteAnalysis> {
  const engine = await segmenter();
  let result:MatteAnalysis|undefined;
  engine.segment(inferenceImage(image,768),({confidenceMasks:masks})=>{
    if (!masks || masks.length!==6) throw Error("ID_PHOTO_MODEL_UNAVAILABLE");
    const {width,height}=masks[0];
    const [background,hair,body,skin,clothes,other] = masks.map(mask=>mask.getAsFloat32Array());
    const toX=(i:number)=>(i%width+.5)*image.width/width;
    const toY=(i:number)=>(Math.floor(i/width)+.5)*image.height/height;
    const hairSpan=new Uint16Array(height);
    for(let i=0;i<hair.length;i++)if(hair[i]>.55&&Math.abs(toX(i)-face.x)<face.width*.52)hairSpan[Math.floor(i/width)]++;
    const topRow=hairSpan.findIndex(count=>count>=Math.max(3,face.width/image.width*width*.10));
    const headTop=topRow<0?face.top:Math.min(face.top,topRow*image.height/height);
    const opacity=new Float32Array(width*height);
    let foreheadN=0,foreheadHair=0,eyeN=0,eyeHair=0,earLN=0,earLSkin=0,earRN=0,earRSkin=0,core=0,clear=0,accessories=0,person=0;
    for(let i=0;i<opacity.length;i++){
      const x=toX(i),y=toY(i);
      opacity[i]=smooth(hair[i]+body[i]+skin[i]+clothes[i]);
      if(opacity[i]>.5)person++;
      if(other[i]>.5&&Math.abs(x-face.x)<face.width*.9&&y<face.chin+face.height*.3)accessories++;
      // 额头区：眉上至发际线，头发占比高 = 刘海遮额头
      if(Math.abs(x-face.x)<face.width*.30&&y>face.top-face.height*.06&&y<face.eyeY-face.height*.22){foreheadN++;if(hair[i]>.5)foreheadHair++}
      // 眼睛横带：头发侵入 = 头发遮眼
      if(Math.abs(x-face.x)<face.width*.36&&Math.abs(y-face.eyeY)<face.height*.07){eyeN++;if(hair[i]>.5)eyeHair++}
      // 双耳区：脸宽边缘、眼下至下巴上，皮肤占比低 = 耳朵被头发盖住
      const earY=y>face.eyeY+face.height*.02&&y<face.chin-face.height*.18;
      if(earY&&x>face.x-face.width*.58&&x<face.x-face.width*.40){earLN++;if(skin[i]>.35)earLSkin++}
      if(earY&&x<face.x+face.width*.58&&x>face.x+face.width*.40){earRN++;if(skin[i]>.35)earRSkin++}
      if(Math.abs(x-face.x)<face.width*.26&&y>face.eyeY-face.height*.15&&y<face.chin-face.height*.12){
        core++;if(skin[i]+hair[i]>.60&&other[i]<.25)clear++;
      }
    }
    const checks:PhotoCheck[]=[];
    const foreheadRatio=foreheadN?foreheadHair/foreheadN:0;
    const eyeRatio=eyeN?eyeHair/eyeN:0;
    checks.push(eyeRatio>.18
      ?check("hair-eyes","fail","头发遮住眼睛区域","Hair covers the eyes","把头发拨到耳后、露出完整五官后重拍。","Tuck hair behind your ears so the full face is visible.")
      :foreheadRatio>.55
      ?check("hair-forehead","warn","刘海遮挡额头","Fringe covers the forehead","多数证件要求露额头，建议把刘海梳起或拨开。","Most ID rules require a visible forehead; sweep the fringe up.")
      :check("hair-forehead","pass","额头五官无遮挡","Face unobstructed"));
    const earL=earLN?earLSkin/earLN:1,earR=earRN?earRSkin/earRN:1;
    checks.push(earL>.18&&earR>.18?check("ears","pass","双耳可见","Both ears visible")
      :check("ears","warn","耳朵被头发遮挡","Ears covered by hair","把头发别到耳后，露出双耳更符合证件规范。","Tuck hair behind both ears for ID compliance."));
    checks.push(headTop>image.height*.012?check("head-top","pass","头顶完整入镜","Full head in frame")
      :check("head-top","fail","头顶贴边或被裁","Top of head cropped","退后一点或抬高镜头，头顶上方留出空隙。","Step back so there is space above your head."));
    if(core&&clear/core<.82)checks.push(check("face-clear","fail","面部有遮挡或杂物","Face obstructed","移开遮挡物，换干净背景重拍。","Remove obstructions and retake against a clean background."));
    if(person&&accessories/person>.06)checks.push(check("accessories","warn","画面有杂物或配饰","Objects or accessories detected","摘下帽子、耳机、大型首饰，移开背景杂物。","Remove hats, headphones and large jewelry."));
    const alphaAt=(x:number,y:number)=>{
      const fx=clamp(x*width/image.width-.5,0,width-1),fy=clamp(y*height/image.height-.5,0,height-1);
      const x0=Math.floor(fx),y0=Math.floor(fy),x1=Math.min(width-1,x0+1),y1=Math.min(height-1,y0+1);
      const dx=fx-x0,dy=fy-y0;
      return (opacity[y0*width+x0]*(1-dx)+opacity[y0*width+x1]*dx)*(1-dy)+
        (opacity[y1*width+x0]*(1-dx)+opacity[y1*width+x1]*dx)*dy;
    };
    result={headTop,alphaAt,checks};
  });
  if(!result)throw Error("ID_PHOTO_MATTE_REJECTED");
  return result;
}

/** 兼容旧调用。 */
export async function inspectMatte(image:ImageBitmap,face:FaceAnalysis,createFrame:(headTop:number)=>PhotoFrame) {
  const matte=await analyzeMatte(image,face);
  return {frame:createFrame(matte.headTop),alphaAt:matte.alphaAt};
}
