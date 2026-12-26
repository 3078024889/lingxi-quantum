import {openBoundedArchive,readArchiveText} from '@/lib/files/bounded-archive';
import {PDFDocument} from 'pdf-lib';
import {loadPdfJs,openPdf,renderPdfPage,canvasToBlob} from '@/lib/tools/pdf-render-client';
import type {TranslationSegment} from '@/lib/tools/document-translation-contract';
import {subtitleBlocks,rebuildSubtitles} from './subtitle-document';
import {addPdfSearchableText,type PdfSearchLine} from './pdf-searchable-text';

type PdfText={text:string;x:number;y:number;width:number;height:number;fontSize:number;bodyX?:number};
type PdfBlock=Omit<PdfText,'text'>&{id:string;literal:string};
export type PdfTranslationLayout='flow'|'layout'|'bilingual';
export type TranslationDocument={segments:TranslationSegment[];finish:(values:Map<string,string>,layout:PdfTranslationLayout,signal:AbortSignal)=>Promise<Blob>;dispose:()=>void;pages:number;ocrPages?:number[];ocrReviewPages?:number[];flowText?:(values:Map<string,string>,signal:AbortSignal)=>string};
type PdfPreparationOptions={layout?:PdfTranslationLayout;source?:string;ocrReviewText?:(page:number)=>string;onOcr?:(page:number,total:number)=>void};
const ocrLanguages:Record<string,string>={zh:'chi_sim+chi_tra+eng',en:'eng',ja:'jpn+eng',ko:'kor+eng',fr:'fra+eng',de:'deu+eng',es:'spa+eng',pt:'por+eng',ar:'ara+eng'};
const checkpoint=(signal:AbortSignal)=>{if(signal.aborted)throw Error('TRANSLATION_CANCELLED')};
const needsTranslation=(text:string)=>/[\p{L}]/u.test(text);
const translatedValue=(values:Map<string,string>,id:string)=>id.split('|').map(key=>{const text=values.get(key);if(!text)throw Error('TRANSLATION_INCOMPLETE');return text}).join(' ');
export async function prepareTranslationDocument(file:File,signal:AbortSignal,options:PdfPreparationOptions={}):Promise<TranslationDocument>{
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
 if(ext!=='pdf')throw Error('DOCUMENT_FORMAT_UNSUPPORTED');
 const pdf=await openPdf(file),blocks:PdfBlock[][]=[],dimensions:{width:number;height:number}[]=[],ocrPages:number[]=[],ocrReviewPages:number[]=[];
 const flow=options.layout==='flow';
 let ocr:Awaited<ReturnType<typeof import('./ocr-runtime').createOcrWorker>>|undefined;
 const dispose=()=>{void pdf.destroy()};
 try{
  if(pdf.numPages>200)throw Error('DOCUMENT_TOO_LARGE');
  for(let n=1;n<=pdf.numPages;n++){
   checkpoint(signal);const page=await pdf.getPage(n),viewport=page.getViewport({scale:1}),content=await page.getTextContent();
   dimensions.push({width:viewport.width,height:viewport.height});
   if(viewport.width*viewport.height*4>16000000||Math.max(viewport.width,viewport.height)*2>8192)throw Error('DOCUMENT_TOO_LARGE');
   const lines:PdfText[]=[];
   for(const item of content.items){
    if(!('str' in item)||!item.str.trim())continue;
    const [a,b,c,d,e,f]=item.transform;
    if(!flow&&(Math.abs(b)>.01||Math.abs(c)>.01||viewport.rotation!==0))throw Error('PDF_ROTATED_TEXT_UNSUPPORTED');
    const size=Math.max(Math.abs(a),Math.abs(d)),x=e,y=viewport.height-f-size*.9,width=item.width;
    const previous=lines.at(-1);
    if(previous&&Math.abs(previous.y-y)<size*.25&&x>=previous.x&&x-previous.x-previous.width<size*1.5){
     const gap=x-previous.x-previous.width;
     const join=flow&&gap<size*.12&&!/\s$/u.test(previous.text)&&!/^\s/u.test(item.str)?'':' ';
     if(flow&&/^[●•▪◦]$/u.test(previous.text.trim()))previous.bodyX=x;
     previous.text+=join+item.str;previous.width=Math.max(previous.width,x+width-previous.x);previous.height=Math.max(previous.height,size*1.2);
    }
    else lines.push({text:item.str,x,y,width,height:size*1.2,fontSize:size});
   }
   const groups:typeof lines=[];
   for(const line of lines){
    const previous=groups.at(-1),gap=previous?line.y-previous.y-previous.height:0;
    const sameParagraph=previous&&Math.abs((previous.bodyX??previous.x)-line.x)<line.fontSize&&
     !line.bodyX&&gap>=-line.fontSize*.3&&gap<line.fontSize*.8&&Math.abs(previous.fontSize-line.fontSize)<1.5;
    if(sameParagraph){previous.text+=(flow?' ':'\n')+line.text.trim();previous.width=Math.max(previous.width,line.x+line.width-previous.x);previous.height=line.y+line.height-previous.y}
    else groups.push({...line});
   }
   const nativeText=groups.map(group=>group.text).join(' ');
   if(Array.from(nativeText.matchAll(/\p{L}/gu)).length<64){
    const {OPS}=await loadPdfJs(),operators=await page.getOperatorList();
    const hasImage=operators.fnArray.some((op:number)=>op===OPS.paintImageXObject||op===OPS.paintInlineImageXObject||op===OPS.paintImageXObjectRepeat||op===OPS.paintInlineImageXObjectGroup);
    if(hasImage){
     if(!flow)throw Error(`PDF_SCAN_NEEDS_OCR:${n}`);
     options.onOcr?.(n,pdf.numPages);
     const source=options.source??'auto';
     if(source==='auto'&&!needsTranslation(nativeText))throw Error(`PDF_OCR_SOURCE_REQUIRED:${n}`);
     if(!ocr){
      const {createOcrWorker}=await import('./ocr-runtime');
      ocr=await createOcrWorker(ocrLanguages[source]??'eng',{signal});
     }
     const {canvas}=await renderPdfPage(pdf,n,2);
     try{
      const recognized=await ocr.recognize(canvas,{}, {text:true,blocks:true});
      checkpoint(signal);
      const normalize=(v:string)=>v.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
      const native=normalize(nativeText);
      const extra=recognized.data.blocks?.flatMap(block=>block.paragraphs.flatMap(paragraph=>paragraph.lines))??[];
      let uncertain=extra.length===0;
      for(const line of extra){
       const text=line.text.trim(),key=normalize(text);
       if(!key||native.includes(key))continue;
       // Decorative image details often produce words that OCR itself cannot verify.
       // Keep a review marker on this source page without sending those words to the translator.
       if(line.confidence<55){uncertain=true;continue;}
       const {x0,x1,y0,y1}=line.bbox;
       groups.push({text,x:x0/2,y:y0/2,width:(x1-x0)/2,height:(y1-y0)/2,fontSize:(y1-y0)/2});
      }
      groups.sort((a,b)=>a.y-b.y||a.x-b.x);
      ocrPages.push(n);
      if(uncertain)ocrReviewPages.push(n);
     }finally{canvas.width=canvas.height=1}
    }
   }
   blocks.push(groups.filter(line=>flow||needsTranslation(line.text)).map(({text,...box})=>({
    ...box,id:needsTranslation(text)?add(text):'',literal:text,
   })));
  }
  if(!segments.length)throw Error('PDF_SCAN_NEEDS_OCR');
 }catch(e){dispose();throw e}finally{await ocr?.terminate().catch(()=>{})}
 function readableParts(n:number,values:Map<string,string>){
  const parts=blocks[n-1].map(block=>block.id?translatedValue(values,block.id):block.literal);
  if(ocrReviewPages.includes(n))parts.push(options.ocrReviewText?.(n)??`[Check the original on page ${n}: some image text could not be reliably read.]`);
  return parts;
 }
 function flowText(values:Map<string,string>,signal:AbortSignal){
  return blocks.map((_,index)=>{
   checkpoint(signal);
   return readableParts(index+1,values).join("\n\n");
  }).join("\n\n\f\n\n");
 }
 return {segments,pages:pdf.numPages,ocrPages,ocrReviewPages,dispose,flowText,finish:async(values,layout,s)=>{
  const out=await PDFDocument.create();
  const original=layout==='bilingual'?await PDFDocument.load(await file.arrayBuffer()):null;
  const searchPages:Parameters<typeof addPdfSearchableText>[1]=[];
  let expectedPages=0;
  function paintSearchLine(ctx:CanvasRenderingContext2D,lines:PdfSearchLine[],text:string,anchor:number,top:number,size:number,maxWidth:number){
   const width=Math.min(maxWidth,ctx.measureText(text).width);
   ctx.fillText(text,anchor,top,maxWidth);
   lines.push({text,width:width/2,x:(ctx.direction==='rtl'?anchor-width:anchor)/2,
    baseline:(ctx.canvas.height-top-size)/2,size:size/2});
  }
  async function addImagePage(canvas:HTMLCanvasElement,lines:PdfSearchLine[]){
   const image=await out.embedPng(await (await canvasToBlob(canvas,'image/png')).arrayBuffer());
   const page=out.addPage([canvas.width/2,canvas.height/2]);
   page.drawImage(image,{x:0,y:0,width:canvas.width/2,height:canvas.height/2});
   searchPages.push({page,lines});
   expectedPages++;
  }
  async function addReadablePages(canvas:HTMLCanvasElement,parts:string[]){
   const ctx=canvas.getContext('2d')!;
   const inset=Math.min(48,Math.floor(Math.min(canvas.width,canvas.height)*.1));
   const size=Math.max(2,Math.min(27,Math.floor((canvas.height-2*inset)/2),Math.floor((canvas.width-2*inset)/3)));
   const lineHeight=Math.max(1,Math.ceil(size*1.4));
   const maxWidth=canvas.width-2*inset;
   let y=inset;
   let searchLines:PdfSearchLine[]=[];
   function reset(){
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#14171c';ctx.font=`${size}px Arial, "Microsoft YaHei", "PingFang SC", sans-serif`;
    ctx.textBaseline='top';y=inset;
   }
   async function drawLine(line:string){
    checkpoint(s);
    if(y+lineHeight>canvas.height-inset&&y>inset){await addImagePage(canvas,searchLines);searchLines=[];reset()}
    ctx.direction=/[\u0600-\u06FF]/.test(line)?'rtl':'ltr';
    ctx.textAlign=ctx.direction==='rtl'?'right':'left';
    paintSearchLine(ctx,searchLines,line,ctx.direction==='rtl'?canvas.width-inset:inset,y,size,maxWidth);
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
   await addImagePage(canvas,searchLines);
  }
  for(let n=1;n<=pdf.numPages;n++){
   checkpoint(s);
   if(layout==='flow'){
    const {width,height}=dimensions[n-1],canvas=document.createElement('canvas');
    canvas.width=Math.ceil(width*2);canvas.height=Math.ceil(height*2);
    const parts=readableParts(n,values);
    try{await addReadablePages(canvas,parts)}
    finally{canvas.width=canvas.height=1}
    continue;
   }
   const rendered=await renderPdfPage(pdf,n,2),canvas=rendered.canvas,ctx=canvas.getContext('2d')!;
   if(original){const [copy]=await out.copyPages(original,[n-1]);out.addPage(copy);expectedPages++;}
   try{
    const searchLines:PdfSearchLine[]=[];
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
     lines.forEach((line,i)=>paintSearchLine(ctx,searchLines,line,ctx.direction==='rtl'?x+w-1:x+1,y+1+i*size*1.18,size,w-2));
    }
    await addImagePage(canvas,searchLines);
   }catch(error){
    if(!original||!(error instanceof Error)||error.message!=='PDF_LAYOUT_REVIEW_REQUIRED')throw error;
    await addReadablePages(canvas,blocks[n-1].map(block=>translatedValue(values,block.id)));
   }finally{canvas.width=canvas.height=1}
  }
  checkpoint(s);addPdfSearchableText(out,searchPages);
  const bytes=await out.save();checkpoint(s);const verified=await PDFDocument.load(bytes);if(verified.getPageCount()!==expectedPages||expectedPages<pdf.numPages*(original?2:1))throw Error('TRANSLATION_OUTPUT_INVALID');
  return new Blob([new Uint8Array(bytes)],{type:'application/pdf'});
 }};
}
