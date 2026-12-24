import {decodePDFRawStream,PDFArray,PDFDict,PDFDocument,PDFHexString,PDFName,PDFNull,PDFNumber,PDFRawStream,PDFString,type PDFObject} from 'pdf-lib';
export type PdfOutline={title:string;destpageposfrom1:number|string;kids:PdfOutline[]};
export type PdfAttachmentInfo={key:string;name:string;size:number|null;mime:string;description:string};
export async function readPdfStructure(bytes:Uint8Array){
 const doc=await PDFDocument.load(bytes,{updateMetadata:false}),context=doc.context;
 const lookup=(value:PDFObject|undefined)=>context.lookup(value);
 const text=(value:PDFObject|undefined)=>{const object=lookup(value);return object instanceof PDFString||object instanceof PDFHexString||object instanceof PDFName?object.decodeText():''};
 let visited=0;const step=()=>{if(++visited>10000)throw Error('PDF_STRUCTURE_TOO_COMPLEX')};
 function nameTree(root:PDFObject|undefined){
  const entries=new Map<string,PDFObject>(),seen=new Set<PDFDict>();
  function walk(value:PDFObject|undefined,depth:number){step();if(depth>32)throw Error('PDF_STRUCTURE_TOO_COMPLEX');const node=lookup(value);if(!(node instanceof PDFDict))return;if(seen.has(node))throw Error('PDF_STRUCTURE_CYCLE');seen.add(node);
   const names=lookup(node.get(PDFName.of('Names')));if(names instanceof PDFArray)for(let i=0;i+1<names.size();i+=2){step();entries.set(text(names.get(i)),names.get(i+1))}
   const kids=lookup(node.get(PDFName.of('Kids')));if(kids instanceof PDFArray)for(let i=0;i<kids.size();i++)walk(kids.get(i),depth+1);
  }
  if(root)walk(root,0);return entries;
 }
 const names=lookup(doc.catalog.get(PDFName.of('Names')));
 const embeddedFiles=names instanceof PDFDict?nameTree(names.get(PDFName.of('EmbeddedFiles'))):new Map<string,PDFObject>();
 const attachments=[...embeddedFiles.keys()];
 const attachmentDetails:PdfAttachmentInfo[]=[...embeddedFiles.entries()].map(([key,specValue])=>{
  const spec=lookup(specValue);
  if(!(spec instanceof PDFDict))return {key,name:key,size:null,mime:'',description:''};
  const ef=lookup(spec.get(PDFName.of('EF')));
  const stream=ef instanceof PDFDict?lookup(ef.get(PDFName.of('UF'))||ef.get(PDFName.of('F'))):undefined;
  const params=stream instanceof PDFRawStream?lookup(stream.dict.get(PDFName.of('Params'))):undefined;
  const sizeValue=params instanceof PDFDict?lookup(params.get(PDFName.of('Size'))):undefined;
  const subtype=stream instanceof PDFRawStream?lookup(stream.dict.get(PDFName.of('Subtype'))):undefined;
  return {
   key,
   name:text(spec.get(PDFName.of('UF'))||spec.get(PDFName.of('F')))||key,
   size:sizeValue instanceof PDFNumber?sizeValue.asNumber():null,
   mime:subtype instanceof PDFName?subtype.decodeText():'',
   description:text(spec.get(PDFName.of('Desc'))),
  };
 });
 const destinations=names instanceof PDFDict?nameTree(names.get(PDFName.of('Dests'))):new Map<string,PDFObject>();
 const legacy=lookup(doc.catalog.get(PDFName.of('Dests')));if(legacy instanceof PDFDict)for(const [key,value]of legacy.entries())destinations.set(key.decodeText(),value);
 const pages=doc.getPages(),pageIndexes=new Map<PDFDict,number>(pages.map((page,index)=>[page.node,index+1]));
 function pageFor(value:PDFObject|undefined,depth=0):number|string{
  step();if(depth>8)return '—';const dest=lookup(value);
  if(dest instanceof PDFArray){const target=lookup(dest.get(0));return target instanceof PDFNumber?target.asNumber()+1:target instanceof PDFDict?pageIndexes.get(target)||'—':'—'}
  if(dest instanceof PDFDict)return pageFor(dest.get(PDFName.of('D')),depth+1);
  const name=text(value);return name&&destinations.has(name)?pageFor(destinations.get(name),depth+1):'—';
 }
 const seen=new Set<PDFDict>();
 function outlines(value:PDFObject|undefined,depth=0):PdfOutline[]{
  if(depth>32)throw Error('PDF_STRUCTURE_TOO_COMPLEX');const out:PdfOutline[]=[];let node=lookup(value);
  while(node instanceof PDFDict){step();if(seen.has(node))throw Error('PDF_STRUCTURE_CYCLE');seen.add(node);const action=lookup(node.get(PDFName.of('A')));out.push({title:text(node.get(PDFName.of('Title')))||'—',destpageposfrom1:pageFor(node.get(PDFName.of('Dest'))||(action instanceof PDFDict?action.get(PDFName.of('D')):undefined)),kids:outlines(node.get(PDFName.of('First')),depth+1)});node=lookup(node.get(PDFName.of('Next')))}return out;
 }
 const root=lookup(doc.catalog.get(PDFName.of('Outlines')));
 const sizes=pages.map(pg=>{const{width,height}=pg.getSize();return{width:Math.round(width),height:Math.round(height)}});
 const distinct=[...new Map(sizes.map(x=>[x.width+'x'+x.height,x])).values()];
 return {pages:pages.length,attachments,attachmentDetails,outlines:root instanceof PDFDict?outlines(root.get(PDFName.of('First'))):[],warnings:[] as string[],
  title:doc.getTitle()||'',author:doc.getAuthor()||'',subject:doc.getSubject()||'',creator:doc.getCreator()||'',producer:doc.getProducer()||'',
  created:doc.getCreationDate()?.toISOString()||'',modified:doc.getModificationDate()?.toISOString()||'',
  pageSizes:distinct,formFields:(()=>{try{return doc.getForm().getFields().length}catch{return 0}})()};
}

/** Extract one embedded attachment's bytes so users can download it. */
export async function extractPdfAttachment(bytes:Uint8Array,key:string):Promise<Uint8Array>{
 const doc=await PDFDocument.load(bytes,{updateMetadata:false}),context=doc.context;
 const lookup=(value:PDFObject|undefined)=>context.lookup(value);
 const text=(value:PDFObject|undefined)=>{const object=lookup(value);return object instanceof PDFString||object instanceof PDFHexString||object instanceof PDFName?object.decodeText():''};
 const names=lookup(doc.catalog.get(PDFName.of('Names')));
 if(!(names instanceof PDFDict))throw Error('PDF_ATTACHMENT_NOT_FOUND');
 // Walk the EmbeddedFiles name tree (same shape as readPdfStructure).
 const stack:PDFObject[]=[];const root=lookup(names.get(PDFName.of('EmbeddedFiles')));
 if(root)stack.push(root);
 let spec:PDFObject|undefined;let guard=0;
 while(stack.length&&!spec){
  if(++guard>10000)throw Error('PDF_STRUCTURE_TOO_COMPLEX');
  const node=lookup(stack.pop());
  if(!(node instanceof PDFDict))continue;
  const list=lookup(node.get(PDFName.of('Names')));
  if(list instanceof PDFArray)for(let i=0;i+1<list.size();i+=2)if(text(list.get(i))===key)spec=list.get(i+1);
  const kids=lookup(node.get(PDFName.of('Kids')));
  if(kids instanceof PDFArray)for(let i=0;i<kids.size();i++)stack.push(kids.get(i));
 }
 const specDict=lookup(spec);
 if(!(specDict instanceof PDFDict))throw Error('PDF_ATTACHMENT_NOT_FOUND');
 const ef=lookup(specDict.get(PDFName.of('EF')));
 const stream=ef instanceof PDFDict?lookup(ef.get(PDFName.of('UF'))||ef.get(PDFName.of('F'))):undefined;
 if(!(stream instanceof PDFRawStream))throw Error('PDF_ATTACHMENT_NOT_FOUND');
 return decodePDFRawStream(stream).decode();
}

export type PdfBookmarkEntry={title:string;page:number;depth?:number};

/**
 * Replace the outline with flat/indented entries (page is 1-based).
 * The caller re-reads the result with readPdfStructure and only offers the
 * download when the bookmark count matches, so a malformed outline can
 * never silently replace the user's file.
 */
export async function buildPdfBookmarks(bytes:Uint8Array,entries:PdfBookmarkEntry[]):Promise<Uint8Array>{
 const clean=entries.map(entry=>({title:entry.title.trim().slice(0,200),page:Math.floor(entry.page),depth:Math.max(0,Math.min(6,entry.depth||0))}))
  .filter(entry=>entry.title&&entry.page>=1);
 if(!clean.length)throw Error('PDF_BOOKMARKS_EMPTY');
 const doc=await PDFDocument.load(bytes,{updateMetadata:false});
 const context=doc.context,pages=doc.getPages();
 if(clean.some(entry=>entry.page>pages.length))throw Error('PDF_BOOKMARK_PAGE_OUT_OF_RANGE');
 type Node={entry:typeof clean[number];ref:ReturnType<typeof context.nextRef>;kids:Node[];parent:Node|null};
 const roots:Node[]=[];const stack:Node[]=[];
 for(const entry of clean){
  const node:Node={entry,ref:context.nextRef(),kids:[],parent:null};
  while(stack.length&&stack[stack.length-1].entry.depth>=entry.depth)stack.pop();
  const parent=stack[stack.length-1]||null;
  node.parent=parent;
  (parent?parent.kids:roots).push(node);
  stack.push(node);
 }
 const outlinesRef=context.nextRef();
 const writeNode=(node:Node,siblings:Node[],index:number,parentRef:ReturnType<typeof context.nextRef>)=>{
  const dict=context.obj({});
  dict.set(PDFName.of('Title'),PDFHexString.fromText(node.entry.title));
  dict.set(PDFName.of('Parent'),parentRef);
  const dest=context.obj([pages[node.entry.page-1].ref,PDFName.of('XYZ'),PDFNull,PDFNull,PDFNull]);
  dict.set(PDFName.of('Dest'),dest);
  if(index>0)dict.set(PDFName.of('Prev'),siblings[index-1].ref);
  if(index<siblings.length-1)dict.set(PDFName.of('Next'),siblings[index+1].ref);
  if(node.kids.length){
   dict.set(PDFName.of('First'),node.kids[0].ref);
   dict.set(PDFName.of('Last'),node.kids[node.kids.length-1].ref);
   dict.set(PDFName.of('Count'),PDFNumber.of(node.kids.length));
  }
  context.assign(node.ref,dict);
  node.kids.forEach((kid,kidIndex)=>writeNode(kid,node.kids,kidIndex,node.ref));
 };
 roots.forEach((node,index)=>writeNode(node,roots,index,outlinesRef));
 const outlines=context.obj({});
 outlines.set(PDFName.of('Type'),PDFName.of('Outlines'));
 if(roots.length){
  outlines.set(PDFName.of('First'),roots[0].ref);
  outlines.set(PDFName.of('Last'),roots[roots.length-1].ref);
  outlines.set(PDFName.of('Count'),PDFNumber.of(clean.length));
 }
 context.assign(outlinesRef,outlines);
 doc.catalog.set(PDFName.of('Outlines'),outlinesRef);
 doc.catalog.set(PDFName.of('PageMode'),PDFName.of('UseOutlines'));
 return doc.save({useObjectStreams:true});
}
