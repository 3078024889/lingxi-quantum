import { cleanLocalName, ORIGINALS_LIMITS } from "./file-policy";

const operations = ["image-fit","pdf-metadata","pdf-merge","rename","zip"] as const;
type Operation = typeof operations[number];
export type RecipeStep = {
  id: string; operation: Operation; from: string[];
  width?:number; height?:number; mime?: "image/jpeg"|"image/png"|"image/webp"; mode?:"cover"|"contain";
  quality?:number; focalX?:number; focalY?:number; prefix?:string; groupBySize?:boolean;
  maxBytes?:number; background?:string;
};
export type Recipe = { version:1; steps:RecipeStep[]; output:string };

export function validateRecipe(value: unknown): Recipe {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("RECIPE_INVALID");
  const input=value as Partial<Recipe>;
  if (input.version!==1 || !Array.isArray(input.steps)
      || !input.steps.length || input.steps.length>ORIGINALS_LIMITS.steps) throw Error("RECIPE_INVALID");
  const ids=new Set(["input"]);
  const kinds=new Map<string,string>([["input","any"]]);
  const result:RecipeStep[]=[];
  for (const node of input.steps) {
    if (!node || !/^[a-z0-9-]{1,40}$/.test(node.id) || ids.has(node.id)
        || !operations.includes(node.operation) || !Array.isArray(node.from)
        || !node.from.length || new Set(node.from).size!==node.from.length
        || node.from.some(dep=>!ids.has(dep))) throw Error("STEP_CONNECTION_INVALID");
    const expected=node.operation==="image-fit"?"image":node.operation.startsWith("pdf-")?"pdf":null;
    if(expected&&node.from.some(dep=>!["any",expected].includes(kinds.get(dep)||"")))throw Error("STEP_FORMAT_INCOMPATIBLE");
    const step:RecipeStep={id:node.id,operation:node.operation,from:[...node.from]};
    if (node.operation==="image-fit") {
      const width=Number(node.width),height=Number(node.height),quality=node.quality??.86;
      const focalX=node.focalX??.5,focalY=node.focalY??.5;
      if (![width,height].every(size=>Number.isInteger(size)&&size>0&&size<=5000) || width*height>ORIGINALS_LIMITS.pixels
          || !node.mime || !["image/jpeg","image/png","image/webp"].includes(node.mime)
          || !Number.isFinite(quality)||quality<.05||quality>1
          || ![focalX,focalY].every(point=>Number.isFinite(point)&&point>=0&&point<=1))throw Error("IMAGE_SETTINGS_INVALID");
      Object.assign(step,{width,height,mime:node.mime,quality,mode:node.mode==="cover"?"cover":"contain",focalX,focalY});
      if(node.background!==undefined){
        if(typeof node.background!=="string"||!/^#[0-9a-f]{6}$/i.test(node.background))throw Error("IMAGE_SETTINGS_INVALID");
        step.background=node.background;
      }
      if(node.maxBytes!==undefined){
        if(!Number.isSafeInteger(node.maxBytes)||node.maxBytes<1024||node.maxBytes>ORIGINALS_LIMITS.bytesPerFile)throw Error("IMAGE_SETTINGS_INVALID");
        step.maxBytes=node.maxBytes;
      }
    }
    if (node.operation==="rename") {
      if (typeof node.prefix!=="string"||node.prefix.length>50)throw Error("NAME_SETTINGS_INVALID");
      step.prefix=cleanLocalName(node.prefix);
    }
    if(node.operation==="zip"&&node.groupBySize===true)step.groupBySize=true;
    ids.add(step.id);
    const inputs=new Set(step.from.map(dep=>kinds.get(dep)));
    kinds.set(step.id,expected|| (step.operation==="zip"?"zip":inputs.size===1?[...inputs][0]||"any":"any"));
    result.push(step);
  }
  if(typeof input.output!=="string" || input.output==="input" || !ids.has(input.output))throw Error("RECIPE_OUTPUT_INVALID");
  const needed=new Set([input.output]);
  for (const step of [...result].reverse()) if(needed.has(step.id))step.from.forEach(dep=>needed.add(dep));
  if (result.some(step=>!needed.has(step.id))) throw Error("RECIPE_DISCONNECTED");
  return {version:1,steps:result,output:input.output};
}
