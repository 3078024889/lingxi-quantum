import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {expect,test} from "./export-test";

test("video dubbing synthesizes speech and exports a playable MP4 and subtitle",async ({page})=>{
 const fixture=process.env.LINGXIFIELD_SPEECH_FIXTURES;
 test.skip(!fixture,"Set the local synthetic speech fixture directory");
 test.setTimeout(420000);
 const models=process.env.LINGXIFIELD_SPEECH_MODEL_ORIGIN;
 if(models){
  await page.route(/\/models\/Xenova\/speecht5_(?:tts|hifigan)\//,async route=>{
   const relative=new URL(route.request().url()).pathname.split("/Xenova/")[1];
   await route.fulfill({status:307,headers:{location:new URL(relative,models).href}});
  });
 }

 await page.goto("/tools/video-dubbing?lang=en",{waitUntil:"domcontentloaded"});
 const area=page.locator("[data-tool-workbench]");
 const source=area.locator("select").first();
 await expect(async()=>{
  await source.selectOption("en");
  await expect(source).toHaveValue("en",{timeout:1000});
  const upload=area.locator('input[type="file"]');
  await upload.setInputFiles({name:"speech-transcription-qa.webm",mimeType:"video/webm",buffer:await readFile(join(fixture!,"speech-transcription-qa.webm"))});
  await expect(area.getByRole("button",{name:"Start processing",exact:true})).toBeVisible({timeout:2000});
 }).toPass({timeout:45000});
 await area.locator("summary").filter({hasText:"Use a reviewed source transcript"}).click({timeout:12000});
 await area.getByRole("textbox",{name:/Use a reviewed source transcript/}).fill("1\n00:00:00,500 --> 00:00:03,500\nThe red apple is on the table.");
 await area.getByRole("button",{name:"Start processing",exact:true}).click({timeout:12000});
 const buttons=area.getByRole("button",{name:"Save file",exact:true});
 await expect(buttons.first().or(area.getByRole("alert").first()).first()).toBeVisible({timeout:365000});
 await expect(area.getByRole("alert")).toHaveCount(0);
 await expect(buttons).toHaveCount(2);
 const outputs=new Map<string,Buffer>();
 for(let i=0;i<2;i++){
  const pending=page.waitForEvent("download");
  await buttons.nth(i).click();
  const result=await pending;
  outputs.set(result.suggestedFilename().split(".").pop()!,await readFile((await result.path())!));
 }
 const transcript=outputs.get("srt")?.toString("utf8");
 expect(transcript).toContain("00:00:00,500 --> 00:00:03,500");
 expect(transcript).toContain("The red apple is on the table.");
 expect(outputs.get("mp4")?.includes(Buffer.from("mp4a"))).toBe(true);
 const duration=await page.evaluate(async data=>{
  const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(data),char=>char.charCodeAt(0))],{type:"video/mp4"}));
  try {
   const video=document.createElement("video");
   await new Promise<void>((resolve,reject)=>{video.onloadeddata=()=>resolve();video.onerror=()=>reject(Error("Downloaded video could not play"));video.src=url;});
   return video.duration;
  } finally {URL.revokeObjectURL(url);}
 },outputs.get("mp4")!.toString("base64"));
 expect(duration).toBeGreaterThan(4);
});
