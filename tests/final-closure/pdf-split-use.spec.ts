import fs from 'node:fs/promises';
import {degrees,PDFDocument} from 'pdf-lib';
import JSZip from 'jszip';
import {expect,test,type Locator} from './export-test';

test('PDF split opens every individual page and the matching ZIP entries',async({page})=>{
 const original=await PDFDocument.create();
 const sizes=[[400,500],[620,375],[720,600]] as const;
 for(const [index,[width,height]] of sizes.entries()){
  const leaf=original.addPage([width,height]);
  leaf.drawText(`Source page ${index+1}`,{x:40,y:160});
  if(index===1)leaf.setRotation(degrees(90));
 }
 await page.goto('/tools/split-pdf?lang=en',{waitUntil:'domcontentloaded'});
 const upload=page.locator('input[type=file]').first();
 await expect(upload).toBeEnabled({timeout:60000});
 await upload.setInputFiles({name:'source.pdf',mimeType:'application/pdf',buffer:Buffer.from(await original.save())});
 await page.getByRole('button',{name:'Process now',exact:true}).click();
 const save=page.getByRole('button',{name:'Save file',exact:true});
 await expect(save).toHaveCount(sizes.length,{timeout:45000});
 async function download(button:Locator){
  const pending=page.waitForEvent('download');
  await button.click();
  const file=await pending;
  return {name:file.suggestedFilename(),bytes:await fs.readFile((await file.path())!)};
 }
 const files=[];
 for(const [index,[width,height]] of sizes.entries()){
  const file=await download(save.nth(index));
  const pdf=await PDFDocument.load(file.bytes);
  expect(file.name).toBe(`source-page-00${index+1}.pdf`);
  expect(pdf.getPageCount()).toBe(1);
  expect(pdf.getPage(0).getSize()).toEqual({width,height});
  expect(pdf.getPage(0).getRotation().angle).toBe(index===1?90:0);
  expect(pdf.getPage(0).node.Contents()).toBeTruthy();
  files.push(file);
 }
 const archive=await download(page.getByRole('button',{name:'Download ZIP',exact:true}));
 const zip=await JSZip.loadAsync(archive.bytes);
 expect(Object.keys(zip.files).sort()).toEqual(files.map(file=>file.name));
 for(const file of files)expect(await zip.file(file.name)!.async('nodebuffer')).toEqual(file.bytes);
});
