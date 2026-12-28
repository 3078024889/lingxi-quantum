import fs from 'node:fs/promises';
import {PDFDocument} from 'pdf-lib';
import sharp from 'sharp';
import {expect,test} from './export-test';

for(const kind of ['text','markdown'] as const){
 const title=kind==='text'?'PDF to text':'PDF to Markdown';
 test(`${title} preserves text lines and directs image-only PDFs to OCR`,async({page})=>{
  test.setTimeout(120000);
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
  const png=await sharp(Buffer.from('<svg width="640" height="220" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="white"/><text x="40" y="120" font-family="Arial, sans-serif" font-size="54">FILE READY</text></svg>')).png().toBuffer();
  const image=await imagePdf.embedPng(png);
  imagePdf.addPage([400,300]).drawImage(image,{x:20,y:100,width:360,height:124});
  const mixedImage=await pdf.embedPng(png);
  pdf.addPage([400,300]).drawImage(mixedImage,{x:20,y:20,width:200,height:200});
  await chooser.setInputFiles({name:'mixed.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
  await process.click();
  await expect(workbench.getByRole('status').filter({hasText:'Pages without selectable text'})).toContainText('· 3 ·',{timeout:45000});
  await expect(save).toBeVisible();

  await chooser.setInputFiles({name:'image-only.pdf',mimeType:'application/pdf',buffer:Buffer.from(await imagePdf.save())});
  await process.click();
  await expect(workbench.getByRole('alert')).toContainText('No selectable text',{timeout:45000});
  await expect(save).toHaveCount(0);
  await workbench.getByRole('link',{name:'PDF OCR',exact:true}).click();
  await expect(page).toHaveURL(/\/tools\/pdf-ocr\?lang=en$/,{timeout:45000});
  const ocr=page.getByRole('main');
  await expect(ocr.getByText(/image-only\.pdf/)).toBeVisible();
  const recognize=page.getByRole('button',{name:'Recognize page 1 free'});
  await expect(recognize).toBeVisible();
  await expect(ocr.getByRole('combobox',{name:'Recognition language'})).toHaveValue('eng');
  await expect(ocr.getByRole('option',{name:'العربية + English'})).toHaveCount(1);
  if(kind==='text'){
   await recognize.click();
   await expect(ocr.locator('textarea')).toHaveValue(/FILE READY/i,{timeout:60000});
   const ocrDownload=page.waitForEvent('download');
   await ocr.getByRole('button',{name:'Save file',exact:true}).click();
   const recognized=await ocrDownload;
   expect(recognized.suggestedFilename()).toBe('image-only.txt');
   expect(await fs.readFile((await recognized.path())!,'utf8')).toMatch(/FILE READY/i);
  }
 });
}
