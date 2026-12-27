"use client";
import {useEffect,useRef,useState} from "react";
import {ORIGINALS_TOOLS,originalsUsageSlug,type OriginalsTool} from "@/lib/tools/originals/catalog";
import {claimToolStart,ToolAccessError,toolAccessMessage} from "@/lib/tools/commerce/tool-start-client";
import {runOriginalsJob} from "@/lib/tools/originals/local-job";
import {cleanLocalName,verifyFileBatch} from "@/lib/tools/originals/file-policy";
import {validateRecipe,type Recipe,type RecipeStep} from "@/lib/tools/originals/recipe-contract";
import {DELIVERY_RULES_VERSION,type DeliveryFileReport} from "@/lib/tools/originals/delivery-inspection";
import type {scanAssets} from "@/lib/tools/originals/asset-scan";
import {eraseOriginalsHistory,listOriginalsHistory,listSnapshots,recordOriginalsJob,removeSnapshot,writeSnapshot,type LocalRecord,type Snapshot} from "@/lib/tools/originals/local-storage";
import {createToolHandoff} from "@/lib/tools/workspace/handoff";
import {useIncomingToolFiles} from "@/lib/tools/workspace/use-incoming-tool-files";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import ToolWorkspaceFrame from "./ToolWorkspaceFrame";
import {OriginalsIcon} from "./OriginalsCards";
import styles from "./Originals.module.css";
import OriginalsFilePreview from "./OriginalsFilePreview";

const mb=1024*1024;
const box="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-4";
const button="rounded-xl border border-[var(--lx-line)] px-4 py-2 text-sm disabled:opacity-50";
const primary=button+" bg-violet-700 text-white";
const checks:Record<string,string>={"file-size":"文件大小","signature":"文件格式签名","pdf-parse":"PDF 结构","pages":"PDF 页数","pdf-properties":"文档元数据","embedded-files":"PDF 内嵌附件","linked-annotations":"PDF 链接标注","empty-content-pages":"无内容流页面","shared-content-pages":"共享内容流页面","image-size":"图片尺寸","image-exif":"EXIF 元数据","image-gps":"EXIF 位置标记","format-structure":"内部结构"};
const statuses={pass:"通过",review:"待核对",fail:"不通过",unchecked:"未检测"};
const errorLabels:Record<string,string>={
 IMAGE_TARGET_UNREACHABLE:"在当前尺寸和格式下无法达到体积上限。可减小尺寸、提高体积上限，或改用 JPG / WebP。",
 INPUT_FORMAT_MISMATCH:"所选文件与处理步骤要求的格式不符。请选择对应文件或调整工作流。",
 STEP_FORMAT_INCOMPATIBLE:"两个步骤的输入与输出格式不匹配，请调整步骤顺序。",
 JOB_CANCELLED:"任务已取消，可重新运行。",
 JOB_TIMED_OUT:"任务超时，请减少文件数或输出尺寸后重试。",
 SNAPSHOT_LIMIT:"快照已达本机工作区上限。",
 SNAPSHOT_HAS_CHILDREN:"这个版本还有后续分支，请先删除分支末端的快照。",
};

const example:Recipe={version:1,steps:[
  {id:"fit",operation:"image-fit",from:["input"],width:800,height:800,mime:"image/webp",mode:"contain"},
  {id:"bundle",operation:"zip",from:["fit"]},
],output:"bundle"};
const pdfExample:Recipe={version:1,steps:[
  {id:"merge",operation:"pdf-merge",from:["input"]},
  {id:"clean",operation:"pdf-metadata",from:["merge"]},
],output:"clean"};
const standardSizes=[["方形",1080,1080],["竖屏",1080,1920],["横屏",1920,1080]] as const;
const operations:Record<RecipeStep["operation"],string>={"image-fit":"图片尺寸及格式","pdf-merge":"PDF 合并","pdf-metadata":"PDF 元数据清理","rename":"批量重命名","zip":"ZIP 打包"};

function saveLocal(file:Blob,name:string){
 const url=URL.createObjectURL(file),link=document.createElement("a");
 link.href=url;link.download=cleanLocalName(name);document.body.appendChild(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function jsonFile(data:unknown,name:string){saveLocal(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),name);}

export default function OriginalsWorkbench({tool,initialLimitMiB}:{tool:OriginalsTool;initialLimitMiB:number}){
 const entry=ORIGINALS_TOOLS[tool];
 const {lang}=useLingxiLang();
 const [files,setFiles]=useState<File[]>([]),[error,setError]=useState(""),[busy,setBusy]=useState(false),[progress,setProgress]=useState("");
 const [results,setResults]=useState<File[]>([]),[delivery,setDelivery]=useState<{files:DeliveryFileReport[];byteLimit:number;limitMiB:number;time:string}|null>(null);
 const [assets,setAssets]=useState<Awaited<ReturnType<typeof scanAssets>>|null>(null);
 const [snapshots,setSnapshots]=useState<Snapshot[]>([]),[parent,setParent]=useState("");
 const [history,setHistory]=useState<LocalRecord[]>([]);
 const [recipe,setRecipe]=useState(example);
 const [recipeSaved,setRecipeSaved]=useState(false);
 const [limit,setLimit]=useState(initialLimitMiB);
 const [hydrated,setHydrated]=useState(false);
 const [sizes,setSizes]=useState<number[]>([0,1,2]);
 const [mode,setMode]=useState<"contain"|"cover">("contain");
 const [mime,setMime]=useState<"image/jpeg"|"image/png"|"image/webp">("image/jpeg");
 const [quality,setQuality]=useState(.85);
 const [maxKiB,setMaxKiB]=useState(0);
 const [background,setBackground]=useState("#ffffff");
 const [customWidth,setCustomWidth]=useState(800),[customHeight,setCustomHeight]=useState(800);
 const availableSizes=[...standardSizes,["自定义",customWidth,customHeight] as const];
 const [focalX,setFocalX]=useState(.5),[focalY,setFocalY]=useState(.5);
 const [compareId,setCompareId]=useState("");
 const [rightVersion,setRightVersion]=useState("");
 const [previewPage,setPreviewPage]=useState(1);
 const [assetView,setAssetView]=useState<"all"|"duplicates"|"similar"|"related">("all");
 const [assetYear,setAssetYear]=useState<number|null>(null);
 const active=useRef<AbortController|null>(null);
 const usageRequest=useRef<string|null>(null);
 const [accessError,setAccessError]=useState("");

 useEffect(()=>{
   setHydrated(true);
   listSnapshots().then(setSnapshots).catch(()=>{});
   listOriginalsHistory().then(setHistory).catch(()=>{});
   try{setRecipeSaved(Boolean(localStorage.getItem("lingxifield-originals-recipe")));}catch{}
   return ()=>active.current?.abort();
 },[]);
 function select(input:File[]){
   try{
     verifyFileBatch(input);setFiles(input);setResults([]);setDelivery(null);setAssets(null);setAssetYear(null);setAssetView("all");setError("");
     usageRequest.current=null;setAccessError("");
   }catch(e){setError(e instanceof Error?e.message:"FILE_INVALID");}
 }
 useIncomingToolFiles(select);
 function changeStep(index:number,diff:Partial<RecipeStep>){
   setRecipe(old=>({...old,steps:old.steps.map((step,i)=>i===index?{...step,...diff}:step)}));
 }
 function replaceSteps(steps:RecipeStep[]){
   setRecipe({version:1,steps:steps.map((step,index)=>({...step,from:[steps[index-1]?.id||"input"]})),output:steps.at(-1)?.id||""});
 }
 async function execute(){
   if(active.current||!files.length)return;
   const controller=new AbortController();
   active.current=controller;setBusy(true);setError("");setAccessError("");setProgress("");setResults([]);
   const started=Date.now();
   let outputBytes=0, failure:null|string=null;
   const update=(a:number,b:number)=>setProgress(a+" / "+b);
   let claimed=false;
   try{
     const selectedRecipe=tool==="fusion"?validateRecipe(recipe):null;
     usageRequest.current??=crypto.randomUUID();
     await claimToolStart(originalsUsageSlug(tool),1,usageRequest.current);
     claimed=true;
     controller.signal.throwIfAborted();
     if(tool==="inspector"){
       const byteLimit=Math.round(limit*mb);
       const result=await runOriginalsJob<DeliveryFileReport[]>({operation:"delivery",files,byteLimit},controller.signal,update);
       setDelivery({files:result,byteLimit,limitMiB:limit,time:new Date().toISOString()});
     }else if(tool==="archaeology"){
       setAssets(await runOriginalsJob<Awaited<ReturnType<typeof scanAssets>>>({operation:"assets",files},controller.signal,update));
     }else if(tool==="time-machine"){
       const file=files[0];
       const {sha256}=await runOriginalsJob<{sha256:string}>({operation:"identify",file},controller.signal,update);
       const snapshot={id:crypto.randomUUID(),parent:parent||null,name:file.name,time:Date.now(),sha256,file};
       await writeSnapshot(snapshot);
       setParent(snapshot.id);setSnapshots(await listSnapshots());outputBytes=file.size;
       setRightVersion(snapshot.id);
     }else{
       let task:Recipe=selectedRecipe??recipe;
       if(tool==="universal-fit"){
         const fit:RecipeStep[]=sizes.map(index=>{
           const [,width,height]=availableSizes[index];
           return {id:"fit-"+index,operation:"image-fit",from:["input"],width,height,mode,mime,quality,focalX,focalY,background,...(maxKiB>0?{maxBytes:maxKiB*1024}:{})};
         });
         task={version:1,steps:[...fit,{id:"bundle",operation:"zip",from:fit.map(step=>step.id),groupBySize:true}],output:"bundle"};
       }
       const output=await runOriginalsJob<File[]>({operation:"recipe",files,recipe:validateRecipe(task)},controller.signal,update);
       outputBytes=output.reduce((total,file)=>total+file.size,0);
       setResults(output);
     }
     usageRequest.current=null;
   }catch(e){
     failure=e instanceof Error?e.message:"JOB_FAILED";
     if(e instanceof ToolAccessError){setAccessError(e.code);setError(toolAccessMessage(lang,e.code));}
     else setError(failure);
   }
   finally{
     active.current=null;setBusy(false);
     if(claimed){
       await recordOriginalsJob({id:crypto.randomUUID(),tool,started,elapsed:Date.now()-started,inputBytes:files.reduce((sum,file)=>sum+file.size,0),outputBytes,error:failure}).catch(()=>{});
       await listOriginalsHistory().then(setHistory).catch(()=>{});
     }
   }
 }
 async function restore(snapshot:Snapshot){
   if(active.current)return;
   const controller=new AbortController();active.current=controller;setBusy(true);setError("");
   try{
     const result=await runOriginalsJob<{sha256:string}>({operation:"identify",file:snapshot.file},controller.signal);
     if(result.sha256!==snapshot.sha256)throw Error("SNAPSHOT_INTEGRITY_FAILED");
     saveLocal(snapshot.file,snapshot.name);
   }catch(e){setError(e instanceof Error?e.message:"RESTORE_FAILED");}
   finally{active.current=null;setBusy(false);}
 }
 async function handoff(slug:string,index:number){
   try {
     const file=files[index];
     const id=await createToolHandoff("originals-inspector",[{name:file.name,blob:file,mime:file.type,size:file.size}]);
     const query=new URLSearchParams({handoff:id,maxMiB:String(delivery?.limitMiB??limit)});
     location.assign("/tools/"+slug+"?"+query);
   }catch{setError("HANDOFF_FAILED");}
 }
 async function deleteSnapshot(item:Snapshot){
   if(!confirm("删除这份本地快照？"))return;
   try{
     await removeSnapshot(item.id);
     if(parent===item.id)setParent(item.parent||"");
     if(compareId===item.id)setCompareId("");
     if(rightVersion===item.id)setRightVersion("");
     setSnapshots(await listSnapshots());setError("");
   }catch(e){setError(e instanceof Error?e.message:"LOCAL_STORAGE_FAILED");}
 }
 const folderProps={webkitdirectory:""};
 return <ToolWorkspaceFrame title={<span className="inline-flex items-center gap-3"><OriginalsIcon tool={tool}/>{lang==="zh"?entry.zh:entry.en}</span>} intro={lang==="zh"?entry.lead:entry.leadEn}>
  <div className={styles.workspace}>
   <p className={styles.notice}>{lang==="zh"?"本地处理 · 原始文件留在你的设备。每次最多 40 个文件，单个不超过 48 MiB。":"On-device processing. Up to 40 files per task and 48 MiB per file."}</p>
   <section className={box+" flex flex-wrap items-center gap-3"}>
     <label>选择文件 <input aria-label="选择文件" type="file" multiple={tool!=="time-machine"} disabled={!hydrated||busy} onChange={e=>select(Array.from(e.currentTarget.files||[]))}/></label>
     {tool==="archaeology"&&<label>选择文件夹 <input aria-label="选择文件夹" type="file" multiple {...folderProps} disabled={!hydrated||busy} onChange={e=>select(Array.from(e.currentTarget.files||[]))}/></label>}
     {files.length>0&&<span>{files.length} 个文件 · {(files.reduce((sum,file)=>sum+file.size,0)/mb).toFixed(2)} MiB</span>}
     {tool==="inspector"&&<label>体积上限（MiB） <input className={button+" w-24"} type="number" min="0.001" max="128" step="any" disabled={busy} value={limit} onChange={e=>setLimit(Number(e.target.value))}/></label>}
     <button type="button" className={primary} disabled={busy||!files.length||tool==="universal-fit"&&!sizes.length||tool==="inspector"&&(limit<.001||limit>128)} onClick={()=>void execute()}>{tool==="inspector"?"开始检测":tool==="time-machine"?"创建快照":tool==="archaeology"?"扫描文件":tool==="fusion"?"运行工作流":"批量生成"}</button>
     {busy&&<button type="button" className={button} onClick={()=>active.current?.abort()}>取消</button>}
     {progress&&<span role="status">{progress}</span>}
   </section>
   {error&&<p className={box+" text-red-700"} role="alert">{errorLabels[error]||error}</p>}
   {accessError==="LOGIN_REQUIRED"&&<a className={button} target="_blank" rel="noopener noreferrer" href={`/account?next=${encodeURIComponent("/tools/originals/"+tool)}`}>{lang==="zh"?"登录后在此重试":"Sign in, then retry here"}</a>}
   {["DAILY_TOOL_FREE_USED","TOOL_PASS_REQUIRED"].includes(accessError)&&<a className={button} href="/tools/pass">{lang==="zh"?"查看全场实用工具包":"View ToolPass"}</a>}
   {tool==="fusion"&&<section className={box+" space-y-3"}>
     <h2 className="font-semibold">工作流与模板</h2>
     <div className="flex flex-wrap gap-2">
       <button className={button} disabled={busy} onClick={()=>setRecipe(example)}>电商图片</button>
       <button className={button} disabled={busy} onClick={()=>setRecipe(pdfExample)}>PDF 合并与整理</button>
       <button className={button} disabled={busy} onClick={()=>{try{localStorage.setItem("lingxifield-originals-recipe",JSON.stringify(validateRecipe(recipe)));setRecipeSaved(true);setError("");}catch{setError("无法保存配方，请检查步骤连接与浏览器存储。");}}}>保存到本机</button>
       {recipeSaved&&<button className={button} disabled={busy} onClick={()=>{try{setRecipe(validateRecipe(JSON.parse(localStorage.getItem("lingxifield-originals-recipe")||"null")));setError("");}catch{setError("已保存的配方无法读取。");}}}>读取上次配方</button>}
       <button className={button} onClick={()=>{try{jsonFile(validateRecipe(recipe),"workflow.lingxi.json");}catch{setError("RECIPE_INVALID");}}}>导出配方</button>
       <label className={button}>导入配方 <input type="file" aria-label="导入配方" accept=".json,application/json" disabled={busy} onChange={async e=>{
         const file=e.currentTarget.files?.[0];if(!file)return;
         try{if(file.size>64*1024)throw Error("RECIPE_FILE_LIMIT");setRecipe(validateRecipe(JSON.parse(await file.text())));setError("");}
         catch{setError("RECIPE_INVALID");}
       }}/></label>
       <select aria-label="添加处理步骤" className={button} value="" disabled={busy||recipe.steps.length>=16} onChange={e=>{
         const op=e.target.value as RecipeStep["operation"];
         replaceSteps([...recipe.steps,{id:"step-"+crypto.randomUUID().slice(0,8),operation:op,from:[],...(op==="image-fit"?{width:800,height:800,mime:"image/webp" as const}:op==="rename"?{prefix:"file"}:{})}]);
       }}><option value="" disabled>添加步骤</option>{Object.entries(operations).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>
     </div>
     {recipe.steps.map((step,index)=><div key={step.id} className="flex flex-wrap items-center gap-2 border-t p-2">
       <strong>{index+1} · {operations[step.operation]}</strong>
       {step.operation==="image-fit"&&<><label>宽 <input className={button+" w-24"} type="number" value={step.width} onChange={e=>changeStep(index,{width:Number(e.target.value)})}/></label><label>高 <input className={button+" w-24"} type="number" value={step.height} onChange={e=>changeStep(index,{height:Number(e.target.value)})}/></label><label>输出格式 <select className={button} value={step.mime} onChange={e=>changeStep(index,{mime:e.target.value as RecipeStep["mime"]})}><option value="image/webp">WebP</option><option value="image/jpeg">JPG</option><option value="image/png">PNG</option></select></label><label>体积上限（KiB） <input className={button+" w-24"} type="number" min="0" value={(step.maxBytes||0)/1024} onChange={e=>changeStep(index,{maxBytes:Number(e.target.value)>0?Number(e.target.value)*1024:undefined})}/></label></>}
       {step.operation==="rename"&&<input aria-label="文件名前缀" className={button} value={step.prefix} onChange={e=>changeStep(index,{prefix:e.target.value})}/>}
       <button className={button} disabled={busy||index===0} onClick={()=>{const steps=[...recipe.steps];[steps[index-1],steps[index]]=[steps[index],steps[index-1]];replaceSteps(steps);}}>上移</button>
       <button className={button} disabled={busy} onClick={()=>replaceSteps(recipe.steps.filter((_,i)=>i!==index))}>删除步骤</button>
     </div>)}
   </section>}
   {tool==="universal-fit"&&<div className={styles.columns}>
     <section className={box+" space-y-3"}><h2 className="font-semibold">源图与裁剪设置</h2>
       {files[0]&&<OriginalsFilePreview file={files[0]} className="max-h-48"/>}
       <label className="block">缩放 <select className={button} value={mode} onChange={e=>setMode(e.target.value as typeof mode)}><option value="contain">等比留白</option><option value="cover">焦点裁剪</option></select></label>
       <label className="flex items-center gap-2">留白颜色 <input type="color" value={background} onChange={e=>setBackground(e.target.value)}/></label>
       {mode==="cover"&&<fieldset className="grid gap-2"><legend>调整焦点</legend>
        <label>水平 <input type="range" min="0" max="1" step=".01" value={focalX} onChange={e=>setFocalX(Number(e.target.value))}/></label>
        <label>垂直 <input type="range" min="0" max="1" step=".01" value={focalY} onChange={e=>setFocalY(Number(e.target.value))}/></label>
       </fieldset>}
     </section>
     <section className={box+" space-y-3"}><h2 className="font-semibold">输出规格</h2>
       <div className="grid gap-3 sm:grid-cols-2">{availableSizes.map(([label,w,h],index)=><div className={box+" space-y-2"} key={label}>
         <label><input type="checkbox" checked={sizes.includes(index)} onChange={e=>setSizes(e.target.checked?[...sizes,index]:sizes.filter(i=>i!==index))}/> {label} · {w} × {h}</label>
         {index===3&&sizes.includes(3)&&<div className="flex flex-wrap gap-2">
           <label>宽度 <input type="number" min="1" max="5000" className={button+" w-24"} value={customWidth} onChange={e=>setCustomWidth(Number(e.target.value))}/></label>
           <label>高度 <input type="number" min="1" max="5000" className={button+" w-24"} value={customHeight} onChange={e=>setCustomHeight(Number(e.target.value))}/></label>
         </div>}
         {files[0]&&w>0&&h>0&&<div className="mx-auto max-w-40" style={{aspectRatio:w/h,backgroundColor:background}}><OriginalsFilePreview file={files[0]} mode={mode} focalX={focalX} focalY={focalY} className="h-full min-h-0 bg-transparent p-0"/></div>}
       </div>)}</div>
     </section>
     <section className={box+" space-y-3"}><h2 className="font-semibold">输出设置</h2>
       <label className="block">格式 <select className={button} value={mime} onChange={e=>setMime(e.target.value as typeof mime)}><option value="image/jpeg">JPG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select></label>
       {mime!=="image/png"&&<label className="block">质量 {Math.round(quality*100)}% <input type="range" min=".1" max="1" step=".01" value={quality} onChange={e=>setQuality(Number(e.target.value))}/></label>}
       <label className="block">单张体积上限（KiB） <input className={button+" w-24"} type="number" min="0" max="49152" value={maxKiB} onChange={e=>setMaxKiB(Number(e.target.value))}/></label>
       <p className="text-sm text-[var(--lx-muted)]">填 0 保留所选质量。设置体积上限后，JPG 和 WebP 会自动调整质量。</p>
       <p className="text-sm text-[var(--lx-muted)]">重编码后的图片会自动移除 EXIF。输出按文件名和尺寸区分，打包下载。</p>
     </section>
   </div>}
   {results.length>0&&<section className={box+" space-y-2"}><h2 className="font-semibold">输出结果</h2>
     {results.map((file,index)=><div key={index} className="flex flex-wrap items-center justify-between gap-2"><span>{file.name} · {file.size} B</span><button className={button} onClick={()=>saveLocal(file,file.name)}>下载文件</button></div>)}
   </section>}
   {tool==="time-machine"&&<div className={styles.columns}><section className={box+" space-y-3"}><h2 className="font-semibold">版本列表</h2>
     <label>快照来源 <select aria-label="快照来源" value={parent} onChange={e=>setParent(e.target.value)} className={button}><option value="">导入为原始版本</option>
       {snapshots.map(item=><option key={item.id} value={item.id}>{item.name} · {new Date(item.time).toLocaleString()}</option>)}
     </select></label>
     {snapshots.map(item=><div key={item.id} className="space-y-1 border-t p-2"><strong>{item.name}</strong>
       <p>{item.parent?"来自 "+(snapshots.find(row=>row.id===item.parent)?.name||""):"原始版本"} · {item.file.size} B · {new Date(item.time).toLocaleString()}</p>
       <button className={button} onClick={()=>setCompareId(item.id)} disabled={compareId===item.id}>选择对比</button>
       <button className={button} onClick={()=>void restore(item)} disabled={busy}>校验并恢复此版本</button>
       <button className={button} onClick={()=>void deleteSnapshot(item)} disabled={busy||snapshots.some(row=>row.parent===item.id)}>删除此快照</button>
     </div>)}
   </section><section className={box+" space-y-3"}><h2 className="font-semibold">版本对比</h2>
     <label className="block">右侧版本 <select className={button} value={rightVersion} onChange={e=>setRightVersion(e.target.value)}>
       <option value="">待保存文件</option>{snapshots.map(row=><option key={row.id} value={row.id}>{row.name} · {new Date(row.time).toLocaleString()}</option>)}
     </select></label>
     <label className="block">PDF 预览页 <input className={button+" w-24"} type="number" min="1" max="300" value={previewPage} onChange={e=>setPreviewPage(Math.round(Math.max(1,Math.min(300,Number(e.target.value)))))} /></label>
     <div className="grid gap-3 sm:grid-cols-2">{[snapshots.find(row=>row.id===compareId)||snapshots[0],snapshots.find(row=>row.id===rightVersion)].map((item,index)=>{
       const file=item?.file||(index===1?files[0]:null);
       return <div key={index} className="space-y-2"><h3>{item?"已保存版本":index===1?"待保存文件":"左侧版本"}</h3>{file&&<><OriginalsFilePreview file={file} pdfPage={previewPage} className="h-52"/><p>{file.size} B</p></>}{item&&<code className="block break-all text-xs">{item.sha256}</code>}</div>;
     })}</div>
   </section><section className={box+" space-y-3"}><h2 className="font-semibold">本地文件生命树</h2>
     <p>{snapshots.length} 个快照 · {(snapshots.reduce((sum,item)=>sum+item.file.size,0)/mb).toFixed(2)} MiB</p>
     <ol className="space-y-2">{[...snapshots].sort((a,b)=>a.time-b.time).map(item=><li key={item.id} className="break-all text-sm">
       {item.parent?"↳ ":"● "}{item.name} · {new Date(item.time).toLocaleString()}
     </li>)}</ol>
   </section></div>}
   {delivery&&<div className={styles.inspector}><section className={box+" space-y-3"}><h2 className="font-semibold">文件信息</h2>
     {delivery.files.map((report,index)=><div className="space-y-2 border-t pt-3" key={index}>
       {files[index]&&<OriginalsFilePreview file={files[index]} className="max-h-36"/>}
       <p className="break-all">{report.name}</p><p className="text-sm">{report.bytes} B</p>
       <code className="block break-all text-xs">{report.sha256}</code>
     </div>)}
   </section><section className={box+" space-y-3"}><h2 className="font-semibold">检测结果</h2>
     {delivery.files.map((report,index)=><article key={index} className="space-y-2 border-t pt-3">
       <h3 className="break-all font-semibold">{report.name}</h3>
       <ul>{report.checks.map(check=><li key={check.id}>{checks[check.id]} · {statuses[check.result]} {check.value??""}</li>)}</ul>
       {report.kind==="pdf"&&report.checks.some(x=>x.id==="file-size"&&x.result==="fail")&&<button className={button} onClick={()=>void handoff("compress-pdf",index)}>用 PDF 压缩处理</button>}
     </article>)}
     <button className={button} onClick={()=>jsonFile({ruleVersion:DELIVERY_RULES_VERSION,...delivery},"delivery-report.json")}>导出检测报告</button>
     <p className="text-sm text-[var(--lx-muted)]">内容流检查只识别结构上的线索，不等同于检测所有视觉空白或重复页面。此报告用于复核交付要求。</p>
   </section></div>}
   {assets&&<section className={box+" space-y-3"}><h2 className="font-semibold">扫描结果</h2>
     <p>扫描 {assets.rows.length} 个 · 完全重复 {assets.duplicates.length} 组 · 感知哈希相似 {assets.similar.length} 对 · 重复占用 {assets.redundantBytes} B</p>
     <div className="flex flex-wrap gap-2">
       {([["all","全部文件"],["duplicates","完全重复"],["similar","相似图片"],["related","文档词项关联"]] as const).map(([id,label])=><button className={button} key={id} aria-pressed={assetView===id} onClick={()=>{setAssetView(id);setAssetYear(null);}}>{label}</button>)}
       <button className={button} onClick={()=>jsonFile(assets,"asset-report.json")}>导出扫描报告</button>
     </div>
     {assetView==="all"&&<>
       <label>修改年份 <select value={assetYear??""} className={button} onChange={e=>setAssetYear(e.target.value?Number(e.target.value):null)}>
         <option value="">全部年份</option>
         {[...new Set(assets.rows.map(row=>new Date(row.lastModified).getFullYear()))].sort((a,b)=>b-a).map(year=><option key={year} value={year}>{year}</option>)}
       </select></label>
       <div className="overflow-auto"><table className="w-full text-left text-sm">
         <thead><tr><th scope="col">文件</th><th scope="col">类型</th><th scope="col">大小</th><th scope="col">修改时间</th></tr></thead>
         <tbody>{assets.rows.filter(row=>assetYear===null||new Date(row.lastModified).getFullYear()===assetYear).map((row,index)=><tr key={index} className="border-t">
           <td className="break-all p-2">{row.path}</td><td>{row.kind}</td><td>{row.size} B</td><td>{new Date(row.lastModified).toLocaleDateString()}</td>
         </tr>)}</tbody>
       </table></div>
     </>}
     {assetView==="duplicates"&&<ul className="break-all">{assets.duplicates.length?assets.duplicates.map(group=><li key={group[0]}>{group.map(i=>assets.rows[i].path).join(" · ")}</li>):<li>未发现字节完全相同的文件。</li>}</ul>}
     {assetView==="similar"&&<ul className="break-all">{assets.similar.length?assets.similar.map(({left,right,distance})=><li key={left+"-"+right}>{assets.rows[left].path} · {assets.rows[right].path} · 感知哈希距离 {distance}/64</li>):<li>所选图片未发现符合当前阈值的相似对。</li>}</ul>}
     {assetView==="related"&&<>
       <p className="text-sm text-[var(--lx-muted)]">已比较 {assets.textFilesCompared} 个可读取的文本或 DOCX 文件。按词项相似度匹配。</p>
       <ul className="break-all">{assets.related.length?assets.related.map(({left,right,score})=><li key={left+"-"+right}>{assets.rows[left].path} · {assets.rows[right].path} · {Math.round(score*100)}%</li>):<li>未发现符合当前阈值的文档对。</li>}</ul>
     </>}
   </section>}
   <details className={box}><summary>本地处理记录 · {history.length} 项</summary>
     {[...history].sort((a,b)=>b.started-a.started).slice(0,15).map(item=><p key={item.id} className="my-2 text-sm">{ORIGINALS_TOOLS[item.tool as OriginalsTool]?.zh} · {item.elapsed} ms · {item.inputBytes} → {item.outputBytes} B · {item.error||"完成"}</p>)}
     {history.length>0&&<button className={button} onClick={()=>{if(confirm("清除本机的任务记录？"))void eraseOriginalsHistory().then(()=>setHistory([]));}}>清除任务记录</button>}
   </details>
  </div>
 </ToolWorkspaceFrame>
}
