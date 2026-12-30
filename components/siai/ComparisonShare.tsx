"use client";

import {useState} from "react";

export function ComparisonShare({path,zh}:{path:string;zh:boolean}) {
 const [status,setStatus]=useState("");
 const [fallback,setFallback]=useState("");
 async function copy(){
  const url=new URL(path,location.origin).href;
  try{
   await navigator.clipboard.writeText(url);
   setStatus(zh?"对比链接已复制":"Comparison link copied");
   setFallback("");
  }catch{
   setStatus(zh?"请复制下方链接":"Copy the link below");
   setFallback(url);
  }
 }
 return <div className="siai-directory-share">
  <button className="siai-v3-button siai-v3-primary" type="button" onClick={copy}>{zh?"分享对比":"Share comparison"} ↗</button>
  <span role="status">{status}</span>
  {fallback&&<input aria-label={zh?"对比链接":"Comparison link"} value={fallback} readOnly onFocus={event=>event.target.select()}/>}
 </div>;
}
