import fs from 'node:fs/promises';
import {PDFDocument} from 'pdf-lib';
import JSZip from 'jszip';
import {expect,test,type Locator} from './export-test';

async function source(name:string,widths:number[]){
 const pdf=await PDFDocument.create();
 for(const [index,width] of widths.entries())pdf.addPage([width,600]).drawText(`${name} page ${index+1}`);
 return {name,mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())};
}

test('PDF workspace preserves navigation, ordering and undo in both export modes',async({page})=>{
 test.setTimeout(150000);
 const first=await source('first.pdf',[400,410]);
 const second=await source('second.pdf',[420]);
 await page.goto('/tools/pdf-workspace?lang=en',{waitUntil:'domcontentloaded'});
 const area=page.locator('[data-tool-workbench]');
 const picker=area.locator('input[type=file]').first();
 await expect(picker).toBeEnabled({timeout:60000});
 await picker.setInputFiles([first,second]);
 const firstPage=area.locator('[data-page-key="0:0"]');
 const secondPage=area.locator('[data-page-key="0:1"]');
 const lastPage=area.locator('[data-page-key="1:0"]');
 const keys=()=>area.locator('[data-page-key]').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('data-page-key')));
 await lastPage.getByRole('button',{name:'Move earlier'}).click();
 expect(await keys()).toEqual(['0:0','1:0','0:1']);
 await firstPage.getByRole('button',{name:'Move later'}).click();
 expect(await keys()).toEqual(['1:0','0:0','0:1']);
 await lastPage.getByRole('button',{name:'Rotate page'}).click();
 await secondPage.getByRole('button',{name:'Delete',exact:true}).click();
 expect(await keys()).toEqual(['1:0','0:0']);
 await area.getByRole('button',{name:'Undo',exact:true}).click();
 expect(await keys()).toEqual(['1:0','0:0','0:1']);
 const run=area.getByRole('button',{name:'Create organized PDF'});
 async function download(button:Locator){
  const pending=page.waitForEvent('download');
  await button.click();
  return fs.readFile((await (await pending).path())!);
 }
 await run.click();
 const output=area.getByRole('button',{name:'Save file',exact:true});
 const merged=await PDFDocument.load(await download(output));
 expect(merged.getPages().map(leaf=>[leaf.getWidth(),leaf.getRotation().angle])).toEqual([[420,90],[400,0],[410,0]]);
 await area.getByRole('checkbox',{name:'Save each page separately'}).check();
 await expect(output).toHaveCount(0);
 await run.click();
 await expect(output).toHaveCount(3,{timeout:45000});
 const bundle=await download(area.getByRole('button',{name:'Download ZIP',exact:true}));
 const zip=await JSZip.loadAsync(bundle);
 const entries=Object.values(zip.files).filter(row=>!row.dir);
 const reopened=await Promise.all(entries.map(async entry=>PDFDocument.load(await entry.async('uint8array'))));
 expect(reopened.map(doc=>doc.getPageCount())).toEqual([1,1,1]);
 expect(reopened.map(doc=>[doc.getPage(0).getWidth(),doc.getPage(0).getRotation().angle])).toEqual([[420,90],[400,0],[410,0]]);

 const big=await source('paginated.pdf',Array.from({length:25},(_,index)=>400+index));
 await picker.setInputFiles(big);
 const groups=area.getByRole('navigation',{name:'Browse PDF pages'});
 const range=groups.getByRole('combobox',{name:'Displayed page range'});
 await expect(range).toHaveValue('0');
 await groups.getByRole('button',{name:'Next',exact:true}).click();
 expect(await keys()).toEqual(['0:24']);
 await groups.getByRole('button',{name:'Previous',exact:true}).click();
 await expect(area.locator('[data-page-key]')).toHaveCount(24);
 await range.selectOption('1');
 expect(await keys()).toEqual(['0:24']);
});

test('dragging a PDF page on the organizer updates the downloaded order',async({page},info)=>{
 test.setTimeout(120000);
 await page.goto('/tools/pdf-workspace?lang=en',{waitUntil:'domcontentloaded'});
 const area=page.locator('[data-tool-workbench]');
 const picker=area.locator('input[type=file]').first();
 await expect(picker).toBeEnabled({timeout:60000});
 await picker.setInputFiles(await source('sortable.pdf',[400,410]));
 const cards=area.locator('[data-page-key]');
 await expect(cards).toHaveCount(2);
 const handle=cards.first().getByRole('button',{name:'Drag to reorder'});
 await handle.scrollIntoViewIfNeeded();
 const from=await handle.boundingBox();
 const to=await cards.last().boundingBox();
 if(!from||!to)throw new Error('Page controls were not visible');
 const start={x:from.x+from.width/2,y:from.y+from.height/2};
 const end={x:to.x+to.width/2,y:start.y};
 if(info.project.name==='mobile-chromium'){
  const session=await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
  await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[end]});
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }else{
  await page.mouse.move(start.x,start.y);
  await page.mouse.down();
  await page.mouse.move(end.x,end.y,{steps:8});
  await page.mouse.up();
 }
 await expect(cards.first()).toHaveAttribute('data-page-key','0:1');
 await area.getByRole('button',{name:'Create organized PDF'}).click();
 const pending=page.waitForEvent('download');
 await area.getByRole('button',{name:'Save file',exact:true}).click();
 const pdf=await PDFDocument.load(await fs.readFile((await (await pending).path())!));
 expect(pdf.getPages().map(leaf=>leaf.getWidth())).toEqual([410,400]);
});
