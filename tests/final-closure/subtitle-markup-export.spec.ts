import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {expect, test} from "./export-test";

test("locally translates and downloads real SRT and WebVTT with the original timing",async({page})=>{
  const modelDirectory=process.env.LINGXIFIELD_TRANSLATION_MODEL_DIRECTORY;
  test.skip(!modelDirectory,"Set the local translation model directory");
  test.setTimeout(180000);
  await page.addInitScript(()=>Object.defineProperty(globalThis,"Translator",{value:undefined,configurable:true}));
  await page.route(/\/models\/Xenova\/opus-mt-en-zh\/(?:config\.json|generation_config\.json|tokenizer(?:_config)?\.json|onnx\/(?:encoder_model_quantized|decoder_model_merged_quantized)\.onnx)$/,async route=>{
    const relative=new URL(route.request().url()).pathname.split("/opus-mt-en-zh/")[1];
    await route.fulfill({path:join(modelDirectory!,relative),contentType:relative.endsWith(".json")?"application/json":"application/octet-stream"});
  });
  await page.goto("/tools/subtitle-translate?lang=en",{waitUntil:"domcontentloaded"});
  const area=page.locator("[data-tool-workbench]");
  const picker=area.locator('input[type="file"]');
  await expect(picker).toBeEnabled({timeout:30000});
  for(const extension of ["srt","vtt"] as const){
    const separator=extension==="vtt"?".":",";
    const time=`00:00:01${separator}000 --> 00:00:03${separator}000`;
    const header=extension==="vtt"?"WEBVTT\n\nNOTE keep this note\n\n":"1\n";
    const before=`${header}${time}\n<b>The red apple is on the table.</b>\n`;
    await picker.setInputFiles({name:`sample.${extension}`,mimeType:extension==="vtt"?"text/vtt":"application/x-subrip",buffer:Buffer.from(before)});
    await area.locator("select").first().selectOption("en");
    await area.locator("select").nth(1).selectOption("zh");
    await area.getByRole("button",{name:"Start translation",exact:true}).click();
    const save=area.getByRole("button",{name:"Download translated subtitles",exact:true});
    const alert=area.getByRole("alert");
    await expect(save.or(alert).first()).toBeVisible({timeout:95000});
    await expect(alert).toHaveCount(0);
    const pending=page.waitForEvent("download");
    await save.click();
    const downloaded=await pending;
    expect(downloaded.suggestedFilename()).toBe(`translated-sample.${extension}`);
    const text=await readFile((await downloaded.path())!,"utf8");
    expect(text).toBe(await area.locator("textarea[readonly]").inputValue());
    expect(text.startsWith(header+time+"\n")).toBe(true);
    expect(text).toMatch(/<b>[^<]*苹果[^<]*<\/b>/);
  }
});

test("translates WebVTT cues and keeps timing, formatting and notes in the downloaded file", async ({page}) => {
  test.setTimeout(90000);
  await page.addInitScript(() => {
    Object.defineProperty(globalThis, "Translator", {
      configurable: true,
      value: {
        availability: async () => 'available',
        create: async () => ({
          translate: async (text: string) => {
            if (/[<>{}&]/.test(text)) throw Error("Unexpected subtitle markup sent to model");
            return text.replace("Please close the door.", "请关上门。").replace("Thank you.", "谢谢。");
          },
          destroy() {},
        }),
      },
    });
  });
  const source = "WEBVTT\n\nNOTE do not translate\n\nintro\n00:00:01.000 --> 00:00:02.000 align:start\n<b>Please close the door.</b>\n\n00:00:03.000 --> 00:00:04.000\nThank you. &amp; <00:00:03.500>\n";
  await page.goto("/tools/subtitle-translate?lang=en", {waitUntil:"domcontentloaded"});
  const workbench = page.locator("[data-tool-workbench]");
  const picker = workbench.locator('input[type="file"]');
  await expect(picker).toBeEnabled({timeout:30000});
  await picker.setInputFiles({name: "office.vtt", mimeType: "text/vtt", buffer: Buffer.from(source)});
  await workbench.locator("select").first().selectOption("en");
  await workbench.locator("select").nth(1).selectOption("zh");
  await workbench.getByRole("button", {name: "Start translation", exact: true}).click();
  const expected = source.replace("Please close the door.", "请关上门。").replace("Thank you.", "谢谢。");
  await expect(workbench.locator("textarea[readonly]")).toHaveValue(expected);
  const save = workbench.getByRole("button", {name: "Download translated subtitles", exact: true});
  test.skip(!(await save.count()), "Direct export is active in the unified tool-pass build");
  const pending = page.waitForEvent("download");
  await save.click();
  const result = await pending;
  expect(result.suggestedFilename()).toBe("translated-office.vtt");
  expect(await readFile((await result.path())!, "utf8")).toBe(expected);
});
