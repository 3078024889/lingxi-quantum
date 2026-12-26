import {test,expect,type Page} from "./export-test";
import fs from "node:fs/promises";

async function readVideo(page:Page,bytes:Buffer,mime:string){
 return page.evaluate(async ({data,mime})=>{
  const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(data),char=>char.charCodeAt(0))],{type:mime}));
  try{
   const video=document.createElement("video");
   await new Promise<void>((resolve,reject)=>{
    video.onloadeddata=()=>resolve();
    video.onerror=()=>reject(new Error("Cannot decode the downloaded video"));
    video.src=url;
   });
   return {width:video.videoWidth,height:video.videoHeight,duration:video.duration};
  }finally{URL.revokeObjectURL(url);}
 },{data:bytes.toString("base64"),mime});
}

test("browser compression never delivers a larger unrequested output",async({page})=>{
 test.setTimeout(150000);
 await page.route("**/api/tools/free-export",route=>route.fulfill({status:200,json:{id:route.request().postDataJSON().id,allowed:true,paidUnits:0,loginRequired:false}}));
 await page.goto("/tools/video-toolkit?lang=en&mini=1");
 const source=await fs.readFile('tests/fixtures/media/red-blue-vp8.webm');
 const area=page.locator("[data-tool-workbench]");
 await expect(area.locator('input[type="file"]').first()).toBeEnabled({timeout:45000});
 await area.locator('input[type="file"]').first().setInputFiles({name:"tiny-compression.webm",mimeType:"video/webm",buffer:source});
 await area.getByRole("button",{name:"Start processing"}).click();
 const actions=page.getByTestId("result-file-actions");
 const error=area.getByRole('alert');
 await expect(actions.or(error).first()).toBeVisible({timeout:120000});
 await expect(error).toHaveCount(0);
 await expect(actions).toBeVisible({timeout:120000});
 // Desktop Chromium may not offer the Web Share API. Compression and download
 // must work without pretending native sharing is supported.
 const download=page.waitForEvent("download");
 await actions.getByRole("button",{name:"Save file",exact:true}).click();
 const result=await download,bytes=await fs.readFile((await result.path())!);
 expect(bytes.byteLength).toBeGreaterThan(0);
 expect(bytes.byteLength).toBeLessThanOrEqual(source.byteLength);
 if(result.suggestedFilename()==="tiny-compression.webm"){
  expect(bytes).toEqual(source);
  await expect(area).toContainText("original file is provided instead");
 }else{
  expect(result.suggestedFilename()).toBe("tiny-compression-compressed.mp4");
  expect(bytes.byteLength).toBeLessThan(source.byteLength);
 }
 const mime=result.suggestedFilename().endsWith(".webm")?"video/webm":"video/mp4";
 const original=await readVideo(page,bytes,mime);
 expect([original.width,original.height]).toEqual([160,120]);
 expect(original.duration).toBeCloseTo(2,0);

 await area.getByLabel("Output resolution").selectOption("480");
 await area.getByLabel("Frame rate").selectOption("24");
 await expect(actions).toHaveCount(0);
 await area.getByRole("button",{name:"Start processing"}).click();
 await expect(actions.or(error).first()).toBeVisible({timeout:120000});
 await expect(error).toHaveCount(0);
 const requested=page.waitForEvent("download");
 await actions.getByRole("button",{name:"Save file",exact:true}).click();
 const transformed=await requested;
 expect(transformed.suggestedFilename()).toBe("tiny-compression-compressed.mp4");
 const scaled=await readVideo(page,await fs.readFile((await transformed.path())!),"video/mp4");
 expect([scaled.width,scaled.height]).toEqual([640,480]);
 expect(scaled.duration).toBeCloseTo(2,0);
});

for(const mode of ["Trim","Extract MP3","Mute","Convert to MP4","Rotate","Speed"] as const){
 test(`video toolkit ${mode} downloads a usable file`,async({page})=>{
  test.setTimeout(120000);
  await page.goto("/tools/video-toolkit?lang=en&mini=1");
  const area=page.locator("[data-tool-workbench]");
  const input=area.locator('input[type="file"]').first();
  await expect(input).toBeEnabled({timeout:45000});
  const source=await fs.readFile("tests/fixtures/media/tone-video-vp8-opus.webm");
  await input.setInputFiles({name:"sample.webm",mimeType:"video/webm",buffer:source});
  const original=await readVideo(page,source,"video/webm");
  await area.getByRole("button",{name:mode,exact:true}).click({timeout:10000});
  if(mode==="Trim"){
   await area.getByText("Precise times (optional)",{exact:true}).click();
   await area.getByLabel("Start second").fill("0.1");
   await area.getByRole("spinbutton",{name:/^Duration/}).fill("0.5",{timeout:10000});
  }
  if(mode==="Rotate")await area.getByLabel("Rotation").selectOption("270");
  if(mode==="Speed")await area.getByRole("slider").fill("2");
  await area.getByRole("button",{name:"Start processing"}).click();
  const actions=page.getByTestId("result-file-actions");
  const alert=area.getByRole("alert");
  await expect(actions.or(alert).first()).toBeVisible({timeout:90000});
  await expect(alert).toHaveCount(0);
  const waiting=page.waitForEvent("download");
  await actions.getByRole("button",{name:"Save file",exact:true}).click();
  const output=await waiting;
  const bytes=await fs.readFile((await output.path())!);
  if(mode==="Extract MP3"){
   expect(output.suggestedFilename()).toBe("sample.mp3");
   const audio=await page.evaluate(async data=>{
    const context=new AudioContext();
    try{
     const decoded=await context.decodeAudioData(Uint8Array.from(atob(data),char=>char.charCodeAt(0)).buffer);
     return {duration:decoded.duration,audible:decoded.getChannelData(0).some(sample=>Math.abs(sample)>.01)};
    }finally{await context.close();}
   },bytes.toString("base64"));
   expect(audio.audible).toBe(true);
   expect(audio.duration).toBeCloseTo(original.duration,0);
   return;
  }
  expect(output.suggestedFilename()).toMatch(/\.mp4$/);
  const result=await readVideo(page,bytes,"video/mp4");
  expect([result.width,result.height]).toEqual(mode==="Rotate"?[original.height,original.width]:[original.width,original.height]);
  expect(bytes.includes(Buffer.from("mp4a"))).toBe(mode!=="Mute");
  const duration=mode==="Speed"?original.duration/2:mode==="Trim"?.5:original.duration;
  expect(Math.abs(result.duration-duration)).toBeLessThan(.2);
 });
}
