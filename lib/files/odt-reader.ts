import {ARCHIVE_LIMITS,openBoundedArchive,readArchiveText} from './bounded-archive';

const TEXT_NS='urn:oasis:names:tc:opendocument:xmlns:text:1.0';
/** Preserve ODF's explicit whitespace; textContent omits these empty elements. */
export async function readOdtText(file:Blob):Promise<string>{
 const zip=await openBoundedArchive(file),raw=await readArchiveText(zip,'content.xml');
 if(!raw)throw Error('ODT_CONTENT_MISSING');
 const doc=new DOMParser().parseFromString(raw,'application/xml');
 if(doc.querySelector('parsererror'))throw Error('ODT_XML_INVALID');
 let expanded=0;
 for(const node of Array.from(doc.getElementsByTagName('*'))){
  if(node.namespaceURI!==TEXT_NS&&node.prefix!=='text')continue;
  let value:string;
  if(node.localName==='s'){
   const rawCount=node.getAttributeNS(TEXT_NS,'c')??node.getAttribute('text:c')??'1';
   const count=Number(rawCount);
   if(!/^[1-9]\d*$/.test(rawCount)||!Number.isSafeInteger(count)||count>ARCHIVE_LIMITS.textEntryBytes-expanded)throw Error('ODT_TEXT_TOO_LARGE');
   expanded+=count;value=' '.repeat(count);
  }else if(node.localName==='tab')value='\t';
  else if(node.localName==='line-break')value='\n';
  else continue;
  node.replaceWith(doc.createTextNode(value));
 }
 const isText=(node:Element,name:string)=>(node.namespaceURI===TEXT_NS||node.prefix==='text')&&node.localName===name;
 const TABLE_NS='urn:oasis:names:tc:opendocument:xmlns:table:1.0';
 const inTable=(node:Element)=>{let n=node.parentElement;while(n){if(n.namespaceURI===TABLE_NS&&n.localName==='table')return true;n=n.parentElement}return false};
 const listPrefix=(node:Element)=>{
  let n=node.parentElement,depth=0;
  while(n){if(isText(n,'list'))depth++;n=n.parentElement}
  return depth?'  '.repeat(depth-1)+'• ':'';
 };
 const blocks:string[]=[];
 // Walk in document order so tables stay where the author put them.
 for(const node of Array.from(doc.getElementsByTagName('*'))){
  if(node.namespaceURI===TABLE_NS&&node.localName==='table'&&!inTable(node)){
   const rows=Array.from(node.getElementsByTagName('*')).filter(n=>n.namespaceURI===TABLE_NS&&n.localName==='table-row')
    .map(row=>Array.from(row.children).filter(c=>c.namespaceURI===TABLE_NS&&c.localName.startsWith('table-cell'))
     .map(cell=>(cell.textContent||'').replace(/\s+/g,' ').trim()).join('\t'))
    .filter(r=>r.replace(/\t/g,'').trim());
   if(rows.length)blocks.push(rows.join('\n'));
   continue;
  }
  if(inTable(node))continue;
  let anc=node.parentElement,inNote=false;while(anc){if(isText(anc,'note')){inNote=true;break}anc=anc.parentElement}
  if(inNote)continue; // footnotes would otherwise splice into mid-sentence
  if(isText(node,'h')){const t=(node.textContent||'').trim();if(t)blocks.push('\n'+t+'\n')}
  else if(isText(node,'p')){const t=(node.textContent||'').trim();if(t)blocks.push(listPrefix(node)+t)}
 }
 const text=blocks.join('\n').replace(/\n{3,}/g,'\n\n').trim();
 if(!text.trim())throw Error('ODT_NO_TEXT');
 if(text.length>ARCHIVE_LIMITS.textEntryBytes)throw Error('ODT_TEXT_TOO_LARGE');
 return text;
}
