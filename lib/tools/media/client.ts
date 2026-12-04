"use client";
import{fetchFile}from"@ffmpeg/util";
import{createFfmpegRuntime}from"./runtime";

export async function extractCompactAudio(file:File,onProgress?:(p:number)=>void){
 const ff=await createFfmpegRuntime(onProgress);
 try{
  const ext=file.name.split(".").pop()||"bin",input=`input.${ext}`,output="speech.mp3";
  await ff.writeFile(input,await fetchFile(file));
  const code=await ff.exec(["-i",input,"-vn","-ac","1","-ar","16000","-b:a","32k",output]);
  if(code!==0)throw new Error(`AUDIO_EXTRACT_${code}`);
  const data=await ff.readFile(output),bytes=data instanceof Uint8Array?data:new TextEncoder().encode(String(data));
  const copy=new Uint8Array(bytes.byteLength);copy.set(bytes);
  return new File([copy.buffer],"speech.mp3",{type:"audio/mpeg"});
 }finally{try{ff.terminate()}catch{}}
}
