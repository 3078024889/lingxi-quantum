import fs from 'node:fs/promises';
import {PDFDocument} from 'pdf-lib';
import sharp from 'sharp';
import {expect,test,type Page} from './export-test';

async function imagePdf(){
 const width=1000,height=1300;
 const pixels=Buffer.alloc(width*height*3);
 let seed=514;
 for(let index=0;index<pixels.length;index++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  pixels[index]=seed>>>24;
 }
 const png=await sharp(pixels,{raw:{width,height,channels:3}}).png().toBuffer();
 const pdf=await PDFDocument.create();
 const image=await pdf.embedPng(png);
 pdf.addPage([400,520]).drawImage(image,{x:0,y:0,width:400,height:520});
 return Buffer.from(await pdf.save());
}

async function saved(page:Page){
 const button=page.getByRole('button',{name:'Save file',exact:true});
 await expect(button).toBeEnabled({timeout:60000});
 const download=page.waitForEvent('download');
 await button.click();
 return fs.readFile((await (await download).path())!);
}

for(const slug of ['pdf-compress','compress-pdf'])test(`${slug} produces a smaller readable PDF at each preset and preserves a tiny original`,async({page})=>{
 test.setTimeout(220000);
 const input=await imagePdf();
 await page.goto(`/tools/${slug}?lang=en`,{waitUntil:'domcontentloaded'});
 const area=page.locator('#pdf-compression');
 const picker=area.locator('input[type=file]').first();
 await expect(picker).toBeEnabled({timeout:60000});
 await picker.setInputFiles({name:'scan.pdf',mimeType:'application/pdf',buffer:input});
 const select=area.getByRole('combobox');
 const run=area.getByRole('button',{name:slug==='compress-pdf'?'Process now':'Compress PDF',exact:true});
 const sizes:number[]=[];
 for(const preset of ['light','recommended','strong']){
  await select.selectOption(preset);
  await run.click();
  const output=await saved(page);
  const reopened=await PDFDocument.load(output);
  expect(reopened.getPageCount()).toBe(1);
  expect(reopened.getPage(0).getSize()).toEqual({width:400,height:520});
  expect(reopened.getPage(0).node.Contents()).toBeTruthy();
  expect(output.length).toBeLessThan(input.length);
  sizes.push(output.length);
 }
 expect(sizes[2]).toBeLessThan(sizes[0]);
 const pdf=await PDFDocument.create();
 pdf.addPage([400,520]).drawText('Keep readable vector text');
 const tiny=Buffer.from(await pdf.save());
 await picker.setInputFiles({name:'tiny.pdf',mimeType:'application/pdf',buffer:tiny});
 await run.click();
 expect(await saved(page)).toEqual(tiny);
 await expect(area.getByText(/download keeps the original PDF/i)).toBeVisible();
});
