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
 const blocks=Array.from(doc.getElementsByTagName('*')).filter(node=>
  (node.namespaceURI===TEXT_NS||node.prefix==='text')&&(node.localName==='p'||node.localName==='h')
 ).map(node=>node.textContent||'').filter(text=>text.trim().length>0);
 const text=blocks.join('\n');
 if(!text.trim())throw Error('ODT_NO_TEXT');
 if(text.length>ARCHIVE_LIMITS.textEntryBytes)throw Error('ODT_TEXT_TOO_LARGE');
 return text;
}
