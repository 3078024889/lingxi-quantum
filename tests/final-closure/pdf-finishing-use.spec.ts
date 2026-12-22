import fs from 'node:fs/promises';
import {PDFDocument} from 'pdf-lib';
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs';
import {expect,test,type Locator,type Page} from './export-test';

async function source(name:string,pages:string[]){
 const pdf=await PDFDocument.create();
 for(const text of pages)pdf.addPage([480,680]).drawText(text,{x:40,y:320});
 return {name,mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())};
}

async function workbench(page:Page,slug:string){
 await page.goto(`/tools/${slug}?lang=en`,{waitUntil:'domcontentloaded'});
 const area=page.locator('[data-tool-workbench]');
 const picker=area.locator('input[type=file]').first();
 await expect(picker).toBeEnabled({timeout:60000});
 await picker.setInputFiles(await source('base.pdf',['Body One','Body Two','Body Three']));
 return area;
}

async function downloadText(page:Page,area:Locator){
 await area.getByRole('button',{name:'Process',exact:true}).click();
 const save=area.getByRole('button',{name:'Save file',exact:true});
 await expect(save).toBeVisible({timeout:45000});
 const download=page.waitForEvent('download');
 await save.click();
 const saved=await download;
 const bytes=await fs.readFile((await saved.path())!);
 const pdf=await getDocument({data:new Uint8Array(bytes)}).promise;
 try{
  const output:string[]=[];
  for(let index=1;index<=pdf.numPages;index++){
   const current=await pdf.getPage(index);
   const text=await current.getTextContent();
   output.push(text.items.flatMap(item=>'str' in item?[item.str]:[]).join(' ').replace(/\s+/g,' ').trim());
  }
  return output;
 }finally{await pdf.destroy();}
}

test('PDF overlay preserves all source pages and both overlay page rules',async({page})=>{
 const area=await workbench(page,'pdf-overlay');
 await area.locator('input[type=file]').nth(1).setInputFiles(await source('overlay.pdf',['Template First','Template Second']));
 expect(await downloadText(page,area)).toEqual(['Body One Template First','Body Two Template First','Body Three Template First']);
 await area.getByRole('radio',{name:'Match pages; repeat the last overlay page when needed'}).check();
 expect(await downloadText(page,area)).toEqual(['Body One Template First','Body Two Template Second','Body Three Template Second']);
});

test('PDF header/footer exports headers, footers and only the selected numbering',async({page})=>{
 const area=await workbench(page,'pdf-header-footer');
 await area.getByRole('textbox',{name:'Header text'}).fill('Intake header');
 await area.getByRole('textbox',{name:'Footer text'}).fill('Intake footer');
 const numbered=await downloadText(page,area);
 for(const [index,text] of numbered.entries()){
  expect(text).toContain('Intake header');
  expect(text).toContain('Intake footer');
  expect(text).toContain(`${index+1} / 3`);
 }
 await area.getByRole('checkbox',{name:'Add page numbers'}).uncheck();
 const plain=await downloadText(page,area);
 expect(plain).toHaveLength(3);
 for(const text of plain){
  expect(text).toContain('Intake header');
  expect(text).toContain('Intake footer');
  expect(text).not.toContain('/ 3');
 }
});

test('PDF Bates numbering respects prefix, suffix, starting number and padding',async({page})=>{
 const area=await workbench(page,'pdf-bates-numbering');
 await area.getByRole('textbox',{name:'Number prefix'}).fill('CASE-');
 await area.getByRole('textbox',{name:'Number suffix'}).fill('-A');
 await area.getByRole('spinbutton',{name:'Starting number'}).fill('98');
 await area.getByRole('spinbutton',{name:'Number digits'}).fill('4');
 const output=await downloadText(page,area);
 expect(output).toHaveLength(3);
 for(const [index,text] of output.entries())expect(text).toContain(`CASE-${String(98+index).padStart(4,'0')}-A`);
});
