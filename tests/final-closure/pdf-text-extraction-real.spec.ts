import fs from 'node:fs/promises';
import {PDFDocument} from 'pdf-lib';
import sharp from 'sharp';
import {expect,test} from './export-test';

for(const kind of ['text','markdown'] as const){
 const title=kind==='text'?'PDF to text':'PDF to Markdown';
 test(`${title} preserves text lines and directs image-only PDFs to OCR`,async({page})=>{
  const pdf=await PDFDocument.create();
  const first=pdf.addPage([400,300]);
  first.drawText('First line on page one',{x:20,y:240});
  first.drawText('Second line on page one',{x:20,y:200});
  pdf.addPage([400,300]).drawText('Page two body',{x:20,y:240});
  await page.goto(`/tools/pdf-to-${kind}?lang=en`,{waitUntil:'domcontentloaded'});
  const workbench=page.locator('[data-tool-workbench]');
  const chooser=workbench.locator('input[type=file]').first();
  await expect(chooser).toBeEnabled({timeout:30000});
  await chooser.setInputFiles({name:'two-pages.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
  const process=workbench.getByRole('button',{name:title,exact:true});
  await process.click();
  const save=workbench.getByRole('button',{name:'Save file',exact:true});
  await expect(save).toBeVisible({timeout:45000});
  const download=page.waitForEvent('download');
  await save.click();
  const file=await download;
  expect(file.suggestedFilename()).toBe(kind==='text'?'two-pages.txt':'two-pages.md');
  const content=await fs.readFile((await file.path())!,'utf8');
  expect(content).toContain('First line on page one\nSecond line on page one');
  expect(content).toContain(kind==='text'?'--- Page 2 ---\nPage two body':'# Page 2\n\nPage two body');

  const imagePdf=await PDFDocument.create();
  const png=await sharp({create:{width:32,height:32,channels:3,background:'#ac3322'}}).png().toBuffer();
  const image=await imagePdf.embedPng(png);
  imagePdf.addPage([400,300]).drawImage(image,{x:20,y:20,width:200,height:200});
  const mixedImage=await pdf.embedPng(png);
  pdf.addPage([400,300]).drawImage(mixedImage,{x:20,y:20,width:200,height:200});
  await chooser.setInputFiles({name:'mixed.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
  await process.click();
  await expect(workbench.getByRole('status').filter({hasText:'Pages without selectable text'})).toContainText('· 3 ·',{timeout:45000});
  await expect(save).toBeVisible();

  await chooser.setInputFiles({name:'image-only.pdf',mimeType:'application/pdf',buffer:Buffer.from(await imagePdf.save())});
  await process.click();
  await expect(workbench.getByRole('alert')).toContainText('No selectable text',{timeout:45000});
  await expect(workbench.getByRole('link',{name:'PDF OCR',exact:true})).toHaveAttribute('href','/tools/pdf-ocr');
  await expect(save).toHaveCount(0);
 });
}
