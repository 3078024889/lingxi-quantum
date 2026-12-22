import {test,expect} from './export-test';
import {degrees,PDFDocument} from 'pdf-lib';
import {getDocument,Util} from 'pdfjs-dist/legacy/build/pdf.mjs';
import fs from 'node:fs/promises';
for(const merge of [false,true])test(`batch-pdf actual form PDF export preserves or flattens forms, merge=${merge} (payment isolated)`,async({page})=>{
 let request:any;await page.route('**/api/tools/quote',async route=>{request=route.request().postDataJSON();return route.fulfill({json:{id:'isolated-batch',tool_id:'batch-pdf',quantity:1,unit_name:'batch',amount_rmb:3,amount_usd:3,display_amount:3,display_currency:request.currency,currency:request.currency,metadata:request.metadata,expires_at:new Date(Date.now()+3600000).toISOString()}})});await page.route('**/api/tools/pay/**',route=>route.request().method()==='GET'?route.fulfill({json:{paid:true,quote:{tool_id:'batch-pdf',quantity:1,metadata:request.metadata}}}):route.abort());
 const d=await PDFDocument.create();d.setAuthor('PRIVATE AUTHOR');const p=d.addPage([400,600]);p.setCropBox(35,60,330,480);const second=d.addPage([420,600]);second.setCropBox(40,70,320,460);second.setRotation(degrees(180));const field=d.getForm().createTextField('name');field.setText('VISIBLE FORM');field.addToPage(p,{x:40,y:100,width:150,height:30});const bytes=Buffer.from(await d.save());await page.goto('/tools/batch-pdf?lang=en');const input=page.locator('input[type=file]').first();await expect(input).toBeEnabled();await input.setInputFiles([{name:'one.pdf',mimeType:'application/pdf',buffer:bytes},{name:'two.pdf',mimeType:'application/pdf',buffer:bytes}]);await page.getByRole('combobox').filter({has:page.locator('option[value="90"]')}).selectOption('90');await page.getByRole('checkbox',{name:'Remove title, author, keywords and common file details',exact:true}).check();await page.getByRole('checkbox',{name:'Add page numbers to each PDF',exact:true}).check();await page.getByRole('checkbox',{name:'Merge into one PDF after processing',exact:true}).setChecked(merge);if(merge)await expect(page.getByRole('checkbox',{name:'Fix form fields into the PDF for consistent display',exact:true})).toBeChecked();await page.getByPlaceholder('Example: Internal',{exact:true}).fill('INTERNAL');await page.locator('[data-tool-workbench] input[type=range]').fill('0.3');const direct=await page.getByTestId('batch-pdf-process').count()>0;await page.getByRole('button',{name:'Process 2 PDFs',exact:true}).click();if(!direct){await expect(page.getByRole('button',{name:'Confirm & pay',exact:true})).toBeVisible();await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));}const buttons=page.getByRole('button',{name:'Save file',exact:true});await expect(buttons).toHaveCount(merge?1:2);for(let i=0;i<(merge?1:2);i++){const waiting=page.waitForEvent('download');await buttons.nth(i).click();const bytes=await fs.readFile((await (await waiting).path())!);const doc=await PDFDocument.load(bytes,{updateMetadata:false});expect(doc.getPageCount()).toBe(merge?4:2);expect(doc.getPages().map(p=>p.getRotation().angle)).toEqual(merge?[90,270,90,270]:[90,270]);await checkViewerLabels(bytes);expect(doc.context.trailerInfo.Info).toBeUndefined();if(merge)expect(doc.getForm().getFields()).toHaveLength(0);else expect(doc.getForm().getTextField('name').getText()).toBe('VISIBLE FORM')}if(direct)expect(request).toBeUndefined();else{expect(request.toolId).toBe('batch-pdf');expect(request.quantity).toBe(1);}
});

async function checkViewerLabels(bytes:Buffer){
 const document=await getDocument({data:new Uint8Array(bytes),useSystemFonts:true}).promise;
 try{
  for(let n=1;n<=document.numPages;n++){
   const page=await document.getPage(n);
   const view=page.getViewport({scale:1});
   const items=(await page.getTextContent()).items;
   const number=items.find(item=>'str' in item&&item.str===`${(n-1)%2+1} / 2`);
   const watermark=items.find(item=>'str' in item&&item.str==='INTERNAL');
   if(!number||!('transform' in number)||!watermark||!('transform' in watermark))throw Error('Expected both labels in visible document text');
   const [a,b,,,x,y]=Util.transform(view.transform,number.transform);
   expect(a).toBeGreaterThan(0);
   expect(b).toBeCloseTo(0);
   expect(x+number.width/2).toBeCloseTo(view.width/2,1);
   expect(y).toBeCloseTo(view.height-18,1);
   const [wa,wb,,,wx,wy]=Util.transform(view.transform,watermark.transform);
   expect(Math.atan2(wb,wa)*180/Math.PI).toBeCloseTo(28,1);
   expect(wx+watermark.width*Math.cos(28*Math.PI/180)/2).toBeCloseTo(view.width/2,1);
   expect(wy+watermark.width*Math.sin(28*Math.PI/180)/2).toBeCloseTo(view.height/2,1);
  }
 }finally{await document.destroy()}
}