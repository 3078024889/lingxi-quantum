"use client";
import type { OriginalsTask } from "./originals.worker";
import { ORIGINALS_LIMITS } from "./file-policy";

export function runOriginalsJob<T>(input:OriginalsTask,signal:AbortSignal,onProgress?:(done:number,total:number)=>void):Promise<T>{
  return new Promise((resolve,reject)=>{
    if(signal.aborted){reject(Error("JOB_CANCELLED"));return;}
    const worker=new Worker(new URL("./originals.worker.ts",import.meta.url),{type:"module"});
    const timeout=setTimeout(()=>fail("JOB_TIMED_OUT"),ORIGINALS_LIMITS.timeout);
    function stop(){
      clearTimeout(timeout);worker.terminate();
      signal.removeEventListener("abort",cancel);
    }
    function fail(message:string){stop();reject(Error(message));}
    function cancel(){fail("JOB_CANCELLED");}
    signal.addEventListener("abort",cancel,{once:true});
    worker.onerror=()=>fail("WORKER_FAILED");
    worker.onmessageerror=()=>fail("WORKER_RESPONSE_INVALID");
    worker.onmessage=({data})=>{
      if(data.status==="progress"){onProgress?.(data.done,data.total);return;}
      if(data.status==="error"){fail(data.message);return;}
      stop();resolve(data.output as T);
    };
    try{worker.postMessage(input);}catch{fail("WORKER_START_FAILED");}
  });
}
