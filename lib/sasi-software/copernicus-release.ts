import {createHash} from "node:crypto";
import JSZip from "jszip";

const releaseFiles = [
 ["CopernicusSI_19C_ZH_Website_19.01_WithSource.zip", "95d69a5277a36fb136dcef6a09c59fbea71e7d41ffdc14f61fdfc897ce541ca7", 10704749],
 ["CopernicusSI_19C_EN_Website_19.01_WithSource.zip", "085bad79df1ee6ad19540cf1b7b68ee47443693942e8b9c7bc084a797ce9172f", 10704510],
] as const;

export async function verifyCopernicusRelease(zip:JSZip) {
 const entries=Object.values(zip.files);
 if(entries.length!==releaseFiles.length)return false;
 for(const [name,digest,size] of releaseFiles){
  const entry=zip.file(name);
  if(!entry||entry.unsafeOriginalName!==name)return false;
  const content=await entry.async("nodebuffer");
  if(content.length!==size||createHash("sha256").update(content).digest("hex")!==digest)return false;
 }
 return true;
}
