import { cleanLocalName, fingerprintFile, identifyFile, ORIGINALS_LIMITS, verifyFileBatch } from "./file-policy";
import {inspectImageHeader} from "./image-file-info";
import {openBoundedArchive,readArchiveText} from "@/lib/files/bounded-archive";

function countWords(text:string) {
  const counts=new Map<string,number>();
  for(const match of text.toLowerCase().slice(0,240000).matchAll(/[\p{Script=Han}]+|[\p{L}\p{N}]{2,}/gu)){
    const word=match[0],chars=Array.from(word);
    const tokens=/^\p{Script=Han}/u.test(word)?chars.slice(1).map((char,index)=>chars[index]+char):[word];
    for(const token of tokens)counts.set(token,(counts.get(token)||0)+1);
    if(counts.size>=4096)break;
  }
  return counts;
}

async function readableText(file:File,kind:string){
  if(kind==="text")return file.slice(0,384*1024).text();
  if(kind!=="zip"||!/\.docx$/i.test(file.name))return "";
  const archive=await openBoundedArchive(file);
  const document=(await readArchiveText(archive,"word/document.xml"))||"";
  const text:string[]=[];
  for(const word of document.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)){
    text.push(word[1].replace(/&(?:amp|lt|gt|quot|apos);/g," "));
    if(text.length>=20000)break;
  }
  return text.join(" ");
}

async function perceptualKey(file: File) {
  const info=await inspectImageHeader(file);
  if(!info||info.width*info.height>ORIGINALS_LIMITS.pixels)return null;
  const image=await createImageBitmap(file);
  try {
    if(image.width*image.height>ORIGINALS_LIMITS.pixels)return null;
    const canvas=new OffscreenCanvas(9,8);
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    if(!ctx)return null;
    ctx.fillStyle="#fff";ctx.fillRect(0,0,9,8);
    ctx.drawImage(image,0,0,9,8);
    const rgba=ctx.getImageData(0,0,9,8).data;
    const gray=Array.from({length:72},(_,n)=>rgba[n*4]*.299+rgba[n*4+1]*.587+rgba[n*4+2]*.114);
    return Array.from({length:64},(_,n)=>{
      const p=n+Math.floor(n/8);return gray[p]>gray[p+1]?1:0;
    });
  } finally { image.close(); }
}

export async function scanAssets(files: File[], progress: (done:number,total:number)=>void) {
  verifyFileBatch(files);
  const rows:{path:string;size:number;lastModified:number;kind:Awaited<ReturnType<typeof identifyFile>>;sha256:string}[]=[];
  const imageKeys=new Map<number,number[]>();
  const texts=new Map<number,Map<string,number>>();
  for (const [index,file] of files.entries()) {
    const kind=await identifyFile(file);
    rows.push({path:file.webkitRelativePath||cleanLocalName(file.name),size:file.size,lastModified:file.lastModified,
      kind,sha256:await fingerprintFile(file)});
    if(kind==="image"){
      try{
        const image=await perceptualKey(file);
        if(image)imageKeys.set(index,image);
      }catch{/* Corrupt or unsupported images still have a full-file identification record. */}
    }
    if(kind==="text"||kind==="zip"){
      try{
        const terms=countWords(await readableText(file,kind));
        if(terms.size>=5)texts.set(index,terms);
      }catch{/* Report the file, without inventing text matches. */}
    }
    progress(index+1,files.length);
  }
  const byHash=new Map<string,number[]>();
  rows.forEach((row,index)=>{
    const members=byHash.get(row.sha256)||[];
    members.push(index);byHash.set(row.sha256,members);
  });
  const duplicates=[...byHash.values()].filter(indices=>indices.length>1);
  const similar:{left:number;right:number;distance:number}[]=[];
  for(const [left,a] of imageKeys){
    for(const [right,b] of imageKeys){
      if(right<=left||rows[left].sha256===rows[right].sha256)continue;
      const distance=a.reduce((sum,bit,i)=>sum+Number(bit!==b[i]),0);
      if(distance<=6)similar.push({left,right,distance});
    }
  }
  const redundantBytes=duplicates.reduce((sum,members)=>sum+(members.length-1)*rows[members[0]].size,0);
  const frequencies=new Map<string,number>();
  for(const terms of texts.values())for(const token of terms.keys())frequencies.set(token,(frequencies.get(token)||0)+1);
  const vectors=[...texts].map(([index,terms])=>{
    const entries=[...terms].map(([token,count])=>[token,(1+Math.log(count))*(1+Math.log((texts.size+1)/((frequencies.get(token)||0)+1)))] as const);
    const norm=Math.sqrt(entries.reduce((sum,[,weight])=>sum+weight*weight,0));
    return [index,new Map(entries.map(([token,weight])=>[token,weight/norm]))] as const;
  });
  const related:{left:number;right:number;score:number}[]=[];
  for(const [left,a] of vectors)for(const [right,b] of vectors){
    if(right<=left||rows[left].sha256===rows[right].sha256)continue;
    let score=0;
    for(const [token,weight] of a)score+=weight*(b.get(token)||0);
    if(score>=.55)related.push({left,right,score:Math.min(1,score)});
  }
  return {rows,duplicates,similar,related,redundantBytes,textFilesCompared:texts.size};
}
