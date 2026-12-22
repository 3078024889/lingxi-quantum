import fs from 'node:fs/promises';
import sharp from 'sharp';
import {expect,test} from './export-test';

test('image workspace downloads the chosen crop, watermark and hand-drawn signature',async({page,isMobile})=>{
 test.setTimeout(210000);
 await page.goto('/tools/image-workspace?lang=en',{waitUntil:'domcontentloaded'});
 const area=page.locator('[data-tool-workbench]');
 const picker=area.locator('input[type=file]').first();
 await expect(picker).toBeEnabled({timeout:60000});
 const input=await sharp({create:{width:360,height:240,channels:3,background:'#fff'}}).png().toBuffer();
 await picker.setInputFiles({name:'source.png',mimeType:'image/png',buffer:input});
 const run=area.getByRole('button',{name:'Create image',exact:true});
 const save=area.getByRole('button',{name:'Save file',exact:true});
 async function output(){
  await run.click();
  await expect(save).toBeEnabled({timeout:45000});
  const waiting=page.waitForEvent('download');
  await save.click();
  return fs.readFile((await (await waiting).path())!);
 }
 await area.getByRole('button',{name:'Crop & resize',exact:true}).click();
 await area.getByRole('button',{name:'1:1',exact:true}).click();
 await area.getByRole('button',{name:'½',exact:true}).click();
 const crop=await sharp(await output()).metadata();
 expect([crop.width,crop.height,crop.format]).toEqual([120,120,'png']);
 await area.getByRole('button',{name:'Original',exact:true}).click();
 await area.getByRole('button',{name:'1×',exact:true}).click();
 await area.getByRole('button',{name:'Text & watermark',exact:true}).click();
 await area.getByRole('textbox',{name:'Watermark text',exact:true}).fill('SAMPLE');
 await area.getByRole('button',{name:'Text color #dc2626',exact:true}).click();
 await area.getByRole('slider',{name:'Text size',exact:true}).fill('0.1');
 await area.getByRole('button',{name:'Signature',exact:true}).click();
 const pad=area.getByLabel('Signature drawing area',{exact:true});
 await pad.scrollIntoViewIfNeeded();
 const rect=(await pad.boundingBox())!;
 const points=[{x:rect.x+rect.width*.15,y:rect.y+rect.height*.35},{x:rect.x+rect.width*.45,y:rect.y+rect.height*.62},{x:rect.x+rect.width*.8,y:rect.y+rect.height*.38}];
 if(isMobile){
  const client=await page.context().newCDPSession(page);
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[points[0]]});
  for(const point of points.slice(1))await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point]});
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }else{
  await page.mouse.move(points[0].x,points[0].y);
  await page.mouse.down();
  for(const point of points.slice(1))await page.mouse.move(point.x,point.y,{steps:4});
  await page.mouse.up();
 }
 await area.getByRole('button',{name:'Place on image',exact:true}).click();
 await expect(area.getByRole('img',{name:'Signature',exact:true})).toBeVisible();
 const edited=await output();
 const pixels=await sharp(edited).removeAlpha().raw().toBuffer({resolveWithObject:true});
 expect([pixels.info.width,pixels.info.height]).toEqual([360,240]);
 const upper=await sharp(edited).extract({left:20,top:10,width:175,height:80}).stats();
 const lower=await sharp(edited).extract({left:205,top:145,width:130,height:75}).stats();
 expect(upper.channels[1].min).toBeLessThan(160);
 expect(lower.channels[0].min).toBeLessThan(230);
 await area.getByRole('button',{name:'Remove signature',exact:true}).click();
 await expect(area.getByRole('img',{name:'Signature',exact:true})).toHaveCount(0);
 const format=area.getByRole('combobox',{name:'Format',exact:true});
 for(const [mime,extension] of [['image/webp','webp'],['image/jpeg','jpeg']]){
  await format.selectOption(mime);
  expect((await sharp(await output()).metadata()).format).toBe(extension);
 }
 await area.getByRole('button',{name:'20KB',exact:true}).click();
 const compact=await output();
 expect(compact.length).toBeLessThanOrEqual(20480);
 expect((await sharp(compact).metadata()).format).toBe('jpeg');
});
