import {test,expect,type Page} from './export-test';
import {PDFDocument} from 'pdf-lib';
import JSZip from 'jszip';
import sharp from 'sharp';
import fs from 'node:fs/promises';
async function isolate(page:Page,toolId:string){let body:any,calls=0;await page.route('**/api/tools/quote',route=>{calls++;body=route.request().postDataJSON();return route.fulfill({json:{id:'isolated-local',tool_id:toolId,quantity:body.quantity,unit_name:'page',amount_rmb:1,amount_usd:1,display_amount:1,display_currency:body.currency,currency:body.currency,metadata:body.metadata,expires_at:new Date(Date.now()+3600000).toISOString()}})});await page.route('**/api/tools/pay/**',route=>route.request().method()==='GET'?route.fulfill({json:{paid:true,quote:{tool_id:toolId,quantity:body.quantity,metadata:body.metadata}}}):route.abort());return ()=>calls}
async function paid(page:Page){await expect(page.getByRole('button',{name:'Confirm & pay',exact:true})).toBeVisible();await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')))}
test('pdf-to-word generates actual editable and visual DOCX files without losing paid completion state (payment isolated)',async({page})=>{
 const calls=await isolate(page,'pdf-to-word');const d=await PDFDocument.create();d.addPage([400,600]).drawText('THIS IS THE VERIFIED EDITABLE PDF CONTENT',{x:20,y:300,size:12});await page.goto('/tools/pdf-to-word?lang=en');const input=page.locator('input[type=file]').first();await expect(input).toBeEnabled();await input.setInputFiles({name:'source.pdf',mimeType:'application/pdf',buffer:Buffer.from(await d.save())});await page.locator('[data-tool-workbench] input[type=checkbox]').uncheck();const local=page.getByTestId('acceptance-convert-word');const legacy=page.locator('[data-tool-workbench]').getByRole('button').filter({hasText:/price|价格/i}).last();await expect(local.or(legacy)).toBeVisible({timeout:30000});const direct=await local.count()>0;await local.or(legacy).click();if(!direct)await paid(page);const buttons=page.getByRole('button',{name:'Save file',exact:true});await expect(buttons).toHaveCount(2);let editable=false,visual=false;for(let n=0;n<2;n++){const pending=page.waitForEvent('download');await buttons.nth(n).click();const zip=await JSZip.loadAsync(await fs.readFile((await (await pending).path())!));const xml=await zip.file('word/document.xml')!.async('string');if(xml.includes('VERIFIED EDITABLE PDF CONTENT'))editable=true;if(Object.keys(zip.files).some(name=>name.startsWith('word/media/')&&!zip.files[name].dir))visual=true}expect(editable).toBe(true);expect(visual).toBe(true);if(!direct)await expect(page.getByText('Task complete',{exact:true})).toBeVisible();expect(calls()).toBe(direct?0:1);await expect(page.getByRole('button',{name:'Confirm & pay',exact:true})).toHaveCount(0);
});
test('handwriting-ocr failed local model remains a paid retry without another quote (payment isolated)',async({page})=>{
 const calls=await isolate(page,'handwriting-ocr');await page.route('**/media/ocr-7.0.0-v1/**',route=>route.fulfill({status:404,body:'ISOLATED_MISSING_ASSET'}));await page.goto('/tools/handwriting-ocr?lang=en');const input=page.locator('input[type=file]').first();await expect(input).toBeEnabled();await input.setInputFiles({name:'source.png',mimeType:'image/png',buffer:await sharp({create:{width:200,height:100,channels:3,background:'white'}}).png().toBuffer()});await page.locator('[data-tool-workbench] select').first().selectOption('multilingual');await page.locator('[data-tool-workbench]').getByRole('button').filter({hasText:/price|价格/i}).last().click();await paid(page);const retry=page.getByRole('button',{name:'Resume paid task',exact:true});await expect(retry).toBeVisible({timeout:45000});await retry.click();await expect(retry).toBeEnabled({timeout:45000});expect(calls()).toBe(1);await expect(page.getByRole('button',{name:'Confirm & pay',exact:true})).toHaveCount(0);
});
test('PDF to Word recognizes a scanned page and also exports a visual Word file',async({page})=>{
 test.setTimeout(180_000);
 const calls=await isolate(page,'pdf-to-word');
 const image=await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="500"><rect width="900" height="500" fill="white"/><text x="48" y="140" font-family="sans-serif" font-size="48">SCANNED OFFICE REPORT</text></svg>')).png().toBuffer();
 const pdf=await PDFDocument.create();
 pdf.addPage([450,250]).drawImage(await pdf.embedPng(image),{x:0,y:0,width:450,height:250});
 await page.goto('/tools/pdf-to-word?lang=en',{waitUntil:'domcontentloaded'});
 const workbench=page.locator('[data-tool-workbench]');
 const picker=workbench.locator('input[type=file]').first();
 await expect(picker).toBeEnabled({timeout:30_000});
 await picker.setInputFiles({name:'scanned-report.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
 await workbench.locator('select').filter({has:page.locator('option[value="eng"]')}).selectOption('eng');
 const local=page.getByTestId('acceptance-convert-word');
 const legacy=workbench.getByRole('button').filter({hasText:/price|价格/i}).last();
 await expect(local.or(legacy)).toBeVisible({timeout:30000});
 const direct=await local.count()>0;
 await local.or(legacy).click();
 if(!direct)await paid(page);
 const save=workbench.getByRole('button',{name:'Save file',exact:true});
 await expect(save).toHaveCount(2,{timeout:120_000});
 for(const [index,kind] of ['editable','visual'].entries()){
  const pending=page.waitForEvent('download');
  await save.nth(index).click();
  const download=await pending;
  expect(download.suggestedFilename()).toBe(`scanned-report-${kind}.docx`);
  const zip=await JSZip.loadAsync(await fs.readFile((await download.path())!));
  if(kind==='editable')expect(await zip.file('word/document.xml')!.async('string')).toContain('SCANNED OFFICE REPORT');
  else expect(Object.keys(zip.files).some(name=>name.startsWith('word/media/')&&!zip.files[name].dir)).toBe(true);
 }
 expect(calls()).toBe(direct?0:1);
});
for(const preset of [0,1,2,3])test(`audio-cleanup preset ${preset} downloads a decodable full MP3 and retains completion (payment isolated)`,async({page})=>{
 test.setTimeout(90000);const calls=await isolate(page,'audio-cleanup'),rate=16000,wav=Buffer.alloc(44+rate*2);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(rate*2,40);for(let i=0;i<rate;i++)wav.writeInt16LE(Math.round(Math.sin(i*2*Math.PI*440/rate)*9000+Math.sin(i*2*Math.PI*50/rate)*1000),44+i*2);
 await page.goto('/tools/audio-cleanup?lang=en');const input=page.locator('input[type=file]').first();await expect(input).toBeEnabled();await input.setInputFiles({name:'tone.wav',mimeType:'audio/wav',buffer:wav});await page.locator('[data-tool-workbench] div.grid button').nth(preset).click();const start=page.locator('[data-tool-workbench] button').filter({hasText:/处理完整音频|full audio|started minute/i}).last();await expect(start).toBeVisible();const direct=await page.getByTestId('audio-cleanup-process').count()>0;await start.click();if(!direct)await paid(page);const save=page.getByRole('button',{name:'Save file',exact:true});await expect(save).toBeVisible({timeout:60000});const waiting=page.waitForEvent('download');await save.click();const bytes=await fs.readFile((await (await waiting).path())!);const duration=await page.evaluate(async base64=>{const ctx=new AudioContext();try{const data=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));return (await ctx.decodeAudioData(data.buffer)).duration}finally{await ctx.close()}},bytes.toString('base64'));expect(duration).toBeGreaterThan(.9);expect(duration).toBeLessThan(1.3);if(!direct)await expect(page.getByText('Task complete',{exact:true})).toBeVisible();expect(calls()).toBe(direct?0:1);
});
