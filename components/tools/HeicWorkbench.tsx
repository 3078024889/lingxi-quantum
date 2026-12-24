"use client";

import {useEffect,useMemo,useRef,useState} from "react";
import Link from "next/link";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import type {ToolResultFile} from "@/lib/tools/types";

/**
 * HEIC / HEIF → JPG · PNG · WebP, fully in-browser (heic2any = libheif WASM,
 * dynamically imported so the decoder only downloads when first used).
 * Verified against a real HEIC sample: libheif does NOT apply EXIF
 * orientation, so orientation is parsed from the source Exif block and
 * applied on canvas here. Re-encoding strips EXIF/GPS by default; keeping
 * EXIF re-injects the original APP1 block into JPEG output only.
 */

type OutFormat="jpg"|"png"|"webp";
type ItemStatus="pending"|"working"|"done"|"error";
type Item={file:File;status:ItemStatus;error?:string;result?:ToolResultFile;width?:number;height?:number;preview?:string};

const MAX_FILES=30,MAX_SIZE_MB=100;
const HEIF_BRANDS=new Set(["heic","heix","hevc","hevx","heim","heis","hevm","hevs","mif1","mif2","msf1","avif","avis"]);

async function sniffHeif(file:File):Promise<boolean>{
  try{
    const head=new Uint8Array(await file.slice(0,32).arrayBuffer());
    const ascii=(a:number,b:number)=>String.fromCharCode(...head.slice(a,b));
    if(ascii(4,8)!=="ftyp")return false;
    if(HEIF_BRANDS.has(ascii(8,12)))return true;
    for(let i=16;i+4<=head.length;i+=4)if(HEIF_BRANDS.has(ascii(i,i+4)))return true;
    return false;
  }catch{return false}
}

/** Locate the Exif block inside a HEIF file; returns TIFF bytes after "Exif\0\0". */
async function readExifBlock(file:File):Promise<Uint8Array|null>{
  try{
    const buf=new Uint8Array(await file.arrayBuffer());
    const needle=[0x45,0x78,0x69,0x66,0,0];
    outer:for(let i=0;i+6<buf.length&&i<4*1024*1024;i++){
      for(let j=0;j<6;j++)if(buf[i+j]!==needle[j])continue outer;
      const tiff=buf.slice(i+6);
      if(tiff.length>8&&((tiff[0]===0x49&&tiff[1]===0x49)||(tiff[0]===0x4d&&tiff[1]===0x4d)))return tiff;
    }
    return null;
  }catch{return null}
}

function exifOrientation(tiff:Uint8Array|null):number{
  if(!tiff||tiff.length<8)return 1;
  const le=tiff[0]===0x49;
  const u16=(o:number)=>le?tiff[o]|(tiff[o+1]<<8):(tiff[o]<<8)|tiff[o+1];
  const u32=(o:number)=>le?(tiff[o]|(tiff[o+1]<<8)|(tiff[o+2]<<16)|(tiff[o+3]<<24))>>>0:((tiff[o]<<24)|(tiff[o+1]<<16)|(tiff[o+2]<<8)|tiff[o+3])>>>0;
  try{
    const ifd=u32(4);if(ifd+2>tiff.length)return 1;
    const count=u16(ifd);
    for(let i=0;i<count;i++){
      const e=ifd+2+i*12;if(e+12>tiff.length)break;
      if(u16(e)===0x0112){const v=u16(e+8);return v>=1&&v<=8?v:1}
    }
  }catch{/* fall through */}
  return 1;
}

/** Insert an APP1 Exif segment right after the JPEG SOI marker. */
async function jpegWithExif(jpeg:Blob,tiff:Uint8Array):Promise<Blob>{
  const data=new Uint8Array(await jpeg.arrayBuffer());
  if(data.length<2||data[0]!==0xff||data[1]!==0xd8)return jpeg;
  const payload=6+tiff.length; // "Exif\0\0" + TIFF
  if(payload+2>0xffff)return jpeg;
  const seg=new Uint8Array(4+payload);
  seg[0]=0xff;seg[1]=0xe1;seg[2]=(payload+2)>>8;seg[3]=(payload+2)&0xff;
  seg.set([0x45,0x78,0x69,0x66,0,0],4);seg.set(tiff,10);
  // Orientation was already applied to pixels; reset tag to 1 to avoid double rotation.
  const t=seg.subarray(10);
  const le=t[0]===0x49;
  const u16=(o:number)=>le?t[o]|(t[o+1]<<8):(t[o]<<8)|t[o+1];
  const u32=(o:number)=>le?(t[o]|(t[o+1]<<8)|(t[o+2]<<16)|(t[o+3]<<24))>>>0:((t[o]<<24)|(t[o+1]<<16)|(t[o+2]<<8)|t[o+3])>>>0;
  try{
    const ifd=u32(4),count=u16(ifd);
    for(let i=0;i<count;i++){const e=ifd+2+i*12;if(e+12<=t.length&&u16(e)===0x0112){t[e+8]=le?1:0;t[e+9]=le?0:1}}
  }catch{/* keep original */}
  return new Blob([data.slice(0,2),seg,data.slice(2)],{type:"image/jpeg"});
}

function canvasBlob(canvas:HTMLCanvasElement,type:string,quality:number):Promise<Blob>{
  return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("ENCODE_FAILED")),type,quality));
}

export default function HeicWorkbench(){
  const{lang}=useLingxiLang();const zh=lang==="zh";
  const t=(z:string,e:string)=>zh?z:e;
  const[files,setFiles]=useState<File[]>([]);
  const[items,setItems]=useState<Item[]>([]);
  const[busy,setBusy]=useState(false);
  const[format,setFormat]=useState<OutFormat>("jpg");
  const[quality,setQuality]=useState(92);
  const[keepExif,setKeepExif]=useState(false);
  const[autoRotate,setAutoRotate]=useState(true);
  const[scale,setScale]=useState(100);
  const cancelRef=useRef(false);
  const previewsRef=useRef<string[]>([]);

  useEffect(()=>()=>{previewsRef.current.forEach(u=>URL.revokeObjectURL(u))},[]);
  const results=useMemo(()=>items.flatMap(i=>i.result?[i.result]:[]),[items]);
  const doneCount=items.filter(i=>i.status==="done").length;
  const errorCount=items.filter(i=>i.status==="error").length;
  const total=useMemo(()=>results.reduce((n,r)=>n+r.size,0),[results]);

  function choose(next:File[]){
    setFiles(next);
    setItems(next.map(file=>({file,status:"pending" as ItemStatus})));
  }

  async function convertOne(file:File,usedNames:Set<string>):Promise<Item>{
    if(!(await sniffHeif(file))){
      return{file,status:"error",error:t("这不是 HEIC/HEIF 文件（文件头不匹配）。普通图片请用图片格式转换工具。","Not a HEIC/HEIF file (header mismatch). Use the image format converter for regular images.")};
    }
    const heic2any=(await import("heic2any")).default;
    let decoded:Blob;
    try{
      const r=await heic2any({blob:file,toType:"image/png"});
      decoded=(Array.isArray(r)?r[0]:r) as Blob;
    }catch{
      return{file,status:"error",error:t("解码失败：文件可能已损坏，或是受 DRM/特殊编码保护的 HEIF。请在 iPhone 相册里重新导出原图再试。","Decoding failed: the file may be corrupted or use a protected HEIF variant. Re-export the original from iPhone Photos and retry.")};
    }
    const exif=await readExifBlock(file);
    const orientation=autoRotate?exifOrientation(exif):1;
    const bitmap=await createImageBitmap(decoded);
    const swap=orientation>=5&&orientation<=8;
    const ratio=scale/100;
    const w=Math.max(1,Math.round((swap?bitmap.height:bitmap.width)*ratio));
    const h=Math.max(1,Math.round((swap?bitmap.width:bitmap.height)*ratio));
    const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext("2d");if(!ctx)throw new Error("CANVAS");
    if(format==="jpg"){ctx.fillStyle="#fff";ctx.fillRect(0,0,w,h)}
    ctx.translate(w/2,h/2);ctx.scale(ratio,ratio);
    switch(orientation){
      case 2:ctx.scale(-1,1);break;
      case 3:ctx.rotate(Math.PI);break;
      case 4:ctx.scale(1,-1);break;
      case 5:ctx.rotate(Math.PI/2);ctx.scale(1,-1);break;
      case 6:ctx.rotate(Math.PI/2);break;
      case 7:ctx.rotate(-Math.PI/2);ctx.scale(1,-1);break;
      case 8:ctx.rotate(-Math.PI/2);break;
    }
    ctx.drawImage(bitmap,-bitmap.width/2,-bitmap.height/2);
    bitmap.close();
    const mime=format==="jpg"?"image/jpeg":format==="png"?"image/png":"image/webp";
    let blob=await canvasBlob(canvas,mime,quality/100);
    if(blob.type!==mime&&format==="webp"){
      return{file,status:"error",error:t("当前浏览器不支持编码 WebP，请改选 JPG 或 PNG。","This browser cannot encode WebP. Choose JPG or PNG instead.")};
    }
    if(keepExif&&format==="jpg"&&exif)blob=await jpegWithExif(blob,exif);
    const base=file.name.replace(/\.(heic|heif)$/i,"")||"photo";
    let name=`${base}-converted.${format}`;
    for(let n=2;usedNames.has(name.toLowerCase());n++)name=`${base}-converted-${n}.${format}`;
    usedNames.add(name.toLowerCase());
    const preview=URL.createObjectURL(blob);previewsRef.current.push(preview);
    return{file,status:"done",result:{name,blob,mime,size:blob.size},width:w,height:h,preview};
  }

  async function run(onlyFailed=false){
    if(busy||!files.length)return;
    cancelRef.current=false;setBusy(true);
    const queue=items.map((item,index)=>({item,index})).filter(({item})=>onlyFailed?item.status==="error":item.status!=="done");
    const usedNames=new Set(results.map(r=>r.name.toLowerCase()));
    for(const{index}of queue){
      if(cancelRef.current)break;
      setItems(prev=>prev.map((it,i)=>i===index?{...it,status:"working",error:undefined}:it));
      try{
        const done=await convertOne(files[index],usedNames);
        setItems(prev=>prev.map((it,i)=>i===index?done:it));
      }catch{
        setItems(prev=>prev.map((it,i)=>i===index?{...it,status:"error",error:t("转换没有完成，请重试这一张；大图可先缩小尺寸再转。","Conversion did not finish. Retry this photo, or reduce the output size for very large images.")}:it));
      }
    }
    setBusy(false);
  }

  const btn="rounded-xl border border-[var(--lx-line)] px-3 py-1.5 text-sm";
  const btnOn="rounded-xl border border-[var(--lx-ink)] bg-[var(--lx-ink)] px-3 py-1.5 text-sm text-[var(--lx-bg)]";

  return <div className="space-y-4">
    <div className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-4 text-sm leading-6 text-[var(--lx-muted)]">
      <p><strong className="text-[var(--lx-ink)]">{t("只收 HEIC / HEIF，浏览器本地解码，照片不上传。","HEIC / HEIF only — decoded locally in your browser, photos are never uploaded.")}</strong>
      {t(` 单张上限 ${MAX_SIZE_MB}MB，最多 ${MAX_FILES} 张批量转换。` ,` Up to ${MAX_SIZE_MB}MB each, ${MAX_FILES} photos per batch.`)}</p>
      <p className="mt-1">{t("免费规则：每个工具每账户每 IP 免费 1 次（管理员每天每工具 10 次）；超出后购买全场工具包更划算，7 天 ¥29 / 30 天 ¥99 全场不限次。","Free rule: 1 free use per tool per account per IP (admins 10/day per tool). Beyond that, an all-tools pass is better value: 7 days ¥29 / 30 days ¥99, unlimited.")}{" "}
      <Link className="font-semibold text-[var(--lx-ink)] underline underline-offset-4" href="/tools/pass">{t("查看工具包","View passes")}</Link></p>
      <p className="mt-1">{t("不是 HEIC？","Not HEIC?")}{" "}
      <Link className="font-semibold text-[var(--lx-ink)] underline underline-offset-4" href="/tools/jpg-to-png">{t("去图片格式转换","Use the image format converter")}</Link></p>
    </div>

    <FileDropzone accept=".heic,.heif,image/heic,image/heif" multiple append maxFiles={MAX_FILES} maxSizeMB={MAX_SIZE_MB} files={files} onChange={choose} disabled={busy} kind="image"/>

    <fieldset className="space-y-3 rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-4" disabled={busy}>
      <legend className="px-1 text-sm font-semibold text-[var(--lx-ink)]">{t("转换设置","Settings")}</legend>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-[var(--lx-muted)]">{t("输出格式","Format")}</span>
        {(["jpg","png","webp"] as OutFormat[]).map(f=>
          <button key={f} type="button" aria-pressed={format===f} className={format===f?btnOn:btn} onClick={()=>setFormat(f)}>{f.toUpperCase()}</button>)}
        <span className="text-xs text-[var(--lx-faint)]">{t("JPG 兼容最好；PNG 无损但文件大；WebP 体积最小。","JPG is most compatible; PNG is lossless but large; WebP is smallest.")}</span>
      </div>
      <label className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-[var(--lx-muted)]">{t("画质","Quality")} {format==="png"?t("（PNG 无损，不适用）","(lossless PNG)"):`${quality}%`}</span>
        <input type="range" min={50} max={100} step={1} value={quality} disabled={format==="png"} onChange={e=>setQuality(Number(e.target.value))} className="w-48"/>
        <span className="text-xs text-[var(--lx-faint)]">{t("92% 接近原图观感；发微信/报名可用 85%。","92% looks near-original; 85% suits sharing and forms.")}</span>
      </label>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-[var(--lx-muted)]">{t("尺寸","Size")}</span>
        {[100,75,50,25].map(s=>
          <button key={s} type="button" aria-pressed={scale===s} className={scale===s?btnOn:btn} onClick={()=>setScale(s)}>{s===100?t("原尺寸","Original"):`${s}%`}</button>)}
      </div>
      <label className="flex items-start gap-2 text-sm leading-6">
        <input type="checkbox" checked={autoRotate} onChange={e=>setAutoRotate(e.target.checked)} className="mt-1"/>
        <span>{t("按拍摄方向自动旋转（读取 EXIF 方向，竖拍照片不会横躺）","Auto-rotate by EXIF orientation (portrait shots stay upright)")}</span>
      </label>
      <label className="flex items-start gap-2 text-sm leading-6">
        <input type="checkbox" checked={keepExif} onChange={e=>setKeepExif(e.target.checked)} className="mt-1"/>
        <span>{t("保留拍摄信息 EXIF（默认清除：重编码会去掉定位、设备等隐私信息；保留仅对 JPG 生效，且含定位时请谨慎分享）","Keep EXIF (default: stripped — re-encoding removes location/device data; keeping applies to JPG only, share carefully if location is present)")}</span>
      </label>
    </fieldset>

    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={()=>void run()} disabled={!files.length||busy}
        className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm font-medium text-[var(--lx-bg)] disabled:opacity-40">
        {busy?t(`正在转换 ${doneCount+errorCount}/${items.length}…`,`Converting ${doneCount+errorCount}/${items.length}…`):files.length>1?t(`批量转换 ${files.length} 张`,`Convert ${files.length} photos`):t(`转换成 ${format.toUpperCase()}`,`Convert to ${format.toUpperCase()}`)}
      </button>
      {busy&&<button type="button" className={btn} onClick={()=>{cancelRef.current=true}}>{t("停止","Stop")}</button>}
      {!busy&&errorCount>0&&<button type="button" className={btn} onClick={()=>void run(true)}>{t(`重试失败的 ${errorCount} 张`,`Retry ${errorCount} failed`)}</button>}
      {!!items.length&&<span className="text-sm text-[var(--lx-muted)]">{t(`完成 ${doneCount} · 失败 ${errorCount} · 共 ${items.length}`,`Done ${doneCount} · Failed ${errorCount} · Total ${items.length}`)}</span>}
    </div>
    {busy&&<div className="h-2 overflow-hidden rounded-full bg-[var(--lx-soft)]" role="progressbar" aria-valuenow={doneCount+errorCount} aria-valuemax={items.length}>
      <div className="h-full bg-[var(--lx-ink)] transition-all" style={{width:`${items.length?((doneCount+errorCount)/items.length)*100:0}%`}}/></div>}

    {!!items.length&&<ul className="space-y-2">
      {items.map((item,i)=><li key={`${item.file.name}-${item.file.size}-${i}`} className="flex items-center gap-3 rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-3 text-sm">
        {item.preview
          ?<img src={item.preview} alt={item.result?.name||item.file.name} className="h-14 w-14 shrink-0 rounded-lg object-cover"/>
          :<span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-[var(--lx-soft)] text-xs text-[var(--lx-faint)]">HEIC</span>}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[var(--lx-ink)]">{item.file.name} · {(item.file.size/1024/1024).toFixed(2)} MB</span>
          <span className="block text-xs leading-5 text-[var(--lx-muted)]">
            {item.status==="pending"&&t("等待转换","Waiting")}
            {item.status==="working"&&t("正在本地解码…","Decoding locally…")}
            {item.status==="done"&&item.result&&`${item.result.name} · ${item.width}×${item.height} · ${(item.result.size/1024).toFixed(0)} KB`}
            {item.status==="error"&&<span className="text-[var(--lx-danger)]">{item.error}</span>}
          </span>
        </span>
      </li>)}
    </ul>}

    {!!results.length&&<ResultPanel files={results}
      messageZh={`已转换 ${results.length} 张${errorCount?`，${errorCount} 张失败可重试`:""}。多张结果可打包 ZIP 一次下载。`}
      messageEn={`Converted ${results.length} photo(s)${errorCount?`, ${errorCount} failed and can be retried`:""}. Download all as one ZIP.`}
      details={{files:results.length,resultKB:Number((total/1024).toFixed(1))}} sourceSlug="heic-to-jpg"/>}

    <details className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-4 text-sm leading-6 text-[var(--lx-muted)]">
      <summary className="cursor-pointer font-semibold text-[var(--lx-ink)]">{t("iPhone 用户：HEIC 照片怎么导出来？","iPhone: how to get HEIC files out")}</summary>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>{t("相册选中照片 → 分享 → 存储到「文件」，得到 .heic 原图；或用数据线在电脑上从 DCIM 文件夹拷贝。","In Photos, Share → Save to Files to keep the .heic original, or copy from DCIM via cable.")}</li>
        <li>{t("微信发送原图容易被压缩或转格式，重要照片请用「文件」方式传输。","WeChat often recompresses images; send important photos as files.")}</li>
        <li>{t("不想再产生 HEIC：设置 → 相机 → 格式 → 选择「兼容性最佳」，之后拍摄直接存 JPG（文件更大）。","To stop creating HEIC: Settings → Camera → Formats → Most Compatible (future shots save as JPG, larger files).")}</li>
        <li>{t("实况照片的 .heic 只含静态帧；连拍与人像景深数据转换后不保留。","Live Photo .heic holds the still frame only; burst/depth data is not kept after conversion.")}</li>
      </ol>
    </details>
  </div>;
}
