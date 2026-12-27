"use client";
import { ORIGINALS_LIMITS } from "./file-policy";

export type Snapshot = { id:string; parent:string|null; name:string; time:number; sha256:string; file:File };
export type LocalRecord = { id:string; tool:string; started:number; elapsed:number; inputBytes:number; outputBytes:number; error:string|null };
type Store = "snapshots"|"history";
const SNAPSHOT_BYTES = 192 * 1024 * 1024;

async function database():Promise<IDBDatabase>{
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open("lingxifield-originals",1);
    request.onupgradeneeded=()=>{
      request.result.createObjectStore("snapshots",{keyPath:"id"});
      request.result.createObjectStore("history",{keyPath:"id"});
    };
    request.onsuccess=()=>{request.result.onversionchange=()=>request.result.close();resolve(request.result);};
    request.onerror=()=>reject(request.error);
  });
}

async function transaction<T>(name:Store,mode:IDBTransactionMode,execute:(store:IDBObjectStore)=>IDBRequest<T>){
  const db=await database();
  try{
    return await new Promise<T>((resolve,reject)=>{
      const tx=db.transaction(name,mode);
      const result=execute(tx.objectStore(name));
      tx.oncomplete=()=>resolve(result.result);
      tx.onabort=()=>reject(tx.error||Error("LOCAL_STORAGE_FAILED"));
    });
  }finally{db.close();}
}
export const listSnapshots=()=>transaction<Snapshot[]>("snapshots","readonly",store=>store.getAll());
export const listOriginalsHistory=()=>transaction<LocalRecord[]>("history","readonly",store=>store.getAll());
export const recordOriginalsJob=(record:LocalRecord)=>transaction("history","readwrite",store=>store.put(record));
export const eraseOriginalsHistory=()=>transaction("history","readwrite",store=>store.clear());

export async function removeSnapshot(id:string){
  const db=await database();
  try{
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction("snapshots","readwrite");
      const store=tx.objectStore("snapshots");
      let blocked=false;
      const pending=store.getAll();
      pending.onsuccess=()=>{
        if((pending.result as Snapshot[]).some(row=>row.parent===id)){
          blocked=true;
          tx.abort();
        }else store.delete(id);
      };
      tx.oncomplete=()=>resolve();
      tx.onabort=()=>reject(blocked?Error("SNAPSHOT_HAS_CHILDREN"):tx.error||Error("LOCAL_STORAGE_FAILED"));
    });
  }finally{db.close();}
}

export async function writeSnapshot(snapshot:Snapshot){
  if(snapshot.file.size>ORIGINALS_LIMITS.bytesPerFile)throw Error("FILE_SIZE_LIMIT");
  const db=await database();
  try{
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction("snapshots","readwrite");
      const store=tx.objectStore("snapshots");
      const pending=store.getAll();
      let issue:Error|undefined;
      pending.onsuccess=()=>{
        const snapshots=pending.result as Snapshot[];
        if(snapshot.parent&&!snapshots.some(row=>row.id===snapshot.parent)){
          issue=Error("SNAPSHOT_PARENT_MISSING");tx.abort();return;
        }
        if(snapshots.length>=80||snapshots.reduce((sum,row)=>sum+row.file.size,snapshot.file.size)>SNAPSHOT_BYTES){
          issue=Error("SNAPSHOT_LIMIT");tx.abort();return;
        }
        store.add(snapshot);
      };
      tx.oncomplete=()=>resolve();
      tx.onabort=()=>reject(issue||tx.error||Error("LOCAL_STORAGE_FAILED"));
    });
  }finally{db.close();}
}
