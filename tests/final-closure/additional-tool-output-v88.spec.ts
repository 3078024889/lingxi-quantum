import {test,expect,type Page} from './export-test';
import {PDFDocument,PDFName,PDFDict,rgb} from 'pdf-lib';
import fs from 'node:fs/promises';
import sharp from 'sharp';
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs';
async function source(){const d=await PDFDocument.create();d.setAuthor('Private author');d.setTitle('Private title');for(const [i,width]of [400,420].entries()){const p=d.addPage([width,300]);p.drawText('Hello page '+(i+1),{x:40,y:180,size:18});p.drawRectangle({x:20,y:20,width:30,height:30,color:rgb(1,0,0)})}return Buffer.from(await d.save())}
async function upload(page:Page,name:string,buffer:Buffer,index=0){const input=page.locator('[data-tool-workbench] input[type=file]').nth(index);await expect(input).toBeEnabled();await input.setInputFiles({name,mimeType:name.endsWith('.pdf')?'application/pdf':name.endsWith('.svg')?'image/svg+xml':'image/png',buffer})}
async function download(page:Page){const button=page.getByRole('button',{name:'Save file',exact:true}).first();await expect(button).toBeVisible();const pending=page.waitForEvent('download');await button.click();return fs.readFile((await (await pending).path())!)}
test('pdf-merge-split: merge, extract and rotate all produce independently readable page sequences',async({page})=>{
 const bytes=await source();await page.goto('/tools/pdf-merge-split?lang=en');await page.locator('[data-tool-workbench] input[type=file]').setInputFiles([{name:'a.pdf',mimeType:'application/pdf',buffer:bytes},{name:'b.pdf',mimeType:'application/pdf',buffer:bytes}]);await page.getByRole('button',{name:'Merge PDFs',exact:true}).click();expect((await PDFDocument.load(await download(page))).getPageCount()).toBe(4);
 await page.getByLabel('Page range (extract / rotate)',{exact:true}).fill('2');await page.getByRole('button',{name:'Extract pages',exact:true}).click();expect((await PDFDocument.load(await download(page))).getPages().map(p=>p.getWidth())).toEqual([420]);await page.getByRole('button',{name:'Rotate selected pages 90°',exact:true}).click();expect((await PDFDocument.load(await download(page))).getPages().map(p=>p.getRotation().angle)).toEqual([0,90]);
});
test('pdf-halve-pages: both directions and both orders preserve half-page geometry',async({page})=>{
 await page.goto('/tools/pdf-halve-pages?lang=en');await upload(page,'source.pdf',await source());const selects=page.locator('[data-tool-workbench] select');
 for(const direction of ['left-right','top-bottom'])for(const order of ['first-second','second-first']){await selects.nth(0).selectOption(direction);await selects.nth(1).selectOption(order);await page.getByRole('button',{name:'Split pages in half',exact:true}).click();const doc=await PDFDocument.load(await download(page));expect(doc.getPageCount()).toBe(4);expect(doc.getPages().map(p=>p.getSize())).toEqual(direction==='left-right'?[{width:200,height:300},{width:200,height:300},{width:210,height:300},{width:210,height:300}]:[{width:400,height:150},{width:400,height:150},{width:420,height:150},{width:420,height:150}]);const first=doc.getPage(0).getCropBox();expect(direction==='left-right'?first.x:first.y).toBe(order==='first-second'?(direction==='left-right'?0:150):(direction==='left-right'?200:0));}
});
test('pdf-metadata-editor: Unicode fields and keyword separators survive actual output readback',async({page})=>{
 await page.goto('/tools/pdf-metadata-editor?lang=en');await upload(page,'source.pdf',await source());await expect(page.getByLabel('Title',{exact:true})).toHaveValue('Private title');for(const [label,value]of [['Title','中文标题 🌍'],['Author','作者 Ada'],['Subject','Subject'],['Keywords','one，二; three']])await page.getByLabel(label,{exact:true}).fill(value);await page.getByRole('button',{name:'Process',exact:true}).click();const d=await PDFDocument.load(await download(page),{updateMetadata:false});expect(d.getTitle()).toBe('中文标题 🌍');expect(d.getAuthor()).toBe('作者 Ada');expect(d.getSubject()).toBe('Subject');expect(d.getKeywords()).toContain('二');expect(d.getPageCount()).toBe(2);
});
test('pdf-metadata-editor: damaged replacement never exposes the prior document fields',async({page})=>{
 await page.goto('/tools/pdf-metadata-editor?lang=en');
 await upload(page,'source.pdf',await source());
 const title=page.getByLabel('Title',{exact:true});
 await expect(title).toHaveValue('Private title');
 await upload(page,'damaged.pdf',Buffer.from('%PDF-1.7 incomplete'));
 await expect(page.locator('[data-tool-workbench]').getByRole('alert')).toBeVisible();
 await expect(title).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Process',exact:true})).toHaveCount(0);
 const clean=await PDFDocument.create({updateMetadata:false});
 clean.addPage().drawText('Replacement document body');
 await upload(page,'replacement.pdf',Buffer.from(await clean.save()));
 await expect(title).toHaveValue('');
 await page.getByRole('button',{name:'Process',exact:true}).click();
 const result=await PDFDocument.load(await download(page),{updateMetadata:false});
 expect(result.getTitle()).toBe('');
 expect(result.getPageCount()).toBe(1);
});
test('pdf-page-numbers: original page boxes and content survive at two selected margins',async({page})=>{
 await page.goto('/tools/pdf-page-numbers?lang=en',{waitUntil:'domcontentloaded'});
 await upload(page,'source.pdf',await source());
 for(const margin of ['20','45']){
  await page.locator('[data-tool-workbench] input[type=number]').fill(margin);
  await page.getByRole('button',{name:'Add PDF page numbers',exact:true}).click();
  const bytes=await download(page);
  const d=await PDFDocument.load(bytes);
  expect(d.getPages().map(p=>p.getWidth())).toEqual([400,420]);
  const pdf=await getDocument({data:new Uint8Array(bytes)}).promise;
  try{
   for(let pageNumber=1;pageNumber<=2;pageNumber++){
    const rendered=await pdf.getPage(pageNumber);
    const text=(await rendered.getTextContent()).items;
    expect(text.some(item=>'str' in item&&item.str===`Hello page ${pageNumber}`)).toBe(true);
    const number=text.find(item=>'str' in item&&item.str===String(pageNumber));
    if(!number||!('transform' in number))throw new Error('Page number missing from PDF');
    expect(number.transform[5]).toBeCloseTo(Number(margin),1);
    expect(number.transform[4]+number.width/2).toBeCloseTo(d.getPage(pageNumber-1).getWidth()/2,1);
   }
  }finally{await pdf.destroy();}
 }
});
test('privacy-cleaner: scan and downloaded PDF cleanup remove all properties without a replacement producer',async({page})=>{
 await page.goto('/tools/privacy-cleaner?lang=en');await upload(page,'source.pdf',await source());await page.getByRole('button',{name:'Scan metadata',exact:true}).click();await expect(page.locator('[data-tool-workbench]')).toContainText('Author');await page.getByRole('button',{name:'Clean & export',exact:true}).click();const d=await PDFDocument.load(await download(page),{updateMetadata:false});expect(d.context.trailerInfo.Info).toBeUndefined();expect(d.getPageCount()).toBe(2);
});
for(const rule of [0,1])test(`pdf-overlay: overlay rule ${rule} produces readable original pages and embedded overlay content`,async({page})=>{
 await page.goto('/tools/pdf-overlay?lang=en');const bytes=await source();await upload(page,'source.pdf',bytes,0);await upload(page,'overlay.pdf',bytes,1);await page.locator('[data-tool-workbench] input[type=radio]').nth(rule).check();await page.getByRole('button',{name:'Process',exact:true}).click();const d=await PDFDocument.load(await download(page));expect(d.getPages().map(p=>p.getWidth())).toEqual([400,420]);for(const p of d.getPages())expect(p.node.Resources()?.lookup(PDFName.of('XObject'),PDFDict).keys().length).toBeGreaterThan(0);
});
test('long-image: both directions, all alignments and all formats produce the expected actual pixels',async({page})=>{
 test.setTimeout(90000);const red=await sharp({create:{width:80,height:60,channels:3,background:'red'}}).png().toBuffer(),blue=await sharp({create:{width:40,height:40,channels:3,background:'blue'}}).png().toBuffer();await page.goto('/tools/long-image?lang=en');await page.locator('[data-tool-workbench] input[type=file]').setInputFiles([{name:'red.png',mimeType:'image/png',buffer:red},{name:'blue.png',mimeType:'image/png',buffer:blue}]);await page.getByLabel('Gap px',{exact:true}).fill('5');
 for(const orientation of ['vertical','horizontal'])for(const align of ['start','center','end'])for(const format of ['image/png','image/jpeg','image/webp']){
  await page.getByRole('combobox',{name:'Direction',exact:true}).selectOption(orientation);await page.getByRole('combobox',{name:'Alignment',exact:true}).selectOption(align);await page.getByRole('combobox',{name:'Output format',exact:true}).selectOption(format);await page.getByRole('button',{name:'Create long image',exact:true}).click();const out=await sharp(await download(page)).removeAlpha().raw().toBuffer({resolveWithObject:true});expect([out.info.width,out.info.height]).toEqual(orientation==='vertical'?[80,105]:[125,60]);const offset=align==='start'?0:align==='center'?(orientation==='vertical'?20:10):(orientation==='vertical'?40:20),x=orientation==='vertical'?offset+20:105,y=orientation==='vertical'?85:offset+20,index=(y*out.info.width+x)*out.info.channels;expect(out.data[index+2]).toBeGreaterThan(180);expect(out.data[index]).toBeLessThan(80);
 }
});
test('svg-to-png: every output scale produces a decodable PNG with scaled dimensions',async({page})=>{
 await page.goto('/tools/svg-to-png?lang=en');await upload(page,'vector.svg',Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="17" height="11"><rect width="17" height="11" fill="red"/></svg>'));for(const scale of ['1','2','3','4']){await page.getByRole('combobox',{name:'Output scale',exact:true}).selectOption(scale);await page.getByRole('button',{name:'Convert to PNG',exact:true}).click();const metadata=await sharp(await download(page)).metadata();expect([metadata.width,metadata.height,metadata.format]).toEqual([17*Number(scale),11*Number(scale),'png'])}
});
test('document-copy-layout: all tones and optional purpose text generate an actual A4 PDF',async({page})=>{
 const image=await sharp({create:{width:320,height:200,channels:3,background:'#f03590'}}).png().toBuffer();await page.goto('/tools/document-copy-layout?lang=en');await upload(page,'front.png',image);for(const tone of ['bw','gray','color'])for(const purpose of [false,true]){await page.getByTestId('document-copy-tone-'+tone).check();await page.getByTestId('document-copy-purpose-toggle').setChecked(purpose);if(purpose)await page.locator('[data-tool-workbench]').getByRole('textbox').fill('仅用于测试');await page.getByRole('button',{name:'Create A4 PDF',exact:true}).click();const doc=await PDFDocument.load(await download(page));expect(doc.getPageCount()).toBe(1);expect(doc.getPage(0).getWidth()).toBeCloseTo(595.28,0);expect(doc.getPage(0).getHeight()).toBeCloseTo(841.89,0)}
});
