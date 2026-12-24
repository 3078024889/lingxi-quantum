import {openBoundedArchive,readArchiveText} from '@/lib/files/bounded-archive';
import {PDFDocument} from 'pdf-lib';
import {openPdf,renderPdfPage,canvasToBlob} from '@/lib/tools/pdf-render-client';
import type {TranslationSegment} from '@/lib/tools/document-translation-contract';
import {subtitleBlocks,rebuildSubtitles} from './subtitle-document';

type PdfBlock={id:string;x:number;y:number;width:number;height:number;fontSize:number};
export type TranslationDocument={segments:TranslationSegment[];finish:(values:Map<string,string>,layout:'layout'|'bilingual',signal:AbortSignal)=>Promise<Blob>;dispose:()=>void;pages:number};
const checkpoint=(signal:AbortSignal)=>{if(signal.aborted)throw Error('TRANSLATION_CANCELLED')};
const needsTranslation=(text:string)=>/[\p{L}]/u.test(text);
const translatedValue=(values:Map<string,string>,id:string)=>id.split('|').map(key=>{const text=values.get(key);if(!text)throw Error('TRANSLATION_INCOMPLETE');return text}).join(' ');

/** Legacy OLE/CFB (.doc/.ppt/.xls): extract main text stream in-browser, no upload. */
function cfbStreams(bytes:Uint8Array):Map<string,Uint8Array>{
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(bytes.length<512||view.getUint32(0,true)!==0xe011cfd0)throw Error('DOCUMENT_FORMAT_UNSUPPORTED');
 const sectorSize=1<<view.getUint16(30,true),miniSize=1<<view.getUint16(32,true);
 const fatSectors=view.getUint32(44,true),firstDir=view.getInt32(48,true),miniCutoff=view.getUint32(56,true);
 const firstMiniFat=view.getInt32(60,true),miniFatCount=view.getUint32(64,true),firstDifat=view.getInt32(68,true);
 const sector=(id:number)=>bytes.subarray(512+id*sectorSize,512+(id+1)*sectorSize);
 const difat:number[]=[];for(let i=0;i<109;i++){const id=view.getInt32(76+i*4,true);if(id>=0)difat.push(id)}
 let next=firstDifat,guard=0;
 while(next>=0&&guard++<100){const sec=sector(next),v=new DataView(sec.buffer,sec.byteOffset,sec.byteLength);for(let i=0;i<sectorSize/4-1;i++){const id=v.getInt32(i*4,true);if(id>=0)difat.push(id)}next=v.getInt32(sectorSize-4,true)}
 const fat:number[]=[];
 for(const id of difat.slice(0,Math.max(fatSectors,1))){const sec=sector(id),v=new DataView(sec.buffer,sec.byteOffset,sec.byteLength);for(let i=0;i<sectorSize/4;i++)fat.push(v.getInt32(i*4,true))}
 const chain=(start:number,table:number[],size:number,read:(id:number)=>Uint8Array)=>{
  const parts:Uint8Array[]=[];let id=start,steps=0;
  while(id>=0&&steps++<100000){parts.push(read(id));id=table[id]??-1}
  const out=new Uint8Array(parts.length*size);parts.forEach((part,i)=>out.set(part.subarray(0,size),i*size));return out;
 };
 const dirBytes=chain(firstDir,fat,sectorSize,sector);
 const entries:Array<{name:string;type:number;start:number;size:number}>=[];
 for(let off=0;off+128<=dirBytes.length;off+=128){
  const v=new DataView(dirBytes.buffer,dirBytes.byteOffset+off,128);
  const nameLen=v.getUint16(64,true);if(nameLen<2)continue;
  const name=new TextDecoder('utf-16le').decode(dirBytes.subarray(off,off+nameLen-2));
  entries.push({name,type:dirBytes[off+66],start:v.getInt32(116,true),size:v.getUint32(120,true)});
 }
 const root=entries.find(e=>e.type===5);
 const miniStream=root?chain(root.start,fat,sectorSize,sector).subarray(0,root.size):new Uint8Array();
 const miniFat:number[]=[];
 if(firstMiniFat>=0){const mf=chain(firstMiniFat,fat,sectorSize,sector);const v=new DataView(mf.buffer,mf.byteOffset,mf.byteLength);for(let i=0;i<Math.min(mf.length/4,miniFatCount*sectorSize/4);i++)miniFat.push(v.getInt32(i*4,true))}
 const streams=new Map<string,Uint8Array>();
 for(const entry of entries){
  if(entry.type!==2)continue;
  const data=entry.size<miniCutoff&&miniStream.length
   ?chain(entry.start,miniFat,miniSize,id=>miniStream.subarray(id*miniSize,(id+1)*miniSize))
   :chain(entry.start,fat,sectorSize,sector);
  streams.set(entry.name,data.subarray(0,entry.size));
 }
 return streams;
}
function legacyParagraphs(stream:Uint8Array):string[]{
 const text=new TextDecoder('utf-16le',{fatal:false}).decode(stream);
 const runs=text.split(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]+/)
  .flatMap(part=>part.split(/\r+/))
  .map(part=>part.replace(/[\u0007\t]+/g,' ').trim())
  .filter(part=>part.length>=3&&(/\s/.test(part)||(/[\u4e00-\u9fff]/.test(part)&&part.length>=6))&&/\p{L}/u.test(part)&&([...part].filter(c=>/[\p{L}\p{N} .,;:!?'"()\-/@%&]/u.test(c)).length/part.length)>.85);
 return [...new Set(runs)].slice(0,4000);
}

export async function prepareTranslationDocument(file:File,signal:AbortSignal):Promise<TranslationDocument>{
 checkpoint(signal);if(file.size>40*1024*1024)throw Error('DOCUMENT_TOO_LARGE');
 const ext=file.name.split('.').pop()?.toLowerCase(),segments:TranslationSegment[]=[];
 const add=(text:string)=>{
  if(text.length>100000||segments.length>=4000)throw Error('DOCUMENT_TOO_LARGE');const ids:string[]=[];
  const chars=Array.from(text);for(let start=0;start<chars.length;start+=1200){const id=`s${segments.length}`;segments.push({id,text:chars.slice(start,start+1200).join('')});ids.push(id);if(segments.length>4000)throw Error('DOCUMENT_TOO_LARGE')}
  return ids.join('|');
 };
 const noDispose=()=>{};
 if(['txt','md','srt','vtt'].includes(ext||'')){
  const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
  if(ext==='srt'||ext==='vtt'){
   const blocks=subtitleBlocks(text),ids=new Map<number,string>();
   blocks.forEach((block,i)=>{if(block.text!==null&&needsTranslation(block.text))ids.set(i,add(block.text))});
   return {segments,pages:0,dispose:noDispose,finish:async(values,_layout,s)=>{
    checkpoint(s);const translations=new Map<number,string>();
    blocks.forEach((block,i)=>{if(block.text!==null)translations.set(i,ids.has(i)?translatedValue(values,ids.get(i)!):block.text)});
    return new Blob([rebuildSubtitles(blocks,translations)],{type:ext==='vtt'?'text/vtt;charset=utf-8':'application/x-subrip;charset=utf-8'});
   }};
  }
  const pieces=text.split(/(\r?\n)/),ids=new Map<number,string>();
  pieces.forEach((line,i)=>{if(needsTranslation(line))ids.set(i,add(line))});
  return {segments,pages:0,dispose:noDispose,finish:async(values,_layout,s)=>{checkpoint(s);return new Blob([pieces.map((line,i)=>ids.has(i)?translatedValue(values,ids.get(i)!):line).join('')],{type:'text/plain;charset=utf-8'})}};
 }
 if(['docx','pptx','xlsx','odt','epub'].includes(ext||'')){
  const zip=await openBoundedArchive(file);
  const entries=Object.values(zip.files);let expanded=0;
  if(entries.length>5000)throw Error('DOCUMENT_TOO_LARGE');
  for(const entry of entries){expanded+=Number((entry as unknown as {_data?:{uncompressedSize:number}})._data?.uncompressedSize||0);if(expanded>160*1024*1024)throw Error('DOCUMENT_TOO_LARGE')}
  const parts:Array<{path:string;dom:Document;nodes:Array<{node:Node;id:string;prefix:string;suffix:string}>}>=[];
  for(const entry of entries){
   checkpoint(signal);
   const path=entry.name;
   const allowed=ext==='docx'?/^word\/(document|header\d+|footer\d+|footnotes|endnotes)\.xml$/.test(path):ext==='pptx'?/^ppt\/(slides\/slide\d+|notesSlides\/notesSlide\d+)\.xml$/.test(path):ext==='xlsx'?/^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/.test(path):ext==='odt'?path==='content.xml':/\.(xhtml|html|htm)$/i.test(path);
   if(!allowed)continue;
   const xml=(await readArchiveText(zip,path))||'';if(/<!ENTITY|<!DOCTYPE[^>]*\[/i.test(xml))throw Error('DOCUMENT_XML_UNSUPPORTED');
   const dom=new DOMParser().parseFromString(xml,'application/xml');if(dom.querySelector('parsererror'))throw Error('DOCUMENT_XML_INVALID');
   const nodes:Array<{node:Node;id:string;prefix:string;suffix:string}>=[];
   const textNames=ext==='odt'?['p','h']:ext==='epub'?['p','h1','h2','h3','h4','h5','h6','li','title','td','th','figcaption']:['t'];
   const walker=dom.createTreeWalker(dom,NodeFilter.SHOW_TEXT);
   for(let node=walker.nextNode();node;node=walker.nextNode()){
    let parent=node.parentElement,allowed=false,blocked=false;
    for(;parent;parent=parent.parentElement){if(textNames.includes(parent.localName))allowed=true;if(['script','style','math','oMath','oMathPara','code','pre'].includes(parent.localName))blocked=true}
    if(!allowed||blocked||!needsTranslation(node.textContent||''))continue;
    // Spreadsheet formulas, styles, relationships and dimensions remain untouched.
    const text=node.textContent||'';nodes.push({node,id:add(text),prefix:text.match(/^\s*/)?.[0]||'',suffix:text.match(/\s*$/)?.[0]||''});
   }
   if(nodes.length)parts.push({path,dom,nodes});
  }
  return {segments,pages:0,dispose:noDispose,finish:async(values,_layout,s)=>{
   for(const part of parts){checkpoint(s);for(const item of part.nodes){item.node.textContent=item.prefix+translatedValue(values,item.id).trim()+item.suffix;if(item.node.parentElement?.localName==='t')item.node.parentElement.setAttribute('xml:space','preserve')}zip.file(part.path,new XMLSerializer().serializeToString(part.dom))}
   return zip.generateAsync({type:'blob',mimeType:file.type||'application/octet-stream',compression:'DEFLATE'});
  }};
 }
 if(['doc','ppt','xls'].includes(ext||'')){
  const streams=cfbStreams(new Uint8Array(await file.arrayBuffer()));
  const wanted=ext==='doc'?['WordDocument']:ext==='ppt'?['PowerPoint Document']:['Workbook','Book'];
  const stream=wanted.map(name=>streams.get(name)).find(Boolean);
  if(!stream)throw Error('DOCUMENT_FORMAT_UNSUPPORTED');
  const paragraphs=legacyParagraphs(stream).filter(needsTranslation);
  if(!paragraphs.length)throw Error('NO_TEXT');
  const ids=paragraphs.map(text=>add(text));
  return {segments,pages:0,dispose:noDispose,finish:async(values,_layout,s)=>{
   checkpoint(s);
   return new Blob([ids.map(id=>translatedValue(values,id)).join('\n\n')],{type:'text/plain;charset=utf-8'});
  }};
 }
 if(ext!=='pdf')throw Error('DOCUMENT_FORMAT_UNSUPPORTED');
 const pdf=await openPdf(file),blocks:PdfBlock[][]=[];
 const dispose=()=>{void pdf.destroy()};
 try{
  if(pdf.numPages>200)throw Error('DOCUMENT_TOO_LARGE');
  for(let n=1;n<=pdf.numPages;n++){
   checkpoint(signal);const page=await pdf.getPage(n),viewport=page.getViewport({scale:1}),content=await page.getTextContent();
   if(viewport.width*viewport.height*4>16000000||Math.max(viewport.width,viewport.height)*2>8192)throw Error('DOCUMENT_TOO_LARGE');
   const lines:Array<{text:string;x:number;y:number;width:number;height:number;fontSize:number}>=[];
   for(const item of content.items){
    if(!('str' in item)||!item.str.trim())continue;
    const [a,b,c,d,e,f]=item.transform;
    if(Math.abs(b)>.01||Math.abs(c)>.01||viewport.rotation!==0)throw Error('PDF_ROTATED_TEXT_UNSUPPORTED');
    const size=Math.max(Math.abs(a),Math.abs(d)),x=e,y=viewport.height-f-size*.9,width=item.width;
    const previous=lines.at(-1);
    if(previous&&Math.abs(previous.y-y)<size*.25&&x>=previous.x&&x-previous.x-previous.width<size*1.5){previous.text+=' '+item.str;previous.width=x+width-previous.x;previous.height=Math.max(previous.height,size*1.2)}
    else lines.push({text:item.str,x,y,width,height:size*1.2,fontSize:size});
   }
   const groups:typeof lines=[];
   for(const line of lines){
    const previous=groups.at(-1),gap=previous?line.y-previous.y-previous.height:0;
    if(previous&&Math.abs(previous.x-line.x)<line.fontSize&&gap>=-line.fontSize*.3&&gap<line.fontSize*.8&&Math.abs(previous.fontSize-line.fontSize)<1.5){previous.text+='\n'+line.text;previous.width=Math.max(previous.width,line.width);previous.height=line.y+line.height-previous.y}
    else groups.push({...line});
   }
   blocks.push(groups.filter(line=>needsTranslation(line.text)).map(line=>({id:add(line.text),x:line.x,y:line.y,width:line.width,height:line.height,fontSize:line.fontSize})));
  }
  if(!segments.length)throw Error('PDF_SCAN_NEEDS_OCR');
 }catch(e){dispose();throw e}
 return {segments,pages:pdf.numPages,dispose,finish:async(values,layout,s)=>{
  const out=await PDFDocument.create();
  const original=layout==='bilingual'?await PDFDocument.load(await file.arrayBuffer()):null;
  let expectedPages=0;
  async function addImagePage(canvas:HTMLCanvasElement){
   const image=await out.embedPng(await (await canvasToBlob(canvas,'image/png')).arrayBuffer());
   const page=out.addPage([canvas.width/2,canvas.height/2]);
   page.drawImage(image,{x:0,y:0,width:canvas.width/2,height:canvas.height/2});
   expectedPages++;
  }
  async function addReadablePages(canvas:HTMLCanvasElement,parts:string[]){
   const ctx=canvas.getContext('2d')!;
   const inset=Math.min(48,Math.floor(Math.min(canvas.width,canvas.height)*.1));
   const size=Math.max(2,Math.min(27,Math.floor((canvas.height-2*inset)/2),Math.floor((canvas.width-2*inset)/3)));
   const lineHeight=Math.max(1,Math.ceil(size*1.4));
   const maxWidth=canvas.width-2*inset;
   let y=inset;
   function reset(){
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#14171c';ctx.font=`${size}px Arial, "Microsoft YaHei", "PingFang SC", sans-serif`;
    ctx.textBaseline='top';y=inset;
   }
   async function drawLine(line:string){
    checkpoint(s);
    if(y+lineHeight>canvas.height-inset&&y>inset){await addImagePage(canvas);reset()}
    ctx.direction=/[\u0600-\u06FF]/.test(line)?'rtl':'ltr';
    ctx.textAlign=ctx.direction==='rtl'?'right':'left';
    ctx.fillText(line,ctx.direction==='rtl'?canvas.width-inset:inset,y,maxWidth);
    y+=lineHeight;
   }
   reset();
   for(const part of parts){
    for(const paragraph of part.split(/\r?\n/)){
     let line='';
     for(const token of paragraph.split(/(\s+)/)){
      if(line&&ctx.measureText(line+token).width>maxWidth){await drawLine(line);line=''}
      if(ctx.measureText(token).width<=maxWidth){line+=token;continue}
      for(const character of token){
       if(line&&ctx.measureText(line+character).width>maxWidth){await drawLine(line);line=''}
       line+=character;
      }
     }
     if(line.trim())await drawLine(line.trim());
    }
    y+=Math.floor(lineHeight/2);
   }
   await addImagePage(canvas);
  }
  for(let n=1;n<=pdf.numPages;n++){
   checkpoint(s);const rendered=await renderPdfPage(pdf,n,2),canvas=rendered.canvas,ctx=canvas.getContext('2d')!;
   if(original){const [copy]=await out.copyPages(original,[n-1]);out.addPage(copy);expectedPages++;}
   try{
    for(const block of blocks[n-1]){
     const x=Math.max(0,block.x*2-1),y=Math.max(0,block.y*2-1),w=Math.min(canvas.width-x,block.width*2+2),h=Math.min(canvas.height-y,block.height*2+2);
     if(w<=0||h<=0)throw Error('PDF_LAYOUT_REVIEW_REQUIRED');
     // Approximate the local background by the most frequent sampled color.
     const pixels=ctx.getImageData(Math.floor(x),Math.floor(y),Math.max(1,Math.floor(w)),Math.max(1,Math.floor(h))).data,colors=new Map<string,number>();
     for(let i=0;i<pixels.length;i+=16){const key=`${pixels[i]},${pixels[i+1]},${pixels[i+2]}`;colors.set(key,(colors.get(key)||0)+1)}
     const dominant=[...colors].sort((a,b)=>b[1]-a[1])[0][0].split(',').map(Number);
     const translated=translatedValue(values,block.id);let size=block.fontSize*2,lines:string[]=[];
     const font=(v:number)=>`${v}px "Arial","Microsoft YaHei","PingFang SC",sans-serif`;
     const characters=Array.from(translated.replace(/\s*\n\s*/g,' '));
     const wrap=()=>{ctx.font=font(size);const maxLines=Math.floor((h-2)/(size*1.18));if(maxLines<1)return null;const result:string[]=[];let line='';for(const char of characters){if(ctx.measureText(line+char).width>w-2){if(!line)return null;result.push(line.trim());if(result.length>=maxLines||ctx.measureText(char).width>w-2)return null;line=char}else line+=char}if(line)result.push(line.trim());return result};
     for(;size>=12;size-=.5){const candidate=wrap();if(candidate){lines=candidate;break}}
     if(size<12)throw Error('PDF_LAYOUT_REVIEW_REQUIRED');
     ctx.fillStyle=`rgb(${dominant.join(',')})`;ctx.fillRect(x,y,w,h);ctx.fillStyle=dominant.reduce((a,b)=>a+b,0)>384?'#111':'#fff';ctx.font=font(size);ctx.textBaseline='top';ctx.direction=/[\u0600-\u06FF]/.test(translated)?'rtl':'ltr';ctx.textAlign=ctx.direction==='rtl'?'right':'left';
     lines.forEach((line,i)=>ctx.fillText(line,ctx.direction==='rtl'?x+w-1:x+1,y+1+i*size*1.18));
    }
    await addImagePage(canvas);
   }catch(error){
    if(!original||!(error instanceof Error)||error.message!=='PDF_LAYOUT_REVIEW_REQUIRED')throw error;
    await addReadablePages(canvas,blocks[n-1].map(block=>translatedValue(values,block.id)));
   }finally{canvas.width=canvas.height=1}
  }
  const bytes=await out.save();checkpoint(s);const verified=await PDFDocument.load(bytes);if(verified.getPageCount()!==expectedPages||expectedPages<pdf.numPages*(original?2:1))throw Error('TRANSLATION_OUTPUT_INVALID');
  return new Blob([new Uint8Array(bytes)],{type:'application/pdf'});
 }};
}
