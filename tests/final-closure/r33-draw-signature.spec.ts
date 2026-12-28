import fs from "node:fs";
import {test,expect} from "./export-test";
import {PDFDocument} from "pdf-lib";

test("a late edited page is included in the preview sample without changing the full export",async({page})=>{
 test.setTimeout(120000);
 const source=await PDFDocument.create();
 for(let i=1;i<=16;i++)source.addPage([360,480]).drawText(`Source page ${i}`,{x:30,y:440});
 await page.goto("/tools/e-sign-pdf?lang=en",{waitUntil:"domcontentloaded"});
 const input=page.locator('main input[type="file"]').first();
 await expect(input).toBeEnabled({timeout:30000});
 await input.setInputFiles({name:"long-contract.pdf",mimeType:"application/pdf",buffer:Buffer.from(await source.save())});
 await expect(page.getByTestId("pdf-source-page-count")).toContainText("16");
 const pageNumber=page.getByTestId("pdf-page-number-input");
 const stage=page.getByTestId("pdf-stage");
 await pageNumber.fill("16");
 await pageNumber.press("Enter");
 await expect(stage.locator(":scope > img")).toBeVisible({timeout:45000});
 const mark=await page.evaluate(()=>{
  const canvas=document.createElement("canvas");canvas.width=120;canvas.height=100;
  const ctx=canvas.getContext("2d")!;ctx.fillStyle="#e01524";ctx.fillRect(8,10,102,78);
  return canvas.toDataURL("image/png").split(",")[1];
 });
 await page.locator("label").filter({hasText:"Add image"}).locator('input[type="file"]').setInputFiles({name:"mark.png",mimeType:"image/png",buffer:Buffer.from(mark,"base64")});
 await expect(stage.getByTestId("pdf-overlay")).toHaveCount(1);
 await pageNumber.fill("1");
 await pageNumber.press("Enter");
 const range=page.getByTestId("pdf-export-range-input");
 const preview=page.getByRole("button",{name:"Preview",exact:true});
 const images=page.getByTestId("pdf-output-preview-page");
 await preview.click();
 await expect(images).toHaveCount(12,{timeout:45000});
 await expect(images.first()).toHaveAttribute("data-source-page","1");
 const edited=images.and(page.locator('[data-source-page="16"]'));
 await expect(edited).toBeVisible();
 const red=await edited.evaluate(async(img:HTMLImageElement)=>{
  await img.decode();
  const canvas=document.createElement("canvas");canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
  const ctx=canvas.getContext("2d")!;ctx.drawImage(img,0,0);
  const values=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  let count=0;for(let i=0;i<values.length;i+=4)if(values[i]>150&&values[i+1]<80&&values[i+2]<90)count++;
  return count;
 });
 expect(red).toBeGreaterThan(100);
 const downloaded=page.waitForEvent("download");
 await page.getByRole("button",{name:"Save PDF",exact:true}).click();
 const file=await downloaded;
 expect((await PDFDocument.load(fs.readFileSync((await file.path())!))).getPageCount()).toBe(16);
 await range.fill("2-3");
 await preview.click();
 await expect(images).toHaveCount(2,{timeout:45000});
 await expect(images.first()).toHaveAttribute("data-source-page","2");
 await expect(images.last()).toHaveAttribute("data-source-page","3");
});
test("direct pen signature produces tightly cropped transparent ink and a page overlay",async({page})=>{
 await page.goto("/tools/e-sign-pdf?lang=en");
 await expect(page.locator('input[type="file"]').first()).toBeEnabled({timeout:15000});
 await page.locator('input[type="file"]').first().setInputFiles({name:"contract.pdf",mimeType:"application/pdf",buffer:fs.readFileSync("tests/fixtures/generated/basic.pdf")});
 await expect(page.getByTestId("pdf-source-page-count")).toBeVisible();
 await page.getByRole("button",{name:"Draw signature"}).click();
 const pad=page.getByTestId("signature-draw-pad");
 await expect(pad).toBeVisible();
 const canvas=pad.locator("canvas");
 const rect=await canvas.boundingBox();expect(rect).not.toBeNull();
 const y=rect!.y+rect!.height*.55;
 await page.mouse.move(rect!.x+rect!.width*.23,y);
 await page.mouse.down();
 await page.mouse.move(rect!.x+rect!.width*.65,y-20,{steps:16});
 await page.mouse.up();
 await expect(pad.getByRole("button",{name:"Undo stroke"})).toBeEnabled();
 await pad.getByRole("button",{name:"Place in PDF"}).click();
 await expect(pad).toHaveCount(0);
 await expect(page.getByTestId("pdf-grip-se")).toBeVisible();
 const outcome=await page.locator('img[src^="data:image/png"]').last().evaluate(async(img:HTMLImageElement)=>{
  await img.decode();
  const c=document.createElement("canvas");c.width=img.naturalWidth;c.height=img.naturalHeight;
  const ctx=c.getContext("2d")!;ctx.drawImage(img,0,0);
  const pixels=ctx.getImageData(0,0,c.width,c.height).data;
  let opaque=0,transparent=0;for(let i=3;i<pixels.length;i+=4){if(pixels[i]>80)opaque++;if(pixels[i]===0)transparent++}
  return {width:c.width,height:c.height,opaque,transparent};
 });
 expect(outcome.opaque).toBeGreaterThan(30);
 expect(outcome.transparent).toBeGreaterThan(outcome.opaque);
 expect(outcome.width).toBeLessThan(500);
});

test("a single touch point remains a visible transparent signing mark",async({page})=>{
 await page.goto("/tools/e-sign-pdf?lang=en");
 await expect(page.locator('input[type="file"]').first()).toBeEnabled({timeout:15000});
 await page.locator('input[type="file"]').first().setInputFiles({name:"contract.pdf",mimeType:"application/pdf",buffer:fs.readFileSync("tests/fixtures/generated/basic.pdf")});
 await expect(page.getByTestId("pdf-source-page-count")).toBeVisible();
 await page.getByRole("button",{name:"Draw signature"}).click();
 const pad=page.getByTestId("signature-draw-pad"),canvas=pad.locator("canvas"),rect=await canvas.boundingBox();
 expect(rect).not.toBeNull();
 await page.mouse.click(rect!.x+rect!.width/2,rect!.y+rect!.height/2);
 await expect(pad.getByRole("button",{name:"Undo stroke"})).toBeEnabled();
 const ink=await canvas.evaluate((c:HTMLCanvasElement)=>{
  const data=c.getContext("2d")!.getImageData(0,0,c.width,c.height).data;
  let pixels=0;for(let i=3;i<data.length;i+=4)if(data[i]>0)pixels++;
  return pixels;
 });
 expect(ink).toBeGreaterThan(0);
 await pad.getByRole("button",{name:"Undo stroke"}).click();
 await expect(pad.getByRole("button",{name:"Undo stroke"})).toBeDisabled();
});

test("pen pressure and overlapping second touch keep a single valid ink stroke",async({page})=>{
 await page.goto("/tools/e-sign-pdf?lang=en");
 await expect(page.locator('input[type="file"]').first()).toBeEnabled({timeout:15000});
 await page.locator('input[type="file"]').first().setInputFiles({name:"contract.pdf",mimeType:"application/pdf",buffer:fs.readFileSync("tests/fixtures/generated/basic.pdf")});
 await expect(page.getByTestId("pdf-source-page-count")).toBeVisible();
 await page.getByRole("button",{name:"Draw signature"}).click();
 const c=page.getByTestId("signature-draw-pad").locator("canvas");
 const bounds=await c.boundingBox();expect(bounds).not.toBeNull();
 await page.mouse.move(bounds!.x+bounds!.width*.22,bounds!.y+bounds!.height*.5);
 await page.mouse.down();
 await page.mouse.move(bounds!.x+bounds!.width*.45,bounds!.y+bounds!.height*.35,{steps:8});
 // An unrelated pointer must not hijack the live stroke.
 await c.dispatchEvent("pointermove",{pointerId:999,pointerType:"touch",pressure:.5,clientX:400,clientY:160});
 await page.mouse.move(bounds!.x+bounds!.width*.68,bounds!.y+bounds!.height*.48,{steps:8});
 await page.mouse.up();
 const ink=await c.evaluate((canvas:HTMLCanvasElement)=>{
  const bytes=canvas.getContext("2d")!.getImageData(0,0,canvas.width,canvas.height).data;
  let count=0;for(let i=3;i<bytes.length;i+=4)if(bytes[i]>20)count++;return count;
 });
 expect(ink).toBeGreaterThan(5);
 await expect(page.getByTestId("signature-draw-pad").getByRole("button",{name:"Undo stroke"})).toBeEnabled();
});
