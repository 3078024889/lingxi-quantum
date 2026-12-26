import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {expect,test} from "./export-test";

test("media analysis runs real audio and frame inference on a video and speech file",async ({page})=>{
 const fixture=process.env.LINGXIFIELD_SPEECH_FIXTURES;
 const modelOrigin=process.env.LINGXIFIELD_INDICATOR_MODEL_ORIGIN;
 test.skip(!fixture||!modelOrigin,"Set the speech fixtures and on-device indicator model origin");
 test.setTimeout(210000);
 await page.route(/\/models\/(?:onnx-community\/ai-image-detection-ONNX|ai8shiro\/deepfake-audio-wav2vec2-ONNX)\//,route=>{
  const relative=new URL(route.request().url()).pathname.replace(/^\/models\//,"");
  return route.fulfill({status:307,headers:{location:new URL(relative,modelOrigin).href}});
 });
 await page.goto("/tools/ai-video-audio-check?lang=en",{waitUntil:"domcontentloaded"});
 const area=page.locator("[data-tool-workbench]");
 const picker=area.locator('input[type="file"]');
 await expect(picker).toBeEnabled({timeout:60000});
 await picker.setInputFiles(await Promise.all([["speech-transcription-qa.webm","video/webm"],["speech-transcription-qa.wav","audio/wav"]].map(async ([name,mimeType])=>({
  name,mimeType,buffer:await readFile(join(fixture!,name))
 }))));
 await area.getByRole("button",{name:"Start checking",exact:true}).click();
 const video=area.getByRole("button",{name:"Analyze video images",exact:true});
 const voice=area.getByRole("button",{name:"Analyze speech",exact:true});
 await expect(video).toBeVisible();
 await expect(voice).toBeVisible();
 await video.click();
 await expect(area.locator('[data-ai-indicator-band="video"]')).toHaveCount(3,{timeout:80000});
 const frames=await area.locator('[data-ai-indicator-band="video"]').allTextContents();
 expect(new Set(frames.map(frame=>frame.split("s —")[0])).size).toBe(3);
 for(const frame of frames)expect(frame).toMatch(/\d+%/);
 await voice.click();
 await expect(area.getByText(/Possible signs of synthesized speech|Inconclusive: this sample/)).toBeVisible({timeout:80000});
 await expect(area.getByRole("alert")).toHaveCount(0);
});
