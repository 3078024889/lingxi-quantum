import {test,expect} from "./export-test";
import fs from "node:fs/promises";
import {join} from "node:path";
import sharp from "sharp";
import {createWorker} from "tesseract.js";

async function textImage(page:any){
 const base64=await page.evaluate(()=>{
  const canvas=document.createElement("canvas");canvas.width=1000;canvas.height=220;
  const ctx=canvas.getContext("2d")!;ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle="#111";ctx.font="bold 64px Arial";ctx.fillText("HELLO WORLD 12345",30,130);
  return canvas.toDataURL("image/png").split(",")[1];
 });
 return Buffer.from(base64,"base64");
}

test("image translation runs OCR and translation on device and downloads a PNG",async({page})=>{
 test.setTimeout(300000);
 const modelDirectory=process.env.LINGXIFIELD_TRANSLATION_MODEL_DIRECTORY;
 if(modelDirectory){
  await page.addInitScript(()=>Object.defineProperty(globalThis,"Translator",{value:undefined,configurable:true}));
  await page.route(/\/models\/Xenova\/opus-mt-en-zh\/(?:config\.json|generation_config\.json|tokenizer(?:_config)?\.json|onnx\/(?:encoder_model_quantized|decoder_model_merged_quantized)\.onnx)$/,route=>{
   const relative=new URL(route.request().url()).pathname.split("/opus-mt-en-zh/")[1];
   return route.fulfill({path:join(modelDirectory,relative),contentType:relative.endsWith(".json")?"application/json":"application/octet-stream"});
  });
 }
 const remoteWork:string[]=[];
 const external:string[]=[];
 await page.route(/https:\/\/(cdn\.jsdelivr\.net|unpkg\.com)\//,route=>{external.push(route.request().url());return route.abort()});
 await page.route(/\/api\/tools\/(?:media\/translate|quote|pay\/create)(?:\?|$)/,route=>{
  remoteWork.push(route.request().url());
  return route.abort();
 });
 await page.goto("/tools/image-translator?lang=en");
 const input=page.locator('[data-tool-workbench] input[type="file"]').first();
 await expect(input).toBeEnabled({timeout:15000});
 const source=await textImage(page);
 await input.setInputFiles({name:"sample.png",mimeType:"image/png",buffer:source});
 await page.locator('[data-tool-workbench] select').nth(0).selectOption("en");
 await page.locator('[data-tool-workbench] select').nth(1).selectOption("zh");
 const translate=page.getByRole("button",{name:"Translate image",exact:true});
 await expect(translate).toBeEnabled({timeout:15000});await translate.click();
 const error=page.locator('[data-tool-workbench]').getByRole('alert');
 const result=page.getByTestId("result-file-actions");
 await expect(result.or(error).first()).toBeVisible({timeout:250000});
 await expect(error).toHaveCount(0);
 const waiting=page.waitForEvent("download");
 await page.getByTestId("result-file-actions").getByRole("button",{name:"Save file",exact:true}).click();
 const download=await waiting,bytes=await fs.readFile((await download.path())!);
 expect(download.suggestedFilename()).toBe("sample-zh.png");
 const metadata=await sharp(bytes).metadata();expect([metadata.format,metadata.width,metadata.height]).toEqual(["png",1000,220]);
 const [before,after]=await Promise.all([sharp(source).removeAlpha().raw().toBuffer(),sharp(bytes).removeAlpha().raw().toBuffer()]);
 let changed=0;for(let i=0;i<Math.min(before.length,after.length);i++)if(before[i]!==after[i])changed++;
 expect(changed).toBeGreaterThan(100);
 const ocr=await createWorker("chi_sim",1,{langPath:join(process.cwd(),"public/media/ocr-7.0.0-v1/lang"),cacheMethod:"none"});
 try{
  const {data}=await ocr.recognize(bytes);
  const actual=data.text.replace(/\s/g,"");
  expect(actual).toMatch(/世界/);
  expect(actual).toContain("12345");
 }finally{await ocr.terminate();}
 expect(remoteWork).toEqual([]);expect(external).toEqual([]);
});

test("image translation prevents a same-language no-op from creating a charge",async({page})=>{
 let quotes=0;await page.route("**/api/tools/quote",route=>{quotes++;return route.abort()});
 await page.goto("/tools/image-translator?lang=en");
 const input=page.locator('[data-tool-workbench] input[type="file"]').first();await expect(input).toBeEnabled();
 await input.setInputFiles({name:"same-language.png",mimeType:"image/png",buffer:await sharp({create:{width:20,height:20,channels:3,background:"#fff"}}).png().toBuffer()});
 await page.locator('[data-tool-workbench] select').nth(0).selectOption("en");
 await page.locator('[data-tool-workbench] select').nth(1).selectOption("en");
 await expect(page.getByRole("status")).toContainText("source and target languages are the same");
 await expect(page.getByRole("button",{name:/translation price/i})).toHaveCount(0);
 expect(quotes).toBe(0);
});

test("image translation can cancel during OCR setup and retry with the original file",async({page})=>{
 test.setTimeout(100000);
 let intercept=true;
 let release:()=>void=()=>{};
 const hold=new Promise<void>(resolve=>{release=resolve});
 await page.route("**/media/ocr-7.0.0-v1/lang/eng.traineddata.gz",async route=>{
  if(intercept)await hold;
  await route.continue().catch(()=>{});
 });
 await page.goto("/tools/image-translator?lang=en");
 const workspace=page.locator("[data-tool-workbench]");
 const input=workspace.locator('input[type="file"]').first();
 await expect(input).toBeEnabled({timeout:30000});
 const blank=await sharp({create:{width:600,height:200,channels:3,background:"#fff"}}).png().toBuffer();
 await input.setInputFiles({name:"blank.png",mimeType:"image/png",buffer:blank});
 await workspace.getByLabel("Text in image").selectOption("en");
 await workspace.getByLabel("Translate to").selectOption("zh");
 const translate=workspace.getByRole("button",{name:"Translate image",exact:true});
 await translate.click();
 await workspace.getByRole("button",{name:"Cancel",exact:true}).click();
 await expect(translate).toBeEnabled();
 await expect(workspace.getByText("blank.png",{exact:true}).first()).toBeVisible();
 await expect(workspace.getByRole("alert")).toHaveCount(0);
 intercept=false;
 release();
 await translate.click();
 await expect(workspace.getByRole("alert")).toContainText("No readable text was found in “blank.png”",{timeout:60000});
 await expect(translate).toBeEnabled();
});

test("temporary mailbox creates an inbox, retrieves and copies a code, then destroys it without payment",async({page})=>{
 let destroyed=0,quotes=0,inboxReads=0;
 const expiresAt=new Date(Date.now()+10*60_000).toISOString();
 await page.addInitScript(()=>Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async(value:string)=>{(window as any).__copiedText=value}}}));
 await page.route("**/api/tools/temp-mail/recover",route=>route.fulfill({json:{box:null}}));
 await page.route("**/api/tools/temp-mail/mine",route=>route.fulfill({json:{mailboxes:[]}}));
 await page.route("**/api/tools/temp-mail/create",route=>route.fulfill({json:{id:"mailbox-test-01",address:"demo@inbox.test",expiresAt,freeRemaining:4}}));
 await page.route("**/api/tools/temp-mail/inbox?id=mailbox-test-01",async route=>{inboxReads++;if(inboxReads>=3)await new Promise(resolve=>setTimeout(resolve,1200));return route.fulfill({json:{expiresAt,messages:[{id:"message-01",sender:"noreply@example.test",subject:"Your sign-in code",text_body:"Use 654321 to finish signing in.",received_at:new Date().toISOString(),size_bytes:120}]}})});
 await page.route("**/api/tools/temp-mail/destroy",route=>{destroyed++;return route.fulfill({json:{ok:true}})});
 await page.route("**/api/tools/quote",route=>{quotes++;return route.abort()});
 await page.goto("/tools/temp-mail?lang=en");
 await page.getByRole("button",{name:"Create temporary email",exact:true}).click();
 await expect(page.getByText("demo@inbox.test",{exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Refresh",exact:true}).click();
 await expect(page.getByText("Your sign-in code",{exact:true})).toBeVisible();
 await page.getByText("Your sign-in code",{exact:true}).click();
 await expect(page.getByText("654321",{exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Copy code",exact:true}).click();
 await expect(page.getByRole("button",{name:"Copied",exact:true})).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>(window as any).__copiedText)).toBe("654321");
 // Wait until a delayed auto-refresh is in flight, then destroy during that request.
 await expect.poll(()=>inboxReads,{timeout:7000}).toBeGreaterThan(2);
 await page.getByRole("button",{name:"Destroy",exact:true}).click();
 const createButton=page.getByRole("button",{name:"Create temporary email",exact:true});
 await expect(createButton).toBeVisible();
 // Let the stale poll response arrive; it must not restore the destroyed inbox.
 await page.waitForTimeout(1500);
 await expect(createButton).toBeVisible();
 expect(inboxReads).toBeGreaterThan(2);expect(destroyed).toBe(1);expect(quotes).toBe(0);
});

async function syntheticWatermarkVideo(_page:any){
 // Deterministic, independently decodable 2-second VP8 fixture.
 // Synthetic canvas MediaRecorder frames were occasionally black in headless desktop Chromium.
 // This fixture is generated by FFmpeg from color + drawbox and checked by independent decoding.
 return fs.readFile("tests/fixtures/media/fixed-watermark-vp8.webm");
}

async function sampleVideoPixel(page:any,bytes:Buffer,mime:string,x:number,y:number){
 return page.evaluate(async({base64,type,x,y}:{base64:string;type:string;x:number;y:number})=>{
  const raw=Uint8Array.from(atob(base64),ch=>ch.charCodeAt(0)),url=URL.createObjectURL(new Blob([raw],{type}));
  const video=document.createElement("video");
  video.preload="auto";video.muted=true;video.playsInline=true;video.src=url;
  const readPixel=()=>{
   const canvas=document.createElement("canvas");canvas.width=video.videoWidth;canvas.height=video.videoHeight;
   const ctx=canvas.getContext("2d");
   if(!ctx||canvas.width<=x||canvas.height<=y)throw Error("VIDEO_FRAME_INVALID_DIMENSIONS");
   ctx.drawImage(video,0,0);
   return Array.from(ctx.getImageData(x,y,1,1).data).slice(0,3);
  };
  try{
   await new Promise<void>((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error("VIDEO_META_TIMEOUT")),15000);
    video.addEventListener("loadedmetadata",()=>{clearTimeout(timer);resolve()},{once:true});
    video.addEventListener("error",()=>{clearTimeout(timer);reject(Error("VIDEO_UNPLAYABLE"))},{once:true});
   });
   const wanted=Math.min(.6,video.duration/2);
   // Seeking alone does not guarantee the decoded frame reached Chromium's
   // compositor. Canvas drawImage may return black before the first presentation.
   // Wait for actual video frames, never weaken the pixel-change assertions.
   const sampled=await new Promise<number[]>((resolve,reject)=>{
    let finished=false;
    const timer=setTimeout(()=>finish(Error("VIDEO_PRESENTED_FRAME_TIMEOUT")),15000);
    const finish=(error:Error|null,pixel?:number[])=>{
     if(finished)return;finished=true;clearTimeout(timer);video.pause();
     if(error)reject(error);else resolve(pixel!);
    };
    if(typeof video.requestVideoFrameCallback==="function"){
     let frames=0;
     const sample=()=>{
      video.requestVideoFrameCallback((_now,meta)=>{
       if(finished)return;
       if(meta.mediaTime+0.04<wanted||++frames<2){sample();return;}
       try{finish(null,readPixel());}catch(e){finish(e instanceof Error?e:Error("VIDEO_PIXEL_READ_FAILED"));}
      });
     };
     sample();
    }else{
     video.addEventListener("timeupdate",()=>{
      if(finished||video.readyState<2||video.currentTime<wanted)return;
      try{finish(null,readPixel());}catch(e){finish(e instanceof Error?e:Error("VIDEO_PIXEL_READ_FAILED"));}
     });
    }
    video.currentTime=wanted;
    void video.play().catch(e=>finish(e instanceof Error?e:Error("VIDEO_PLAY_FAILED")));
   });
   return sampled;
  }finally{video.pause();video.removeAttribute("src");video.load();URL.revokeObjectURL(url);}
 },{base64:bytes.toString("base64"),type:mime,x,y}) as Promise<number[]>;
}

test("video watermark removal runs FFmpeg locally and exports a playable MP4 with the marked region changed",async({page})=>{
 test.setTimeout(180000);
 await page.addInitScript(()=>{window.open=()=>({} as Window)});
 let quote:any=null,quoteCalls=0,payCreateCalls=0;
 await page.route("**/api/tools/quote",route=>{
  quoteCalls++;const body=route.request().postDataJSON();expect(body.toolId).toBe("video-watermark-remover");expect(body.quantity).toBe(1);
  quote={id:"22222222-2222-4222-8222-222222222222",tool_id:body.toolId,quantity:body.quantity,unit_name:"minute",amount_rmb:1.2,amount_usd:1.2,currency:body.currency,display_currency:body.currency,display_amount:1.2,expires_at:new Date(Date.now()+3600000).toISOString(),metadata:body.metadata};
  return route.fulfill({json:quote});
 });
 await page.route("**/api/tools/pay/status**",route=>route.fulfill({json:{paid:true,quote}}));
 await page.route("**/api/tools/pay/create",route=>{payCreateCalls++;return route.fulfill({status:500,json:{error:"REAL_PAYMENT_FORBIDDEN"}})});
 await page.goto("/tools/video-watermark-remover?lang=en");
 const source=await syntheticWatermarkVideo(page);
 const input=page.locator('[data-tool-workbench] input[type="file"]').first();await expect(input).toBeEnabled();
 await input.setInputFiles({name:"fixed-watermark.webm",mimeType:"video/webm",buffer:source});
 const direct=page.getByRole("button",{name:"Clean selected area",exact:true});
 const legacy=page.getByRole("button",{name:"See watermark-removal price",exact:true});
 await expect(direct.or(legacy)).toBeEnabled({timeout:30000});
 const authorized=await direct.count()>0;
 await direct.or(legacy).click();
 if(!authorized)await page.getByRole("button",{name:"Confirm & pay",exact:true}).click();
 const actions=page.getByTestId("result-file-actions").last();await expect(actions).toBeVisible({timeout:150000});
 const pending=page.waitForEvent("download");await actions.getByRole("button",{name:"Download",exact:true}).click();
 const download=await pending,bytes=await fs.readFile((await download.path())!);
 expect(download.suggestedFilename()).toBe("clean-fixed-watermark.mp4");
 expect(bytes.includes(Buffer.from("ftyp"))).toBeTruthy();expect(bytes.byteLength).toBeGreaterThan(1000);
 const metadata=await page.evaluate(async base64=>{
  const raw=Uint8Array.from(atob(base64),ch=>ch.charCodeAt(0)),url=URL.createObjectURL(new Blob([raw],{type:"video/mp4"}));
  try{const video=document.createElement("video");video.preload="metadata";video.src=url;await new Promise<void>((resolve,reject)=>{video.onloadedmetadata=()=>resolve();video.onerror=()=>reject(Error("VIDEO_UNPLAYABLE"));setTimeout(()=>reject(Error("VIDEO_META_TIMEOUT")),15000)});return{width:video.videoWidth,height:video.videoHeight,duration:video.duration}}
  finally{URL.revokeObjectURL(url)}
 },bytes.toString("base64"));
 expect(metadata.width).toBe(160);expect(metadata.height).toBe(120);expect(metadata.duration).toBeGreaterThan(1);expect(metadata.duration).toBeLessThan(4);
 const originalPixel=await sampleVideoPixel(page,source,"video/webm",132,104);
 const cleanedPixel=await sampleVideoPixel(page,bytes,"video/mp4",132,104);
 expect(originalPixel[0]).toBeGreaterThan(originalPixel[2]+80);
 expect(cleanedPixel[0]).toBeLessThan(originalPixel[0]-35);
 expect(quoteCalls).toBe(authorized?0:1);expect(payCreateCalls).toBe(0);
});

test("video cleanup keeps every video loaded from a list of links",async({page})=>{
 test.setTimeout(110_000);
 const video=await fs.readFile("tests/fixtures/media/fixed-watermark-vp8.webm");
 const claims:number[]=[];
 await page.route("**/api/tools/access",route=>{
  if(route.request().method()!=="POST")return route.continue();
  const {units,requestId,toolSlug}=route.request().postDataJSON();
  expect(toolSlug).toBe("video-watermark-remover");
  claims.push(units);
  return route.fulfill({json:{ok:true,requestId,accessKind:"pass"}});
 });
 await page.route("**/api/tools/media-import",route=>{
  const name=new URL(route.request().postDataJSON().url).pathname.slice(1);
  return route.fulfill({contentType:"video/webm",headers:{"content-disposition":`attachment; filename="${name}"`},body:video});
 });
 await page.goto("/tools/video-watermark-remover?lang=en",{waitUntil:"domcontentloaded"});
 const workbench=page.locator("[data-tool-workbench]");
 await workbench.locator("textarea").fill("https://example.test/first.webm\nhttps://example.test/second.webm");
 await workbench.getByRole("button",{name:"Load links 2",exact:true}).click();
 await expect(workbench.getByText("Loaded")).toHaveCount(2,{timeout:30_000});
 const clean=workbench.getByRole("button",{name:"Clean selected area",exact:true});
 test.skip(!claims.length&&!(await clean.count()),"Browser-local operation requires the active tools pass or acceptance mode");
 await clean.click();
 await expect(workbench.getByTestId("result-file-actions")).toHaveCount(2,{timeout:75_000});
 if(claims.length)expect(claims).toEqual([1,1]);
});
