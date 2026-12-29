import { PDFDict, PDFDocument, PDFName, StandardFonts } from "pdf-lib";
import { readFile } from "node:fs/promises";
import JSZip from "jszip";
import { expect, test } from "./export-test";

for(const stalledStage of ["ticket","normalize"] as const){
test(`a Word conversion stalled at ${stalledStage} can retry with the same allowance and export a PDF`,async({page})=>{
 test.setTimeout(120000);
 const office=new JSZip();
 office.file("[Content_Types].xml",'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
 office.file("word/document.xml",'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Office document recovery</w:t></w:r></w:p></w:body></w:document>');
 const pdf=await PDFDocument.create();
 const font=await pdf.embedFont(StandardFonts.Helvetica);
 pdf.addPage().drawText("Office document recovery",{x:80,y:650,size:18,font});
 const legacyFile=process.env.LINGXIFIELD_E2E_WORD97_FILE;
 const legacyPdf=process.env.LINGXIFIELD_E2E_WORD97_PDF;
 expect(Boolean(legacyFile)).toBe(Boolean(legacyPdf));
 const input=legacyFile?await readFile(legacyFile):await office.generateAsync({type:"nodebuffer"});
 if(legacyFile)expect(input.subarray(0,8).toString("hex")).toBe("d0cf11e0a1b11ae1");
 const converted=legacyPdf?await readFile(legacyPdf):Buffer.from(await pdf.save());

 const receipts:string[]=[];
 let finishStalledRequest:()=>void=()=>{};
 const stalledRequest=new Promise<void>(resolve=>{finishStalledRequest=resolve});
 let started:()=>void=()=>{};
 const waitingForStall=new Promise<void>(resolve=>{started=resolve});
 await page.route("**/api/tools/document/ticket",async route=>{
  const body=route.request().postDataJSON();
  receipts.push(body.accessRequestId);
  if(stalledStage==="ticket"&&receipts.length===1){
   started();
   await stalledRequest;
   return route.abort().catch(()=>{});
  }
  await route.fulfill({json:{mode:"same-origin",maxBytes:100000}});
 });
 await page.route("**/api/tools/document/normalize",async route=>{
  if(stalledStage==="normalize"&&receipts.length===1){
   started();
   await stalledRequest;
   return route.abort().catch(()=>{});
  }
  await route.fulfill({body:converted,contentType:"application/pdf"});
 });
 let quote:Record<string,unknown>|null=null;
 await page.addInitScript(()=>{window.open=()=>({} as Window)});
 await page.route("**/api/tools/quote",route=>{
  const request=route.request().postDataJSON();
  expect(request.toolId).toBe("e-sign-pdf");
  quote={id:"55555555-5555-4555-8555-555555555555",tool_id:request.toolId,quantity:request.quantity,unit_name:"file",amount_rmb:1,amount_usd:1,currency:request.currency,display_currency:request.currency,display_amount:1,expires_at:new Date(Date.now()+3600000).toISOString(),metadata:request.metadata};
  return route.fulfill({json:quote});
 });
 await page.route("**/api/tools/pay/status**",route=>route.fulfill({json:{paid:true,quote}}));
 await page.route("**/api/tools/export/consume",route=>route.fulfill({json:{ok:true}}));
 page.on("dialog",dialog=>void dialog.accept());
 await page.clock.install();
 await page.goto("/tools/e-sign-pdf?lang=en",{waitUntil:"domcontentloaded"});
 const picker=page.locator('input[type="file"]').first();
 await expect(picker).toBeEnabled({timeout:60000});
 await picker.setInputFiles(legacyFile
  ?{name:"retry.doc",mimeType:"application/msword",buffer:input}
  :{name:"retry.docx",mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",buffer:input});
 try{
  await waitingForStall;
  await page.clock.fastForward(91_000);
  await expect(page.getByRole("button",{name:"Retry conversion for the same file"})).toBeVisible({timeout:10000});
 }finally{
  finishStalledRequest();
 }
 await page.getByRole("button",{name:"Retry conversion for the same file"}).click();
 await expect(page.getByTestId("pdf-source-page-count")).toBeVisible({timeout:30000});
 await page.getByRole("button",{name:"Draw signature"}).click();
 const pad=page.getByTestId("signature-draw-pad");
 const canvas=pad.locator("canvas");
 await canvas.click({position:{x:40,y:40}});
 await pad.getByRole("button",{name:"Place in PDF"}).click();
 await expect(page.getByTestId("pdf-overlay")).toHaveCount(1);
 const paidStart=page.getByTestId("paid-export-start");
 const save=page.getByTestId("save-authorized-pdf").or(page.getByTestId("acceptance-save-pdf")).or(paidStart);
 await expect(save).toBeVisible({timeout:30000});
 const paid=await paidStart.isVisible();
 const pending=page.waitForEvent("download");
 await save.click();
 if(paid){
  const saveResult=page.getByTestId("paid-export-result").getByRole("button",{name:"Save file",exact:true});
  const next=await Promise.race([pending.then(()=>"download"),saveResult.waitFor().then(()=>"result")]);
  if(next==="result")await saveResult.click();
 }
 const result=await pending;
 const originalPdf=await PDFDocument.load(converted);
 const signedPdf=await PDFDocument.load(await readFile((await result.path())!));
 expect(signedPdf.getPageCount()).toBe(originalPdf.getPageCount());
 const imageResources=(doc:PDFDocument)=>doc.getPage(0).node.Resources()?.lookupMaybe(PDFName.of("XObject"),PDFDict)?.keys().length??0;
 expect(imageResources(signedPdf)).toBeGreaterThan(imageResources(originalPdf));
 expect(receipts).toHaveLength(2);
 expect(receipts[0]).toMatch(/^[a-f0-9-]{36}$/);
 expect(receipts[1]).toBe(receipts[0]);
});
}

test("an already-started Office conversion explains PDF recovery and stops offering retries",async({page})=>{
 await page.route("**/api/tools/document/ticket",route=>route.fulfill({json:{mode:"same-origin",maxBytes:100000}}));
 let attempts=0;
 await page.route("**/api/tools/document/normalize",route=>{
  attempts++;
  return route.fulfill(attempts===1
   ?{status:504,json:{error:"DOCUMENT_CONVERSION_TIMEOUT"}}
   :{status:409,json:{error:"TOOL_STAGE_ALREADY_STARTED"}});
 });
 page.on("dialog",dialog=>void dialog.accept());
 await page.goto("/tools/e-sign-pdf?lang=en",{waitUntil:"domcontentloaded"});
 const picker=page.locator('input[type="file"]').first();
 await expect(picker).toBeEnabled({timeout:30000});
 await picker.setInputFiles({name:"conversion.doc",mimeType:"application/msword",buffer:Buffer.from("Office request fixture")});
 const retry=page.getByRole("button",{name:"Retry conversion for the same file"});
 await retry.click();
 await expect(page.getByText("The conversion request was received, but its result could not be delivered.",{exact:false})).toBeVisible();
 await expect(retry).toHaveCount(0);
 expect(attempts).toBe(2);
});
