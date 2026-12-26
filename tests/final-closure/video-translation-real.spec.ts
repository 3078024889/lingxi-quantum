import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {expect,test} from "./export-test";

test("video translation generates playable MP4 and three readable timed subtitle formats",async ({page})=>{
 const fixture=process.env.LINGXIFIELD_SPEECH_FIXTURES;
 const model=process.env.LINGXIFIELD_TRANSLATION_MODEL_DIRECTORY;
 test.skip(!fixture||!model,"Set real speech and local translation model directories");
 test.setTimeout(230000);
 await page.addInitScript(()=>Object.defineProperty(globalThis,"Translator",{value:undefined,configurable:true}));
 await page.route(/\/models\/Xenova\/opus-mt-en-zh\/(?:config\.json|generation_config\.json|tokenizer(?:_config)?\.json|onnx\/(?:encoder_model_quantized|decoder_model_merged_quantized)\.onnx)$/,async route=>{
  const relative=new URL(route.request().url()).pathname.split("/opus-mt-en-zh/")[1];
  await route.fulfill({path:join(model!,relative)});
 });
 await page.goto("/tools/video-translate?lang=en",{waitUntil:"domcontentloaded"});
 const area=page.locator("[data-tool-workbench]");
 const picker=area.locator('input[type="file"]');
 await expect(picker).toBeEnabled({timeout:45000});
 await picker.setInputFiles(join(fixture!,"speech-transcription-qa.webm"));
 const modes=area.locator("select");
 await modes.first().selectOption("en");
 const targets=area.getByRole("button",{pressed:true});
 await targets.filter({hasText:"English"}).click();
 await area.getByRole("button",{name:/^(Chinese|中文)$/}).click({timeout:10000});
 await area.getByRole("button",{name:"Start processing",exact:true}).click();
 const save=area.getByRole("button",{name:"Save file",exact:true});
 const alert=area.getByRole("alert").first();
 await expect(save.first().or(alert).first()).toBeVisible({timeout:170000});
 await expect(area.getByRole("alert")).toHaveCount(0);
 await expect(save).toHaveCount(4);
 const outputs=new Map<string,Buffer>();
 for(let i=0;i<4;i++){
  const download=page.waitForEvent("download");
  await save.nth(i).click();
  const result=await download;
  outputs.set(result.suggestedFilename().split(".").pop()!,await readFile((await result.path())!));
 }
 for(const ext of ["srt","vtt","txt"]) expect(outputs.get(ext)?.toString("utf8")).toMatch(/苹果/);
 expect(outputs.get("srt")?.toString("utf8")).toMatch(/\d{2}:\d{2}:\d{2},\d{3} --> /);
 expect(outputs.get("vtt")?.toString("utf8")).toMatch(/^WEBVTT[\s\S]*--> /);
 const video=outputs.get("mp4");
 expect(video?.includes(Buffer.from("tx3g"))).toBe(true);
 expect(video?.includes(Buffer.from("mp4a"))).toBe(true);
 // The ISO 639-2 subtitle track language is packed into three 5-bit fields.
 const tag=(26<<10)|(8<<5)|15; // zho
 let languageFound=false;
 for(let offset=video!.indexOf("mdhd");offset>=0;offset=video!.indexOf("mdhd",offset+4)){
  const languageOffset=offset+(video![offset+4]===1?36:24);
  if(languageOffset+2<=video!.length&&video!.readUInt16BE(languageOffset)===tag)languageFound=true;
 }
 expect(languageFound).toBe(true);
 const size=await page.evaluate(async data=>{
  const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(data),char=>char.charCodeAt(0))],{type:"video/mp4"}));
  try {
   const video=document.createElement("video");
   await new Promise<void>((resolve,reject)=>{video.onloadeddata=()=>resolve();video.onerror=()=>reject(Error("Downloaded video could not play"));video.src=url;});
   return [video.videoWidth,video.videoHeight,video.duration];
  } finally {URL.revokeObjectURL(url);}
 },video!.toString("base64"));
 expect(size[0]).toBeGreaterThan(0);
 expect(size[1]).toBeGreaterThan(0);
 expect(size[2]).toBeGreaterThan(4);
});
