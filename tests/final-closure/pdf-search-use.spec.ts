import fs from 'node:fs/promises';
import {PDFDocument} from 'pdf-lib';
import {expect,test} from './export-test';

async function document(name:string,pages:string[]){
 const pdf=await PDFDocument.create();
 for(const text of pages)pdf.addPage([420,360]).drawText(text,{x:20,y:210});
 return {name,mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())};
}

test('PDF search exports accurate file names, pages and counts across literal and regex searches',async({page})=>{
 const first=await document('first.pdf',['Alpha alpha','Alpha-42']);
 const second=await document('second.pdf',['No matching names','alpha']);
 await page.goto('/tools/pdf-search?lang=en',{waitUntil:'domcontentloaded'});
 const area=page.locator('[data-tool-workbench]');
 const upload=area.locator('input[type=file]');
 await expect(upload).toBeEnabled({timeout:30000});
 await upload.setInputFiles([first,second]);
 const query=area.getByRole('textbox');
 const run=area.getByRole('button',{name:'Search all PDFs',exact:true});
 const save=area.getByRole('button',{name:'Save file',exact:true});
 async function csv(){
  await run.click();
  await expect(save).toBeVisible({timeout:45000});
  const download=page.waitForEvent('download');
  await save.click();
  return fs.readFile((await (await download).path())!,'utf8');
 }
 await query.fill('Alpha');
 const insensitive=await csv();
 expect(insensitive).toContain('"first.pdf","1","2","Alpha alpha"');
 expect(insensitive).toContain('"first.pdf","2","1","Alpha-42"');
 expect(insensitive).toContain('"second.pdf","2","1","alpha"');
 const [caseSensitive,regex]=await area.getByRole('checkbox').all();
 await caseSensitive.check();
 const exact=await csv();
 expect(exact).toContain('"first.pdf","1","1","Alpha alpha"');
 expect(exact).not.toContain('second.pdf');
 await regex.check();
 await query.fill('Alpha-\\d+');
 const pattern=await csv();
 expect(pattern.trim().split('\n')).toHaveLength(2);
 expect(pattern).toContain('"first.pdf","2","1","Alpha-42"');
 await query.fill('[');
 await run.click();
 await expect(area.getByText(/check the expression/i)).toBeVisible();
 await expect(save).toHaveCount(0);
 await query.fill('missing-123');
 await run.click();
 await expect(area.getByText(/No matches in the text layer/i)).toBeVisible();
 await expect(save).toHaveCount(0);

 await upload.setInputFiles({name:'damaged.pdf',mimeType:'application/pdf',buffer:Buffer.from('Damaged PDF')});
 await regex.uncheck();
 await caseSensitive.uncheck();
 await query.fill('Alpha');
 const partial=await csv();
 expect(partial).toContain('"second.pdf","2","1","alpha"');
 await expect(area.getByRole('status').filter({hasText:'Could not read these PDFs'})).toContainText('damaged.pdf');
});
