import fs from "node:fs";
import {test,expect} from "./export-test";
test("a large phone photo keeps handwriting beyond the top-left crop and removes paper",async({page})=>{
 await page.goto("/tools/e-sign-pdf?lang=en");
 const pdf=fs.readFileSync("tests/fixtures/generated/basic.pdf");
 await expect(page.locator('input[type="file"]').first()).toBeEnabled({timeout:15000});
 await page.locator('input[type="file"]').first().setInputFiles({name:"paper.pdf",mimeType:"application/pdf",buffer:pdf});
 await expect(page.getByTestId("pdf-source-page-count")).toBeVisible({timeout:30000});
 const dataUrl=await page.evaluate(()=>{
  const c=document.createElement("canvas");c.width=4032;c.height=2268;
  const ctx=c.getContext("2d")!;
  const g=ctx.createLinearGradient(0,0,c.width,c.height);g.addColorStop(0,"#b9b6b3");g.addColorStop(1,"#e4e0dc");
  ctx.fillStyle=g;ctx.fillRect(0,0,c.width,c.height);
  ctx.fillStyle="#66635f";ctx.fillRect(0,0,400,110);
  ctx.strokeStyle="#495063";ctx.lineWidth=10;ctx.lineCap="round";
  ctx.beginPath();ctx.moveTo(910,1510);ctx.bezierCurveTo(1100,1180,1500,1700,1910,1420);ctx.stroke();
  ctx.beginPath();ctx.moveTo(1980,1420);ctx.bezierCurveTo(2200,1230,2670,1620,2930,1370);ctx.stroke();
  return c.toDataURL("image/jpeg",.9);
 });
 await expect(page.locator("label").filter({hasText:"Extract handwritten signature"}).locator('input[type="file"]')).toBeEnabled({timeout:15000});
 await page.locator("label").filter({hasText:"Extract handwritten signature"}).locator('input[type="file"]').setInputFiles({name:"handwritten.jpg",mimeType:"image/jpeg",buffer:Buffer.from(dataUrl.split(",")[1],"base64")});
 const preview=page.getByTestId("signature-ink-preview");
 await expect(preview).toBeVisible({timeout:30000});
 const sample=await preview.locator("img").evaluate(async(img:HTMLImageElement)=>{
  await img.decode();
  const c=document.createElement("canvas");c.width=img.naturalWidth;c.height=img.naturalHeight;
  const ctx=c.getContext("2d")!;ctx.drawImage(img,0,0);
  const a=ctx.getImageData(0,0,c.width,c.height).data;
  let clear=0,solid=0,right=0,left=0;
  for(let i=3;i<a.length;i+=4){
   if(a[i]===0)clear++;
   if(a[i]>160){
    solid++;
    if(((i-3)/4)%c.width>c.width*.7)right++;
    if(((i-3)/4)%c.width<c.width*.3)left++;
   }
  }
  return {clear,solid,right,left,width:c.width,height:c.height};
 });
 expect(sample.clear).toBeGreaterThan(sample.solid);
 expect(sample.solid).toBeGreaterThan(500);
 expect(sample.left).toBeGreaterThan(100);
 expect(sample.right).toBeGreaterThan(100);
 expect(sample.width).toBeLessThan(1350);
 expect(sample.height).toBeLessThan(330);
 await page.getByRole("slider",{name:"Ink sensitivity"}).focus();
 await page.getByRole("slider",{name:"Ink sensitivity"}).press("ArrowRight");
 await page.getByRole("button",{name:"Extract again"}).click();
 await expect(preview).toBeVisible();
});
