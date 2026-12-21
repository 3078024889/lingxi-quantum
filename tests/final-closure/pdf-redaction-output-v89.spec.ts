import {test,expect,type Page} from './export-test';
import {PDFDocument,PDFName,PDFDict,rgb} from 'pdf-lib';
import fs from 'node:fs/promises';

async function upload(page:Page){
 const doc=await PDFDocument.create();doc.setAuthor('PRIVATE_METADATA');
 for(const [w,h]of [[400,600],[600,400]]){const p=doc.addPage([w,h]);p.drawRectangle({x:0,y:0,width:w,height:h,color:rgb(1,1,1)});p.drawText('SECRET_UNDER_REDACTION',{x:40,y:h*.55,size:16});p.drawText('PUBLIC CONTENT',{x:40,y:30,size:14})}
 await page.goto('/tools/pdf-redact?lang=en');await expect(page.locator('input[type=file]').first()).toBeEnabled();await page.locator('input[type=file]').first().setInputFiles({name:'private.pdf',mimeType:'application/pdf',buffer:Buffer.from(await doc.save())});await expect(page.locator('[data-redaction-surface] img')).toBeVisible({timeout:30_000});await expect(page.getByRole('spinbutton',{name:'Page',exact:true})).toBeEnabled();
}
async function mark(page:Page,x=.08,y=.35,w=.82,h=.18){
 const area=page.locator('[data-redaction-surface]');
 const previous=await area.locator('[data-redaction-box]').count();
 await page.getByRole('button',{name:'Draw redaction',exact:true}).click();
 await expect(area).toHaveAttribute('data-mode','draw');
 await area.evaluate(element=>element.scrollIntoView({block:'center'}));
 await expect.poll(()=>area.evaluate((element,position)=>{
  const box=element.getBoundingClientRect();
  const start=document.elementFromPoint(box.left+position.x*box.width,box.top+position.y*box.height);
  return element.contains(start);
 },{x,y})).toBe(true);
 const box=(await area.boundingBox())!;
 await page.mouse.move(box.x+x*box.width,box.y+y*box.height);await page.mouse.down();await page.mouse.move(box.x+(x+w)*box.width,box.y+(y+h)*box.height,{steps:4});await page.mouse.up();
 await expect(area).toHaveAttribute('data-mode','scroll');
 await expect(area.locator('[data-redaction-box]')).toHaveCount(previous+1);
}
test('pdf-redact starts in scroll mode and uses opaque multiple areas with undo and page retention',async({page})=>{
 await page.setViewportSize({width:1440,height:1200});
 await upload(page);const area=page.locator('[data-redaction-surface]');await expect(area).toHaveCSS('touch-action','pan-y pinch-zoom');await expect(page.locator('[data-redaction-box]')).toHaveCount(0);await mark(page);await mark(page,.15,.1,.2,.08);await expect(page.locator('[data-redaction-box]')).toHaveCount(2);await expect(page.locator('[data-redaction-box]').first()).toHaveCSS('background-color','rgb(0, 0, 0)');await page.getByRole('button',{name:'Undo last',exact:true}).click();await expect(page.locator('[data-redaction-box]')).toHaveCount(1);
 await page.getByRole('spinbutton',{name:'Page',exact:true}).fill('2');await expect(page.getByRole('spinbutton',{name:'Page',exact:true})).toBeEnabled();await expect(page.locator('[data-redaction-box]')).toHaveCount(0);await mark(page);await page.getByRole('spinbutton',{name:'Page',exact:true}).fill('1');await expect(page.getByRole('spinbutton',{name:'Page',exact:true})).toBeEnabled();await expect(page.locator('[data-redaction-box]')).toHaveCount(1);await page.getByRole('button',{name:'Clear page',exact:true}).click();await expect(page.locator('[data-redaction-box]')).toHaveCount(0);
});
for(const all of [false,true])test(`pdf-redact exports opaque rebuilt pages and charges document pages, all-pages=${all} (payment isolated)`,async({page},info)=>{
 let request:any;let payWrites=0;
 await page.route('**/api/tools/quote',async route=>{if(route.request().method()!=='POST')return route.fulfill({status:404,json:{}});request=route.request().postDataJSON();await route.fulfill({json:{id:'redaction-isolated',tool_id:'pdf-redact',quantity:request.quantity,unit_name:'page',amount_rmb:request.quantity,amount_usd:request.quantity,display_amount:request.quantity,display_currency:request.currency,currency:request.currency,expires_at:new Date(Date.now()+3600000).toISOString(),metadata:request.metadata}})});
 await page.route('**/api/tools/pay/**',route=>{if(route.request().method()!=='GET'){payWrites++;return route.abort()}return route.fulfill({json:{paid:true,quote:{tool_id:'pdf-redact',quantity:request.quantity,metadata:request.metadata}}})});
 await upload(page);if(all)await page.getByRole('combobox',{name:'Same area on every page',exact:true}).selectOption('all');await mark(page);const direct=await page.getByTestId('acceptance-create-redacted').count()>0;await page.getByRole('button',{name:'Create safely redacted PDF',exact:true}).click();if(!direct){await expect(page.getByRole('button',{name:'Confirm & pay',exact:true})).toBeVisible();expect(request.quantity).toBe(2);expect(request.metadata.pages).toBe(2);expect(request.metadata.draftId).toBeTruthy();}
 await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));const save=page.getByRole('button',{name:'Save file',exact:true});await expect(save).toBeVisible({timeout:45000});const pending=page.waitForEvent('download');await save.click();const bytes=await fs.readFile((await (await pending).path())!);const doc=await PDFDocument.load(bytes,{updateMetadata:false});expect(doc.getPages().map(p=>p.getSize())).toEqual([{width:400,height:600},{width:600,height:400}]);expect(doc.context.trailerInfo.Info).toBeUndefined();expect(doc.catalog.has(PDFName.of('Names'))).toBe(false);for(const p of doc.getPages()){expect(p.node.Annots()?.size()||0).toBe(0);const images=p.node.Resources()?.lookup(PDFName.of('XObject'),PDFDict);expect(images?.keys()).toHaveLength(1)}expect(payWrites).toBe(0);if(direct)expect(request).toBeUndefined();await info.attach(`redacted-${all?'all':'one'}.pdf`,{body:bytes,contentType:'application/pdf'});await fs.writeFile(info.outputPath(`redacted-${all?'all':'one'}.pdf`),bytes);
});
test('paid tool sign-in failure explains recovery while preserving selected redactions',async({page})=>{
 await page.route('**/api/tools/quote',route=>route.fulfill({status:401,json:{error:'请先登录'}}));await upload(page);await mark(page);test.skip(await page.getByTestId('acceptance-create-redacted').count()>0,'Legacy quote sign-in is only used before the tool-pass cutover');await page.getByRole('button',{name:'Create safely redacted PDF',exact:true}).click();const link=page.getByRole('link',{name:/Sign in first/});await expect(link).toHaveAttribute('target','_blank');await expect(page.locator('[data-redaction-box]')).toHaveCount(1);
});
test('pdf-redact mobile scroll gesture does not draw a redaction',async({page,isMobile,context})=>{
 test.skip(!isMobile,'Touch scrolling requires the mobile project');await upload(page);await page.locator('[data-redaction-surface]').scrollIntoViewIfNeeded();const area=(await page.locator('[data-redaction-surface]').boundingBox())!,x=Math.max(30,area.x+area.width/2),y=Math.min(600,area.y+area.height*.65),before=await page.evaluate(()=>scrollY);const session=await context.newCDPSession(page);await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let n=1;n<=8;n++){await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-n*22}]});await page.waitForTimeout(25)}await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await expect.poll(()=>page.evaluate(()=>scrollY)).toBeGreaterThan(before+30);await expect(page.locator('[data-redaction-box]')).toHaveCount(0);await session.detach();
});
for(const slug of ['pdf-editor','e-sign-pdf'])test(`${slug} paid export sign-in recovery retains the actual uploaded PDF`,async({page})=>{
 await page.route('**/api/tools/quote',route=>route.fulfill({status:401,json:{error:'请先登录'}}));const d=await PDFDocument.create();d.addPage();await page.goto('/tools/'+slug+'?lang=en');const input=page.locator('input[type=file][accept*=pdf]').first();await expect(input).toBeEnabled();await input.setInputFiles({name:'source.pdf',mimeType:'application/pdf',buffer:Buffer.from(await d.save())});await expect(page.getByTestId('paid-export-start')).toBeEnabled();await page.getByTestId('paid-export-start').click();await expect(page.getByRole('link',{name:/Sign in first/})).toHaveAttribute('target','_blank');await expect(page.getByTestId('pdf-source-page-count')).toContainText('1');
});
