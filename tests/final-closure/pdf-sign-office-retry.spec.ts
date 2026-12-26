import { PDFDocument, StandardFonts } from "pdf-lib";
import { readFile } from "node:fs/promises";
import JSZip from "jszip";
import { expect, test } from "./export-test";

test("a temporary Word conversion failure can retry with the same allowance and export the PDF",async({page})=>{
 test.setTimeout(120000);
 const office=new JSZip();
 office.file("[Content_Types].xml",'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
 office.file("word/document.xml",'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Office document recovery</w:t></w:r></w:p></w:body></w:document>');
 const pdf=await PDFDocument.create();
 const font=await pdf.embedFont(StandardFonts.Helvetica);
 pdf.addPage().drawText("Office document recovery",{x:80,y:650,size:18,font});
 const converted=Buffer.from(await pdf.save());

 const receipts:string[]=[];
 await page.route("**/api/tools/document/ticket",route=>{
  const body=route.request().postDataJSON();
  receipts.push(body.accessRequestId);
  return receipts.length===1?route.abort("connectionreset"):route.fulfill({json:{mode:"same-origin",maxBytes:100000}});
 });
 await page.route("**/api/tools/document/normalize",route=>route.fulfill({body:converted,contentType:"application/pdf"}));
 page.on("dialog",dialog=>void dialog.accept());
 await page.goto("/tools/e-sign-pdf?lang=en",{waitUntil:"domcontentloaded"});
 const picker=page.locator('input[type="file"]').first();
 await expect(picker).toBeEnabled({timeout:60000});
 await picker.setInputFiles({name:"retry.docx",mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",buffer:await office.generateAsync({type:"nodebuffer"})});
 await page.getByRole("button",{name:"Retry conversion for the same file"}).click({timeout:30000});
 const save=page.getByTestId("save-authorized-pdf");
 await expect(save).toBeVisible({timeout:30000});
 const pending=page.waitForEvent("download");
 await save.click();
 const result=await pending;
 expect((await PDFDocument.load(await readFile((await result.path())!))).getPageCount()).toBe(1);
 expect(receipts).toHaveLength(2);
 expect(receipts[0]).toMatch(/^[a-f0-9-]{36}$/);
 expect(receipts[1]).toBe(receipts[0]);
});
