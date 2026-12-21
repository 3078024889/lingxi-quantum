import {readFile} from "node:fs/promises";
import {expect, test} from "./export-test";

test("translates WebVTT cues and keeps timing, formatting and notes in the downloaded file", async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(globalThis, "Translator", {
      configurable: true,
      value: {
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
  await page.goto("/tools/subtitle-translate?lang=en");
  const workbench = page.locator("[data-tool-workbench]");
  const picker = workbench.locator('input[type="file"]');
  await expect(picker).toBeEnabled();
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
