import {PDFArray, PDFDict, PDFDocument, PDFName, PDFRef, PDFStream, PDFString, PDFHexString,type PDFObject} from 'pdf-lib';

export type PdfMetadataSnapshot = {fields: Record<string,string>; xmpStreams: number};

/** Read without getters that create an Info dictionary or refresh timestamps. */
export function inspectPdfMetadata(doc: PDFDocument): PdfMetadataSnapshot {
 const info=doc.context.lookup(doc.context.trailerInfo.Info);
 const fields:Record<string,string>={};
 if(info instanceof PDFDict)for(const [key,value] of info.entries()){
  const resolved=doc.context.lookup(value);
  fields[key.decodeText()]=resolved instanceof PDFString||resolved instanceof PDFHexString?resolved.decodeText():String(resolved??'');
 }
 let xmpStreams=0;
 for(const [,obj] of doc.context.enumerateIndirectObjects()){
  const dict=obj instanceof PDFStream?obj.dict:obj instanceof PDFDict?obj:null;
  if(dict?.has(PDFName.of('Metadata')))xmpStreams++;
 }
 return {fields,xmpStreams};
}

/** Clear document properties and XMP, including page/resource metadata.
 * Page text, visible signatures, annotations, attachments and embedded-image EXIF
 * are separate content; this is not a redaction or complete anonymization tool.
 */
export function clearPdfMetadata(doc:PDFDocument){
 const info=doc.context.trailerInfo.Info;
 delete doc.context.trailerInfo.Info;
 if(info instanceof PDFRef)doc.context.delete(info);
 const metadataRefs:PDFRef[]=[];
 for(const [ref,obj] of doc.context.enumerateIndirectObjects()){
  const dict=obj instanceof PDFStream?obj.dict:obj instanceof PDFDict?obj:null;
  if(!dict)continue;
  const metadata=dict.get(PDFName.of('Metadata'));
  if(metadata instanceof PDFRef)metadataRefs.push(metadata);
  dict.delete(PDFName.of('Metadata'));
  if(dict.get(PDFName.of('Type'))===PDFName.of('Metadata'))metadataRefs.push(ref);
 }
 for(const ref of metadataRefs)doc.context.delete(ref);
 // Batch processing and redaction call this shared entry point directly.
 // Removing dictionary entries alone would leave private orphan objects saved.
 discardUnreachableObjects(doc);
}

/** Saving all parsed objects would retain orphaned data from removed document content.
 * Follow the remaining document roots before removing unreachable objects.
 * Shared values used by annotations or other retained content must survive.
 */
export function discardUnreachableObjects(doc:PDFDocument){
 const refs=new Set<string>(),objects=new Set<PDFObject>();
 const pending=Object.values(doc.context.trailerInfo).filter(Boolean) as PDFObject[];
 let steps=0;
 while(pending.length){
  if(++steps>1_000_000)throw Error('PDF_METADATA_DOCUMENT_TOO_COMPLEX');
  const object=pending.pop()!;
  if(object instanceof PDFRef){
   const key=object.toString();if(refs.has(key))continue;refs.add(key);
   const value=doc.context.lookup(object);if(value)pending.push(value);
   continue;
  }
  if(objects.has(object))continue;objects.add(object);
  if(object instanceof PDFStream)pending.push(object.dict);
  else if(object instanceof PDFDict)for(const [,value]of object.entries())pending.push(value);
  else if(object instanceof PDFArray)for(let i=0;i<object.size();i++)pending.push(object.get(i));
 }
 for(const [ref]of doc.context.enumerateIndirectObjects())if(!refs.has(ref.toString()))doc.context.delete(ref);
}

export async function cleanPdfMetadata(input:ArrayBuffer|Uint8Array){
 const doc=await PDFDocument.load(input,{updateMetadata:false});
 const before=inspectPdfMetadata(doc),pages=doc.getPageCount();
 clearPdfMetadata(doc);
 const bytes=await doc.save();
 const check=await PDFDocument.load(bytes,{updateMetadata:false});
 const after=inspectPdfMetadata(check);
 if(Object.keys(after.fields).length||after.xmpStreams||check.getPageCount()!==pages)throw new Error('PDF_METADATA_VERIFICATION_FAILED');
 return {bytes,before,after,pages};
}
