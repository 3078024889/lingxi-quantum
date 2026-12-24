import {openBoundedArchive,readArchiveText} from './bounded-archive';

function parseXml(raw:string){
 const doc=new DOMParser().parseFromString(raw,'application/xml');
 if(doc.querySelector('parsererror'))throw Error('EPUB_XML_INVALID');
 return doc;
}
function archivePath(base:string,href:string){
 const root='https://epub.invalid/';
 const resolved=new URL(href,new URL(base,root));
 if(resolved.origin!==new URL(root).origin)throw Error('EPUB_EXTERNAL_CHAPTER');
 const path=decodeURIComponent(resolved.pathname.slice(1));
 if(path.split('/').some(part=>part==='..')||path.includes('\\'))throw Error('EPUB_PATH_INVALID');
 return path;
}
function chapterText(raw:string){
 const doc=new DOMParser().parseFromString(raw,'text/html');
 doc.querySelectorAll('script,style,noscript,nav').forEach(node=>node.remove());
 // Keep image meaning in plain text instead of silently dropping it.
 doc.querySelectorAll('img').forEach(node=>{const alt=(node.getAttribute('alt')||'').trim();node.replaceWith(alt?`\n[图：${alt}]\n`:'')});
 doc.querySelectorAll('br').forEach(node=>node.replaceWith('\n'));
 // Structure a reader can scan: headings stand alone, lists keep markers,
 // quotes are indented, definition terms pair with their definitions.
 doc.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach(node=>{node.prepend('\n\n');node.append('\n\n')});
 doc.querySelectorAll('li').forEach(node=>{
  const ordered=node.parentElement?.localName==='ol';
  const index=ordered?Array.from(node.parentElement!.children).filter(c=>c.localName==='li').indexOf(node)+1:0;
  node.prepend(ordered?`${index}. `:'• ');node.append('\n');
 });
 doc.querySelectorAll('blockquote').forEach(node=>{node.prepend('\n');node.append('\n')});
 doc.querySelectorAll('dt').forEach(node=>node.append('：'));
 doc.querySelectorAll('p,div,dd').forEach(node=>node.append('\n\n'));
 // textContent alone joins table columns, turning "Gold | 0.01" into "Gold0.01".
 // Preserve row and column boundaries in plain-text exports and knowledge intake.
 doc.querySelectorAll('tr').forEach(row=>{
  const cells=Array.from(row.children).filter(cell=>cell.localName==='td'||cell.localName==='th');
  if(cells.length)row.replaceWith(cells.map(cell=>(cell.textContent||'').replace(/\s+/g,' ').trim()).join('\t')+'\n');
 });
 return (doc.body.textContent||'').replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
}

/** Both the standalone tool and SASI read the package's declared spine order. */
export async function readEpub(file:File):Promise<{text:string;chapters:number;title:string;author:string}>{
 const zip=await openBoundedArchive(file);
 const container=await readArchiveText(zip,'META-INF/container.xml');
 if(!container)throw Error('EPUB_CONTAINER_MISSING');
 const root=parseXml(container).querySelector('rootfile')?.getAttribute('full-path');
 if(!root)throw Error('EPUB_PACKAGE_MISSING');
 const packagePath=archivePath('',root),raw=await readArchiveText(zip,packagePath);
 if(!raw)throw Error('EPUB_OPF_MISSING');
 const opf=parseXml(raw),manifest=new Map<string,string>();
 opf.querySelectorAll('manifest item').forEach(node=>{
  const id=node.getAttribute('id'),href=node.getAttribute('href');
  if(id&&href)manifest.set(id,href);
 });
 const meta=(name:string)=>Array.from(opf.querySelectorAll('metadata *')).find(n=>n.localName===name)?.textContent?.trim()||'';
 const title=meta('title'),author=meta('creator');
 const parts:string[]=[];
 for(const item of Array.from(opf.querySelectorAll('spine itemref'))){
  if(item.getAttribute('linear')==='no')continue; // cover/nav extras, not reading order
  const href=manifest.get(item.getAttribute('idref')||'');
  if(!href)throw Error('EPUB_SPINE_REFERENCE_MISSING');
  const chapter=await readArchiveText(zip,archivePath(packagePath,href));
  if(chapter===undefined)throw Error('EPUB_CHAPTER_MISSING');
  const text=chapterText(chapter);if(text)parts.push(text);
 }
 if(!parts.length)throw Error('EPUB_NO_TEXT');
 const head=[title,author].filter(Boolean).join('\n');
 return {text:(head?head+'\n\n':'')+parts.join('\n\n'),chapters:parts.length,title,author};
}
