import { PDFDocument } from "pdf-lib";
import JSZip from "jszip";
import { cleanPdfMetadata } from "../shared/pdf-metadata";
import { cleanLocalName, identifyFile, ORIGINALS_LIMITS, verifyFileBatch } from "./file-policy";

import {validateRecipe,type RecipeStep} from "./recipe-contract";
import {inspectImageHeader} from "./image-file-info";

async function encodeImage(canvas:OffscreenCanvas,step:RecipeStep){
  const encode=(quality:number)=>canvas.convertToBlob({type:step.mime,quality});
  let result=await encode(step.quality!);
  if(result.type!==step.mime)throw Error("IMAGE_FORMAT_UNAVAILABLE");
  if(!step.maxBytes||result.size<=step.maxBytes)return result;
  if(step.mime==="image/png")throw Error("IMAGE_TARGET_UNREACHABLE");
  let low=.05,high=step.quality!;
  result=await encode(low);
  if(result.size>step.maxBytes)throw Error("IMAGE_TARGET_UNREACHABLE");
  for(let count=0;count<7;count++){
    const quality=(low+high)/2;
    const candidate=await encode(quality);
    if(candidate.size<=step.maxBytes){result=candidate;low=quality;}
    else high=quality;
  }
  return result;
}

async function resize(file:File,step:RecipeStep):Promise<File> {
  const input=await inspectImageHeader(file);
  if(!input||input.width*input.height>ORIGINALS_LIMITS.pixels)throw Error("IMAGE_DECODE_LIMIT");
  const bmp=await createImageBitmap(file);
  try {
    if(bmp.width*bmp.height>ORIGINALS_LIMITS.pixels)throw Error("IMAGE_DECODE_LIMIT");
    const width=step.width!,height=step.height!;
    const canvas=new OffscreenCanvas(width,height);
    const ctx=canvas.getContext("2d");
    if(!ctx)throw Error("CANVAS_UNAVAILABLE");
    const cover=step.mode==="cover";
    const scale=(cover?Math.max:Math.min)(width/bmp.width,height/bmp.height);
    const scaledWidth=bmp.width*scale,scaledHeight=bmp.height*scale;
    if(step.background||step.mime==="image/jpeg"){
      ctx.fillStyle=step.background||"#ffffff";ctx.fillRect(0,0,width,height);
    }
    ctx.drawImage(bmp,(width-scaledWidth)*(cover?step.focalX!:.5),(height-scaledHeight)*(cover?step.focalY!:.5),scaledWidth,scaledHeight);
    const blob=await encodeImage(canvas,step);
    const extension=step.mime==="image/jpeg"?"jpg":step.mime!.split("/")[1];
    return new File([blob],cleanLocalName(file.name.replace(/\.[^.]+$/,""))+"-"+width+"x"+height+"."+extension,{type:blob.type});
  } finally { bmp.close(); }
}

export async function runRecipe(files:File[], input:unknown, progress:(done:number,total:number)=>void) {
  verifyFileBatch(files);
  const recipe=validateRecipe(input);
  const outputs=new Map<string,File[]>([["input",files]]);
  for (const [index,step] of recipe.steps.entries()) {
    const incoming=step.from.flatMap(id=>outputs.get(id)!);
    verifyFileBatch(incoming);
    const expected=step.operation==="image-fit"?"image":step.operation.startsWith("pdf-")?"pdf":null;
    if(expected)for(const file of incoming)if(await identifyFile(file)!==expected)throw Error("INPUT_FORMAT_MISMATCH");
    const out:File[]=[];
    if(step.operation==="zip"){
      const zip=new JSZip();
      const manifest=incoming.map((file,n)=>{
        const dimensions=step.groupBySize?/-(\d{1,4}x\d{1,4})\.[a-z]+$/i.exec(file.name)?.[1]:undefined;
        const name=(dimensions?dimensions+"/":"")+String(n+1).padStart(2,"0")+"-"+cleanLocalName(file.name);
        zip.file(name,file.arrayBuffer(),{createFolders:false});
        return {path:name,dimensions:dimensions||null,bytes:file.size,type:file.type};
      });
      if(step.groupBySize)zip.file("specifications.json",JSON.stringify({version:1,files:manifest},null,2));
      const archive=await zip.generateAsync({type:"uint8array"});
      out.push(new File([new Uint8Array(archive)],"lingxifield-materials.zip",{type:"application/zip"}));
    } else if(step.operation==="pdf-merge"){
      const merged=await PDFDocument.create();
      for(const file of incoming){
        const source=await PDFDocument.load(await file.arrayBuffer(),{updateMetadata:false});
        if(merged.getPageCount()+source.getPageCount()>300)throw Error("PDF_PAGE_LIMIT");
        for(const page of await merged.copyPages(source,source.getPageIndices()))merged.addPage(page);
      }
      out.push(new File([new Uint8Array(await merged.save())],"merged.pdf",{type:"application/pdf"}));
    } else {
      for(const [n,file] of incoming.entries()){
        if(step.operation==="image-fit")out.push(await resize(file,step));
        else if(step.operation==="pdf-metadata"){
          const cleaned=await cleanPdfMetadata(await file.arrayBuffer());
          out.push(new File([new Uint8Array(cleaned.bytes)],"clean-"+cleanLocalName(file.name),{type:"application/pdf"}));
        } else out.push(new File([file],step.prefix+"-"+(n+1)+"-"+cleanLocalName(file.name),{type:file.type}));
      }
    }
    verifyFileBatch(out);
    outputs.set(step.id,out);
    const remaining=new Set(recipe.steps.slice(index+1).flatMap(next=>next.from));
    remaining.add(recipe.output);
    for (const id of outputs.keys()) if(!remaining.has(id))outputs.delete(id);
    const activeBytes=[...outputs.values()].flat().reduce((sum,file)=>sum+file.size,0);
    if(activeBytes>ORIGINALS_LIMITS.bytesPerJob)throw Error("WORKING_SET_LIMIT");
    progress(index+1,recipe.steps.length);
  }
  return outputs.get(recipe.output)!;
}
