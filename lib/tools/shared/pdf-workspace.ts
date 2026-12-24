import {PDFDocument,degrees,type PDFPage} from 'pdf-lib';
export const PDF_WORKSPACE_MAX_PAGES=2000;
export const PDF_WORKSPACE_PREVIEW_PAGES=24;
export type WorkspacePage={id:string;file:number;page:number;rotation:number};
export function moveWorkspacePage(items:WorkspacePage[],id:string,target:string){
 const from=items.findIndex(item=>item.id===id),to=items.findIndex(item=>item.id===target);
 if(from<0||to<0||from===to)return items;
 const next=[...items],entry=next.splice(from,1)[0];next.splice(to,0,entry);return next;
}
export async function buildWorkspacePdfs(files:{arrayBuffer():Promise<ArrayBuffer>}[],items:WorkspacePage[],separate=false,baseName='organized'){
 if(!items.length||items.length>PDF_WORKSPACE_MAX_PAGES)throw Error('PDF_PAGE_LIMIT');
 const docs=new Map<number,PDFDocument>();
 const output:Array<{name:string;bytes:Uint8Array}>=[];
 const groups=separate?items.map(item=>[item]):[items];
 for(const [index,group] of groups.entries()){
  const result=await PDFDocument.create();
  const requests=new Map<number,number[]>(),copied=new Map<number,PDFPage[]>(),positions=new Map<number,number>();
  for(const item of group){
   if(!Number.isInteger(item.file)||!files[item.file]||!Number.isInteger(item.page)||item.page<0||!Number.isInteger(item.rotation)||item.rotation%90)throw Error('PDF_PAGE_INVALID');
   let source=docs.get(item.file);
   if(!source){source=await PDFDocument.load(await files[item.file].arrayBuffer());docs.set(item.file,source)}
   if(item.page>=source.getPageCount())throw Error('PDF_PAGE_INVALID');
   const indices=requests.get(item.file)??[];indices.push(item.page);requests.set(item.file,indices);
  }
  // Copy each source's requested pages together so shared fonts and images are copied once.
  for(const [file,indices] of requests)copied.set(file,await result.copyPages(docs.get(file)!,indices));
  for(const item of group){
   const position=positions.get(item.file)??0,page=copied.get(item.file)![position];positions.set(item.file,position+1);
   page.setRotation(degrees(((page.getRotation().angle+item.rotation)%360+360)%360));result.addPage(page);
  }
  const safeBase=baseName.replace(/\.pdf$/i,'').replace(/[\\/:*?"<>|]/g,'-').trim()||'organized';
  output.push({name:separate?`${safeBase}-page-${index+1}.pdf`:`${safeBase}-organized.pdf`,bytes:await result.save()});
 }
 return output;
}
