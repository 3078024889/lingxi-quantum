import {cleanPdfMetadata} from './pdf-metadata';
import {validateStaticBatchImage} from './batch-image-client';

export async function cleanPrivacyFile(file:File){
 let blob:Blob;
 if(file.type==='application/pdf'||file.name.toLowerCase().endsWith('.pdf')){
  const {bytes}=await cleanPdfMetadata(await file.arrayBuffer());
  const copy=new Uint8Array(bytes.length);copy.set(bytes);blob=new Blob([copy.buffer],{type:'application/pdf'});
 }else if(file.type.startsWith('image/')){
  await validateStaticBatchImage(file);
  const bitmap=await createImageBitmap(file);
  try{
   const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
   const context=canvas.getContext('2d');if(!context)throw Error('CANVAS_UNAVAILABLE');
   const mime=file.type==='image/png'?'image/png':'image/jpeg';
   if(mime==='image/jpeg'){context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height)}
   context.drawImage(bitmap,0,0);
   blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(Error('EXPORT_FAILED')),mime,.95));
  }finally{bitmap.close?.()}
 }else throw Error('UNSUPPORTED_FILE');
 const extension=blob.type==='application/pdf'?'pdf':blob.type==='image/png'?'png':'jpg';
 return {blob,name:`clean-${file.name.replace(/\.[^.]+$/,'')}.${extension}`,mime:blob.type,size:blob.size};
}
