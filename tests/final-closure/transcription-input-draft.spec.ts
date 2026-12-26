import {test,expect} from "./export-test";
import {readFile} from "node:fs/promises";
import {join} from "node:path";

/** Genuine 1-second, 16 kHz, mono PCM WAV test fixture. */
function wavFixture(){
 const samples=16000,byteLength=44+samples*2;
 const b=Buffer.alloc(byteLength);
 b.write("RIFF",0);b.writeUInt32LE(byteLength-8,4);b.write("WAVE",8);
 b.write("fmt ",12);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);
 b.writeUInt16LE(1,22);b.writeUInt32LE(16000,24);b.writeUInt32LE(32000,28);
 b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);
 b.write("data",36);b.writeUInt32LE(samples*2,40);
 return b;
}

for(const slug of ["audio-transcription","video-transcription"] as const){
 test(slug + ": recognizes real speech, edits it, and saves synchronized text and subtitles",async({page})=>{
  const directory=process.env.LINGXIFIELD_SPEECH_FIXTURES;
  test.skip(!directory,"Set LINGXIFIELD_SPEECH_FIXTURES to the local synthetic speech fixture directory");
  test.setTimeout(180000);
  const name=slug==="video-transcription"?"speech-transcription-qa.webm":"speech-transcription-qa.wav";
  await page.goto("/tools/"+slug+"?lang=en",{waitUntil:"domcontentloaded"});
  const workbench=page.locator("[data-tool-workbench]");
  const upload=workbench.locator('input[type="file"]').first();
  await expect(upload).toBeEnabled({timeout:40000});
  await upload.setInputFiles(join(directory!,name));
  await workbench.getByRole("combobox",{name:"Original language",exact:true}).selectOption("en");
  await workbench.getByRole("button",{name:"Transcribe",exact:true}).click();
  const lines=workbench.getByRole("textbox",{name:/^Subtitle \d+$/});
  const alert=workbench.getByRole("alert");
  await expect(lines.first().or(alert).first()).toBeVisible({timeout:135000});
  await expect(alert).toHaveCount(0);
  const recognized=await lines.evaluateAll(fields=>fields.map(field=>(field as HTMLTextAreaElement).value));
  expect(recognized.join(" ")).toMatch(/apple.{0,25}table/i);
  expect(recognized.join(" ")).toMatch(/close.{0,12}door/i);
  await lines.first().fill("Verified wording for the test.");
  const save=workbench.getByRole("button",{name:"Save file",exact:true});
  await expect(save).toHaveCount(3);
  const exported=new Map<string,string>();
  for(let index=0;index<3;index++){
   const waiting=page.waitForEvent("download");
   await save.nth(index).click();
   const download=await waiting;
   const text=await readFile((await download.path())!,"utf8");
   exported.set(download.suggestedFilename().split(".").at(-1)!,text);
   expect(text).toContain("Verified wording for the test.");
  }
  expect(exported.get("vtt")).toMatch(/^WEBVTT[\s\S]*--> /);
  expect(exported.get("srt")).toMatch(/\d{2}:\d{2}:\d{2},\d{3} --> /);
  expect(exported.get("txt")).toBeTruthy();
  await workbench.getByRole("button",{name:"Restore recognized text",exact:true}).click();
  await expect(lines.first()).toHaveValue(recognized[0]);
 });
 test(slug + ": real WAV upload, duration meter and restorable draft without payment",async({page})=>{
  test.setTimeout(60000);
  const response=await page.goto("/tools/"+slug+"?lang=en",{waitUntil:"domcontentloaded"});
  expect(response?.status()).toBe(200);
  const upload=page.locator('input[type="file"]').first();
  await expect(upload).toBeEnabled({timeout:15000});
  await upload.setInputFiles({name:"spoken-sample.wav",mimeType:"audio/wav",buffer:wavFixture()});
  await expect(page.getByText("spoken-sample.wav").first()).toBeVisible();
  await expect(page.locator('[data-testid="draft-saved"]')).toBeVisible({timeout:25000});
  // No paid action issued; this is not a claim of paid model inference.
  await expect(page.getByRole("textbox",{name:"Result"})).toHaveCount(0);
 });

 test(slug + ": a silent file does not produce an invented transcript",async({page})=>{
  test.setTimeout(90_000);
  const modelRequests:string[]=[];
  page.on("request",request=>{
   if(/whisper-tiny/i.test(request.url()))modelRequests.push(request.url());
  });
  await page.goto("/tools/"+slug+"?lang=en",{waitUntil:"domcontentloaded"});
  const input=page.locator('[data-tool-workbench] input[type="file"]').first();
  await expect(input).toBeEnabled({timeout:30_000});
  await input.setInputFiles({name:"silence.wav",mimeType:"audio/wav",buffer:wavFixture()});
  const start=page.getByRole("button",{name:"Transcribe",exact:true});
  await expect(page.getByTestId("draft-saved")).toBeVisible({timeout:30_000});
  test.skip(!(await start.count()),"The browser transcription button requires tool-pass mode");
  await start.click();
  await expect(page.locator("[data-tool-workbench]").getByRole("alert")).toContainText("No speech was recognized");
  await expect(page.getByRole("textbox",{name:/Subtitle \d+/})).toHaveCount(0);
  expect(modelRequests).toEqual([]);
 });
}

test("audio transcription rejects a non-media input before metering",async({page})=>{
 await page.goto("/tools/audio-transcription?lang=en",{waitUntil:"domcontentloaded"});
 const upload=page.locator('input[type="file"]').first();
 await expect(upload).toBeEnabled({timeout:15000});
 await upload.setInputFiles({name:"not-audio.txt",mimeType:"text/plain",buffer:Buffer.from("Not media")});
 await expect(page.locator('p[role="alert"]').filter({hasText:"Unsupported file type"})).toBeVisible();
 await expect(page.locator('[data-testid="draft-saved"]')).toHaveCount(0);
});
