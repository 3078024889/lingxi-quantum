export const TEXT_PREVIEW_BYTES=32768;

/** Read a bounded prefix; do not show a broken character when UTF-8 crosses the limit. */
export async function readTextResultPreview(blob:Blob,name:string){
 if(!/\.(txt|csv|md|srt|vtt)$/i.test(name))return null;
 const truncated=blob.size>TEXT_PREVIEW_BYTES;
 const bytes=await blob.slice(0,TEXT_PREVIEW_BYTES).arrayBuffer();
 return {text:new TextDecoder('utf-8').decode(bytes,{stream:truncated}),truncated};
}
