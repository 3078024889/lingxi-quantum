import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {PDFDocument, StandardFonts} from "pdf-lib";
import {getDocument,OPS} from "pdfjs-dist/legacy/build/pdf.mjs";
import sharp from "sharp";
import {createWorker} from "tesseract.js";
import {expect,test} from "./export-test";

const modelDirectory=process.env.LINGXIFIELD_TRANSLATION_MODEL_DIRECTORY;
const sourceLines=["The red apple is on the table.","Please close the door before leaving."];

for(const layout of ["flow","layout","bilingual"] as const){
 test(`PDF translation ${layout} saves a readable PDF with every source page represented`,async({page})=>{
  test.setTimeout(180000);
  if(layout==="flow"){
   await page.addInitScript(()=>{
    Object.defineProperty(globalThis,"Translator",{configurable:true,value:{
     availability:async()=>"downloadable",
     create:()=>{document.documentElement.dataset.nativeTranslationRequested="true";throw Error("Test browser model requires a download");},
    }});
   });
  }
  if(modelDirectory){
   if(layout!=="flow")await page.addInitScript(()=>Object.defineProperty(globalThis,"Translator",{value:undefined,configurable:true}));
   await page.route(/\/models\/Xenova\/opus-mt-en-zh\/(?:config\.json|generation_config\.json|tokenizer(?:_config)?\.json|onnx\/(?:encoder_model_quantized|decoder_model_merged_quantized)\.onnx)$/,async route=>{
    const relative=new URL(route.request().url()).pathname.split("/opus-mt-en-zh/")[1];
    await route.fulfill({path:join(modelDirectory,relative),contentType:relative.endsWith(".json")?"application/json":"application/octet-stream"});
   });
  }
  const source=await PDFDocument.create();
  const font=await source.embedFont(StandardFonts.Helvetica);
  for(const line of sourceLines){
   const sheet=source.addPage([595,842]);
   sheet.drawText(line,{x:60,y:710,size:20,font});
  }
  await page.goto("/tools/document-translate?lang=en",{waitUntil:"domcontentloaded"});
  const area=page.locator("[data-tool-workbench]");
  const picker=area.locator('input[type="file"]').first();
  await expect(picker).toBeEnabled({timeout:60000});
  await picker.setInputFiles({name:"two-pages.pdf",mimeType:"application/pdf",buffer:Buffer.from(await source.save())});
  await area.getByRole("combobox",{name:"Source",exact:true}).selectOption("en",{timeout:15000});
  await area.getByRole("combobox",{name:"Target",exact:true}).selectOption("zh",{timeout:15000});
  await area.getByRole("combobox",{name:"PDF",exact:true}).selectOption(layout);
  await area.getByRole("button",{name:"Translate",exact:true}).click();
  const save=area.getByRole("button",{name:"Save file",exact:true});
  const error=area.getByRole("alert");
  await expect(save.or(error).first()).toBeVisible({timeout:140000});
  await expect(error).toHaveCount(0);
  if(layout==="flow")await expect(page.locator("html[data-native-translation-requested]")).toHaveCount(0);
  const waiting=page.waitForEvent("download");
  await save.click();
  const downloaded=await waiting;
  expect(downloaded.suggestedFilename()).toBe("zh-two-pages.pdf");
  if(layout==="flow"){
   const waitingText=page.waitForEvent("download");
   await area.getByRole("button",{name:"Save editable translation (TXT)",exact:true}).click();
   const textDownload=await waitingText;
   expect(textDownload.suggestedFilename()).toBe("zh-two-pages.txt");
   const pages=(await readFile((await textDownload.path())!,"utf8")).split("\f");
   expect(pages).toHaveLength(2);
   expect(pages[0]).toMatch(/苹果/);
   expect(pages[1]).toMatch(/门/);
  }
  const bytes=await readFile((await downloaded.path())!);
  const result=await getDocument({data:new Uint8Array(bytes)}).promise;
  try{
   expect(result.numPages).toBe(layout==="bilingual"?4:2);
   // Inspect both selectable text and the visual layer in the actual download.
   const ocr=await createWorker("chi_sim",1,{langPath:join(process.cwd(),"public/media/ocr-7.0.0-v1/lang"),cacheMethod:"none"});
   try{
    for(const [index,needle] of [/苹果/,/门/].entries()){
     const sheet=await result.getPage(layout==="bilingual"?index*2+2:index+1);
     const selectable=await sheet.getTextContent();
     expect(selectable.items.map(item=>"str" in item?item.str:"").join("").replace(/\s/g,"")).toMatch(needle);
     const operators=await sheet.getOperatorList();
     const imageIndex=operators.fnArray.indexOf(OPS.paintImageXObject);
     expect(imageIndex).toBeGreaterThanOrEqual(0);
     const id=operators.argsArray[imageIndex][0];
     const image=await new Promise<{data:Uint8Array;width:number;height:number}>(resolve=>sheet.objs.get(id,resolve));
     const channels=image.data.length/(image.width*image.height);
     expect([3,4]).toContain(channels);
     const png=await sharp(Buffer.from(image.data),{
      raw:{width:image.width,height:image.height,channels:channels as 3|4},
     }).png().toBuffer();
     const recognized=await ocr.recognize(png);
     expect(recognized.data.text.replace(/\s/g,"")).toMatch(needle);
    }
   }finally{await ocr.terminate();}
   if(layout==="bilingual"){
    for(const [index,line] of sourceLines.entries()){
     const content=await (await result.getPage(index*2+1)).getTextContent();
     expect(content.items.map(item=>"str" in item?item.str:"").join(" ")).toContain(line);
    }
   }
  }finally{await result.destroy();}
 });
}
