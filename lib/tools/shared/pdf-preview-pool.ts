/** Share a parsed document between visible thumbnails; release after rendering finishes. */
export function createPdfPreviewPool<T extends {destroy:()=>unknown}>(open:(file:File)=>Promise<T>){
 const entries=new WeakMap<File,{document:Promise<T>;readers:number}>();
 return {acquire(file:File){
  let entry=entries.get(file);
  if(!entry){entry={document:Promise.resolve().then(()=>open(file)),readers:0};entries.set(file,entry)}
  const current=entry;current.readers++;let released=false;
  return {document:current.document,release(){
   if(released)return;released=true;
   if(--current.readers===0){
    if(entries.get(file)===current)entries.delete(file);
    void current.document.then(document=>document.destroy()).catch(()=>{});
   }
  }};
 }};
}
