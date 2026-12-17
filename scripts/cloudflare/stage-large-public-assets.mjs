#!/usr/bin/env node
// Only removes compiled copies of large PUBLIC assets from a throwaway
// .open-next/assets directory. Originals under public/ are never modified.
// Confirms exact size and SHA256 before making each object eligible for R2.
import {createReadStream} from "node:fs";
import {mkdir,readdir,stat,unlink,writeFile,copyFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {join,relative,resolve,sep} from "node:path";
import {largePublicAssets} from "./large-public-assets.mjs";
const root=resolve(".");
const assetRoot=join(root,".open-next","assets");
const limit=25*1024*1024;
async function sha256(file){
 const hash=createHash("sha256");
 for await(const chunk of createReadStream(file))hash.update(chunk);
 return hash.digest("hex");
}
async function walk(dir){
 const entries=await readdir(dir,{withFileTypes:true});
 const out=[];
 for(const e of entries){
  if(e.isSymbolicLink())throw Error("SYMLINK_IN_COMPILED_ASSETS:"+e.name);
  const path=join(dir,e.name);
  if(e.isDirectory())out.push(...await walk(path));
  else if(e.isFile())out.push(path);
 }
 return out;
}
const manifest=[];
const existingRemoteAssets=[];
async function optionalStat(file){try{return await stat(file)}catch(error){if(error.code==='ENOENT')return null;throw error}}
for(const [path,metadata] of Object.entries(largePublicAssets)){
 const relativeName=path.slice(1);
 const input=join(root,"public",relativeName);
 const compiled=join(assetRoot,relativeName);
 const [orig,generated]=await Promise.all([optionalStat(input),optionalStat(compiled)]);
 // Historical public models live in R2, not Git. Record them for remote
 // readiness checks; never fabricate missing files or upload replacements.
 if(!orig&&!generated){existingRemoteAssets.push({path,...metadata});continue}
 if(!orig||!generated)throw Error('INCOMPLETE_LOCAL_ASSET_COPY:'+relativeName);
 if(!orig.isFile()||!generated.isFile()||orig.size!==metadata.bytes||generated.size!==metadata.bytes||generated.size<=limit)
  throw Error("OVERSIZE_FILE_SHAPE_MISMATCH:"+relativeName);
 const [sourceSha,copySha]=await Promise.all([sha256(input),sha256(compiled)]);
 if(sourceSha!==copySha)throw Error("OVERSIZE_FILE_HASH_CHANGED:"+relativeName);
 await unlink(compiled);
 manifest.push({path,bytes:metadata.bytes,sha256:sourceSha,r2Key:"public"+path,contentType:metadata.contentType});
}
// Webpack also emits an ONNX wasm dependency under a content-hashed Next.js
// URL that does not exist in the checked-in public tree. Lock its filename
// pattern and expected size; accept no other over-limit generated bundles.
const generatedDir=join(assetRoot,"_next","static","media");
const generatedNames=(await readdir(generatedDir)).filter(x=>
  /^ort-wasm-simd-threaded\.asyncify\.[a-f0-9]{8,64}\.wasm$/.test(x));
if(generatedNames.length!==1)throw Error("HASHED_ONNX_WASM_COUNT_MISMATCH:"+generatedNames.length);
const generatedAssets={};
for(const filename of generatedNames){
 const path="/_next/static/media/"+filename;
 const file=join(generatedDir,filename);
 const metadata={bytes:26861777,contentType:"application/wasm"};
 const size=(await stat(file)).size;
 if(size!==metadata.bytes||size<=limit)throw Error("HASHED_ONNX_WASM_SIZE_MISMATCH");
 const digest=await sha256(file);
 // Preserve a private local CI upload source for this build-hashed WASM file.
 // It is outside .open-next/assets and is never deployed as a public static asset.
 const source=join(root,".open-next","r2-upload-sources","_next","static","media",filename);
 await mkdir(join(root,".open-next","r2-upload-sources","_next","static","media"),{recursive:true});
 await copyFile(file,source);
 if(await sha256(source)!==digest)throw Error("GENERATED_WASM_STAGE_COPY_HASH_MISMATCH");
 await unlink(file);
 generatedAssets[path]=metadata;
 manifest.push({path,bytes:size,sha256:digest,r2Key:"public"+path,contentType:metadata.contentType});
}
const remaining=await walk(assetRoot);
const stillOversize=[];
for(const file of remaining){
 const size=(await stat(file)).size;
 if(size>limit)stillOversize.push({path:relative(assetRoot,file).split(sep).join("/"),size});
}
if(stillOversize.length)throw Error("UNEXPECTED_OVERSIZE_ASSETS:"+JSON.stringify(stillOversize));
const wrapper=String.raw`import app from "./worker.js";
import {handleLargePublicAsset} from "../scripts/cloudflare/large-public-assets.mjs";
const generatedAssets = __GENERATED_ASSETS__;
if(!app||typeof app.fetch!=="function")throw Error("OPENNEXT_EXPORT_SHAPE_UNSUPPORTED");
async function handleRequest(request,env,ctx){
  const offloaded=await handleLargePublicAsset(request,env,generatedAssets);
  return offloaded||app.fetch(request,env,ctx);
}
export default {
 ...app,
 async fetch(request,env,ctx){
  const url=new URL(request.url);
  if(!url.hostname.endsWith(".workers.dev"))return handleRequest(request,env,ctx);
  if(url.pathname==="/robots.txt"&&(request.method==="GET"||request.method==="HEAD")){
   return new Response(request.method==="HEAD"?null:"User-agent: *\nAllow: /\n",{
    headers:{"content-type":"text/plain; charset=utf-8","x-robots-tag":"noindex, nofollow","cache-control":"no-store"}
   });
  }
  const response=await handleRequest(request,env,ctx);
  if(!response.headers.get("content-type")?.includes("text/html"))return response;
  const headers=new Headers(response.headers);
  headers.set("x-robots-tag","noindex, nofollow");
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
 }
};
`.replace("__GENERATED_ASSETS__",JSON.stringify(generatedAssets));
await writeFile(join(root,".open-next","offload-worker.mjs"),wrapper);
const summary={schemaVersion:1,sourceSha:process.env.GITHUB_SHA||null,
 bucketBinding:"LINGXI_PUBLIC_LARGE_R2",bucketName:"lingxifield-com-large-public",
 releaseReady:false,remainingOversizeCount:0,assets:manifest,existingRemoteAssets};
await writeFile(join(root,"cloudflare-offload-report.json"),JSON.stringify(summary,null,2)+"\n");
console.log(JSON.stringify({OFFLOADED_LARGE_FILES:manifest.length,assetBytes:manifest.reduce((s,x)=>s+x.bytes,0),remainingOversizeCount:0,WORKER_R2_NOT_VALIDATED:true}));
