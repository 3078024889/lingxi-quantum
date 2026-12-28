import { PDFDict, PDFDocument, PDFName, PDFArray, PDFRef } from "pdf-lib";
import { inspectPdfMetadata } from "../shared/pdf-metadata";
import { inspectPdfStructure } from "../shared/pdf-structure";
import { cleanLocalName, fingerprintFile, identifyFile, verifyFileBatch, type FileKind } from "./file-policy";
import {inspectImageHeader} from "./image-file-info";

export const DELIVERY_RULES_VERSION = "1.2";
export type DeliveryCheck = { id: string; result: "pass" | "review" | "fail" | "unchecked"; value?: string | number };
export type DeliveryFileReport = {name:string; bytes:number; sha256:string; kind:string; checks:DeliveryCheck[]; suggestedFile?:{name:string;mime:string}};

function declaredKind(file:File):FileKind|undefined{
  const extension=file.name.split(".").pop()?.toLowerCase();
  if(extension==="pdf")return "pdf";
  if(extension&&["gif","jpg","jpeg","png","webp"].includes(extension))return "image";
  if(extension&&["zip","docx","xlsx","pptx","odt","ods","odp","epub"].includes(extension))return "zip";
  if(extension&&["txt","csv","tsv","md","json"].includes(extension))return "text";
}

export async function inspectDelivery(files: File[], byteLimit: number): Promise<DeliveryFileReport[]> {
  verifyFileBatch(files);
  if (!Number.isSafeInteger(byteLimit) || byteLimit <= 0) throw Error("INVALID_DELIVERY_LIMIT");
  const reports:DeliveryFileReport[] = [];
  for (const file of files) {
    const [kind, sha256] = await Promise.all([identifyFile(file),fingerprintFile(file)]);
    const declared=declaredKind(file);
    const signature:DeliveryCheck={id:"signature",result:kind==="unknown"||declared&&kind!==declared?"review":"pass",value:kind};
    const checks:DeliveryCheck[] = [
      {id:"file-size",result:file.size<=byteLimit?"pass":"fail",value:byteLimit},
      signature,
    ];
    let suggestedFile:DeliveryFileReport["suggestedFile"];
    if (kind==="pdf") {
      try {
        const pdf=await PDFDocument.load(await file.arrayBuffer(),{updateMetadata:false});
        const structure=inspectPdfStructure(pdf);
        const metadata=inspectPdfMetadata(pdf);
        const fields=["Author","Creator","Producer","Subject","Keywords"].filter(name=>metadata.fields[name]);
        let links=0,emptyPages=0,sharedPageContent=0;
        const seenContents=new Set<string>();
        for(const page of pdf.getPages()){
          const annotations=page.node.Annots();
          const contents=page.node.get(PDFName.of("Contents"));
          const resources=page.node.getInheritableAttribute(PDFName.of("Resources"));
          const items=annotations instanceof PDFArray?annotations.asArray():[];
          links+=items.filter(ref=>{
            const item=pdf.context.lookup(ref);
            return item instanceof PDFDict && item.get(PDFName.of("Subtype"))===PDFName.of("Link");
          }).length;
          if((!contents||contents instanceof PDFArray&&!contents.size())&&!items.length)emptyPages++;
          if(contents instanceof PDFRef&&resources instanceof PDFRef&&!items.length){
            const key=[contents.tag,resources.tag,page.getWidth(),page.getHeight(),page.getRotation().angle].join(":");
            if(seenContents.has(key))sharedPageContent++;
            seenContents.add(key);
          }
        }
        checks.push({id:"pdf-parse",result:structure.pages>0?"pass":"fail"},
          {id:"pages",result:"pass",value:structure.pages},
          {id:"pdf-properties",result:fields.length||metadata.xmpStreams?"review":"pass",value:fields.join(", ")||metadata.xmpStreams},
          {id:"embedded-files",result:structure.attachments.length?"review":"pass",value:structure.attachments.length},
          {id:"linked-annotations",result:links?"review":"pass",value:links},
          {id:"empty-content-pages",result:emptyPages?"review":"pass",value:emptyPages},
          {id:"shared-content-pages",result:sharedPageContent?"review":"pass",value:sharedPageContent});
      } catch {
        checks.push({id:"pdf-parse",result:"review",value:"locked-or-unreadable"});
      }
    } else if(kind==="image") {
      const image=await inspectImageHeader(file);
      if(image){
        const dot=file.name.lastIndexOf(".");
        const suffix=dot>0?file.name.slice(dot+1).toLowerCase():"";
        const extension=suffix==="jpeg"?"jpg":suffix;
        if(extension!==image.format){
          signature.result="review";
          signature.value=image.format.toUpperCase();
          const stem=cleanLocalName(dot>0?file.name.slice(0,dot):file.name);
          suggestedFile={
            name:Array.from(stem).slice(0,99-image.format.length).join("")+"."+image.format,
            mime:`image/${image.format==="jpg"?"jpeg":image.format}`,
          };
        }
        checks.push({id:"image-size",result:"pass",value:image.width+" × "+image.height},
          {id:"image-exif",result:image.exif==="unchecked"?"unchecked":image.exif==="present"?"review":"pass"},
          {id:"image-gps",result:image.gps==="unchecked"?"unchecked":image.gps==="present"?"review":"pass"});
      }else{
        signature.result="review";
        checks.push({id:"image-size",result:"review",value:"unreadable-image-header"});
      }
    } else {
      checks.push({id:"format-structure",result:"unchecked"});
    }
    reports.push({name:file.name,bytes:file.size,sha256,kind,checks,...(suggestedFile?{suggestedFile}:{})});
  }
  return reports;
}
