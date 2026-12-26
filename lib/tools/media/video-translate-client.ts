"use client";
import {fetchFile} from "@ffmpeg/util";
import {createFfmpegRuntime} from "@/lib/tools/media/runtime";
import {PRESERVE_VIDEO_FRAME_TIMING} from "./video-frame-timing";

export type TimedText={start:number;end:number;text:string};

const mp4Language:Record<string,string> = {
  zh:"zho",en:"eng",ja:"jpn",ko:"kor",fr:"fra",de:"deu",es:"spa",pt:"por",ar:"ara",
};

function formatSubtitleTime(sec:number,decimal:","|"."){
  const ms=Math.max(0,Math.round(sec*1000)),h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000),s=Math.floor(ms%60000/1000),x=ms%1000;
  return `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}${decimal}${String(x).padStart(3,"0")}`;
}
export function toSrtTimed(segments:TimedText[]){
 return segments.map((x,i)=>`${i+1}\n${formatSubtitleTime(x.start,",")} --> ${formatSubtitleTime(x.end,",")}\n${x.text}`).join("\n\n");
}
export function toVttTimed(segments:TimedText[]){
 const cues=segments.map(x=>`${formatSubtitleTime(x.start,".")} --> ${formatSubtitleTime(x.end,".")}\n${x.text}`);
 return "WEBVTT\n\n"+cues.join("\n\n");
}

function copyBytes(data:Uint8Array|string){
 const b=data instanceof Uint8Array?data:new TextEncoder().encode(String(data));
 const c=new Uint8Array(b.length);c.set(b);return c;
}

export async function concatMp3(blobs:Blob[],onProgress?:(p:number)=>void){
 if(blobs.length===1)return blobs[0];
 const ff=await createFfmpegRuntime(onProgress);
 try{
  const names:string[]=[];
  for(let i=0;i<blobs.length;i++){const n=`part-${i}.mp3`;names.push(n);await ff.writeFile(n,await fetchFile(blobs[i]))}
  const list=names.map(n=>`file '${n}'`).join("\n");
  await ff.writeFile("list.txt",new TextEncoder().encode(list));
  let code=await ff.exec(["-f","concat","-safe","0","-i","list.txt","-c","copy","joined.mp3"]);
  if(code!==0)code=await ff.exec(["-f","concat","-safe","0","-i","list.txt","-c:a","libmp3lame","-b:a","192k","joined.mp3"]);
  if(code!==0)throw new Error(`AUDIO_CONCAT_${code}`);
  const data=copyBytes(await ff.readFile("joined.mp3"));
  return new Blob([data.buffer],{type:"audio/mpeg"});
 }finally{try{ff.terminate()}catch{}}
}

export async function muxTranslatedVideo(input:{
 video:File;
 subtitles:string;
 language:string;
 duration:number;
 dubbedAudio?:Blob|null;
 onProgress?:(p:number)=>void;
}){
 const ff=await createFfmpegRuntime(input.onProgress);
 try{
  const language=mp4Language[input.language] || "und";
  const ext=input.video.name.split(".").pop()||"mp4",vin=`video.${ext}`,sin="translated.srt",out="translated.mp4";
  await ff.writeFile(vin,await fetchFile(input.video));
  await ff.writeFile(sin,new TextEncoder().encode(input.subtitles));
  if(input.dubbedAudio){
   if(!Number.isFinite(input.duration)||input.duration<=0)throw new Error("VIDEO_DURATION_UNAVAILABLE");
   const voice="dub-audio";
   await ff.writeFile(voice,await fetchFile(input.dubbedAudio));
   // The shipped WASM core can return -1 even when ffprobe writes a valid result.
   await ff.ffprobe(["-v","error","-show_entries","format=duration",
    "-of","default=noprint_wrappers=1:nokey=1","-o","voice-duration.txt",voice]);
   const voiceDuration=Number(await ff.readFile("voice-duration.txt","utf8").catch(()=>""));
   if(!Number.isFinite(voiceDuration)||voiceDuration<=0)throw new Error("DUB_AUDIO_DURATION_UNAVAILABLE");
   const audioFilters=["apad",`atrim=duration=${input.duration.toFixed(6)}`];
   if(voiceDuration>input.duration){
    // Chain modest tempo changes so all of the narration fits in the original video.
    const speed=voiceDuration/input.duration;
    const steps=Math.ceil(Math.log2(speed));
    const factor=Math.min(2,Math.ceil(Math.pow(speed,1/steps)*1e6)/1e6);
    audioFilters.unshift(...Array<string>(steps).fill(`atempo=${factor}`));
   }
   let code=await ff.exec([
    "-i",vin,"-i",voice,"-i",sin,
    "-map","0:v:0","-map","1:a:0","-map","2:0",
    "-c:v","copy","-c:a","aac","-b:a","192k","-c:s","mov_text",
    "-metadata:s:s:0",`language=${language}`,"-metadata:s:a:0",`language=${language}`,
    "-af",audioFilters.join(","),
    "-movflags","+faststart",out
   ]);
   if(code!==0)code=await ff.exec([
    "-i",vin,"-i",voice,"-i",sin,
    "-map","0:v:0","-map","1:a:0","-map","2:0",
    "-c:v","libx264","-preset","veryfast","-crf","20",...PRESERVE_VIDEO_FRAME_TIMING,
    "-c:a","aac","-b:a","192k","-c:s","mov_text",
    "-metadata:s:s:0",`language=${language}`,"-metadata:s:a:0",`language=${language}`,
    "-af",audioFilters.join(","),
    "-movflags","+faststart",out
   ]);
   if(code!==0)throw new Error(`VIDEO_TRANSLATE_MUX_${code}`);
  }else{
   let code=await ff.exec([
    "-i",vin,"-i",sin,
    "-map","0:v:0","-map","0:a?","-map","1:0",
    "-c:v","copy","-c:a","copy","-c:s","mov_text",
    "-metadata:s:s:0",`language=${language}`,
    "-movflags","+faststart",out
   ]);
   if(code!==0)code=await ff.exec([
    "-i",vin,"-i",sin,
    "-map","0:v:0","-map","0:a?","-map","1:0",
    "-c:v","libx264","-preset","veryfast","-crf","20",...PRESERVE_VIDEO_FRAME_TIMING,
    "-c:a","aac","-b:a","192k","-c:s","mov_text",
    "-metadata:s:s:0",`language=${language}`,
    "-movflags","+faststart",out
   ]);
   if(code!==0)throw new Error(`VIDEO_TRANSLATE_MUX_${code}`);
  }
  const data=copyBytes(await ff.readFile(out));
  if(!data.length)throw new Error("VIDEO_TRANSLATE_OUTPUT_EMPTY");
  return new Blob([data.buffer],{type:"video/mp4"});
 }finally{try{ff.terminate()}catch{}}
}
