import { identifyFile, fingerprintFile } from "./file-policy";
import { inspectDelivery } from "./delivery-inspection";
import { runRecipe } from "./recipe-engine";
import { scanAssets } from "./asset-scan";

export type OriginalsTask =
  | {operation:"recipe";files:File[];recipe:unknown}
  | {operation:"delivery";files:File[];byteLimit:number}
  | {operation:"assets";files:File[]}
  | {operation:"identify";file:File};

self.onmessage=async (event:MessageEvent<OriginalsTask>)=>{
  const input=event.data;
  const progress=(done:number,total:number)=>self.postMessage({status:"progress",done,total});
  try {
    let output:unknown;
    switch(input.operation){
      case "recipe":output=await runRecipe(input.files,input.recipe,progress);break;
      case "delivery":output=await inspectDelivery(input.files,input.byteLimit);break;
      case "assets":output=await scanAssets(input.files,progress);break;
      case "identify":output={sha256:await fingerprintFile(input.file),kind:await identifyFile(input.file)};break;
    }
    self.postMessage({status:"done",output});
  } catch(error) {
    self.postMessage({status:"error",message:error instanceof Error?error.message:"JOB_FAILED"});
  }
};
