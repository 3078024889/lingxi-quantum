import fs from 'node:fs/promises';
import {expect,test,type Page} from './export-test';

async function readOutput(page:Page,bytes:Buffer){
 return page.evaluate(async encoded=>{
  const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(encoded),char=>char.charCodeAt(0))],{type:'video/mp4'}));
  const video=document.createElement('video');
  const wait=(name:string)=>new Promise<void>((resolve,reject)=>{
   video.addEventListener(name,()=>resolve(),{once:true});
   video.addEventListener('error',()=>reject(new Error('Exported video could not be decoded')),{once:true});
  });
  try{
   const loaded=wait('loadeddata');video.src=url;await loaded;
   const canvas=document.createElement('canvas');canvas.width=1;canvas.height=1;
   const ctx=canvas.getContext('2d')!;
   const pixel=async(time:number)=>{const seeking=wait('seeked');video.currentTime=time;await seeking;ctx.drawImage(video,0,0,1,1);return Array.from(ctx.getImageData(0,0,1,1).data);};
   return {width:video.videoWidth,height:video.videoHeight,duration:video.duration,first:await pixel(video.duration*.14),last:await pixel(video.duration*.84)};
  }finally{URL.revokeObjectURL(url);}
 },bytes.toString('base64'));
}

for(const slug of ['reverse-video','loop-video','stop-motion-video'])test(`${slug} exports the selected effect as playable frames`,async({page})=>{
 test.setTimeout(210000);
 await page.goto(`/tools/${slug}?lang=en`,{waitUntil:'domcontentloaded'});
 const area=page.locator('[data-tool-workbench]');
 const picker=area.locator('input[type=file]').first();
 const bytes=await fs.readFile('tests/fixtures/media/red-blue-vp8.webm');
 await expect(picker).toBeEnabled({timeout:60000});
 await picker.setInputFiles({name:'red-blue.webm',mimeType:'video/webm',buffer:bytes});
 const options=area.locator('select');
 if(slug==='reverse-video'){
  await area.getByRole('slider').fill('2');
  await area.getByRole('checkbox',{name:'Mute output'}).check();
 }else if(slug==='loop-video'){
  await area.getByRole('spinbutton',{name:'Loop count'}).fill('3');
 }else{
  await options.nth(0).selectOption('0.2');
  await options.nth(1).selectOption('10');
 }
 const start=area.getByRole('button',{name:'Start',exact:true});
 const save=area.getByRole('button',{name:'Save file',exact:true});
 async function run(){
  await start.click();
  await expect(save.or(area.getByRole('alert')).first()).toBeVisible({timeout:95000});
  await expect(area.getByRole('alert')).toHaveCount(0);
  const waiting=page.waitForEvent('download');
  await save.click();
  const output=await waiting;
  expect(output.suggestedFilename()).toMatch(/\.mp4$/);
  const result=await readOutput(page,await fs.readFile((await output.path())!));
  expect([result.width,result.height]).toEqual([160,120]);
  return result;
 }
 const result=await run();
 if(slug==='reverse-video'){
  expect(result.first[2]).toBeGreaterThan(result.first[0]+50);
  expect(result.last[0]).toBeGreaterThan(result.last[2]+50);
  expect(result.duration).toBeGreaterThan(.85);
  expect(result.duration).toBeLessThan(1.25);
  await area.getByRole('slider').fill('1');
 }else if(slug==='loop-video'){
  expect(result.duration).toBeGreaterThan(5);
  expect(result.duration).toBeLessThan(7.5);
  await area.getByRole('spinbutton',{name:'Loop count'}).fill('4');
 }else{
  expect(result.first[0]).toBeGreaterThan(result.first[2]+50);
  expect(result.last[2]).toBeGreaterThan(result.last[0]+50);
  const back=area.getByRole('checkbox',{name:/Add a reverse pass/});
  await back.check();
  await expect(save).toHaveCount(0);
  const boomerang=await run();
  expect(boomerang.duration).toBeGreaterThan(result.duration*1.5);
  expect(boomerang.last[0]).toBeGreaterThan(boomerang.last[2]+50);
  await back.uncheck();
 }
 await expect(save).toHaveCount(0);
});
