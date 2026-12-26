import {readFile} from "node:fs/promises";
import sharp from "sharp";
import {expect, test} from "./export-test";

for (const mode of ["brush", "box", "batch", "batch-custom"] as const) {
  test(`image watermark repair exports the selected area with ${mode}`, async ({page,isMobile}) => {
    test.setTimeout(120_000);
    const batch=mode==="batch"||mode==="batch-custom";
    await page.goto(`/tools/${batch ? "batch-" : ""}image-watermark-remover?lang=en`, {waitUntil: "domcontentloaded"});
    const picker = page.locator('[data-tool-workbench] input[type="file"]');
    await expect(picker).toBeEnabled({timeout: 30_000});
    const mark = await sharp({create: {width: 20, height: 8, channels: 3, background: "#ff2020"}}).png().toBuffer();
    const colors = batch ? ["#304060", "#205040"] : ["#304060"];
    const markLeft=mode==="batch-custom"?[70,22]:[70,70];
    const files = await Promise.all(colors.map(async (background, index) => ({
      name: `marked-${index}.png`, mimeType: "image/png",
      buffer: await sharp({create: {width: 160, height: 120, channels: 3, background}})
        .composite([{input: mark, left: markLeft[index], top: 56}]).png().toBuffer(),
    })));
    await picker.setInputFiles(files);
    if (mode === "box") await page.getByRole("button", {name: "Quick box", exact: true}).click();
    const surface = page.getByTestId(mode === "brush" ? "image-cleanup-brush" : "image-cleanup-box");
    await expect(surface.locator("img")).toBeVisible();
    if (mode === "brush") await page.getByRole("slider", {name: "Brush size"}).fill("60");
    async function select(left:number,right:number){
      await expect(surface.locator("img")).toBeVisible();
      await surface.scrollIntoViewIfNeeded();
      const rect=(await surface.boundingBox())!;
      const start={x:rect.x+rect.width*left,y:rect.y+rect.height*(mode==='brush'?.5:.41)};
      const end={x:rect.x+rect.width*right,y:rect.y+rect.height*(mode==='brush'?.5:.59)};
      if(isMobile){
        const client=await page.context().newCDPSession(page);
        await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
        for(let step=1;step<=8;step++){
          const point={x:start.x+(end.x-start.x)*step/8,y:start.y+(end.y-start.y)*step/8};
          await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point]});
        }
        await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await client.detach();
      }else{
        await page.mouse.move(start.x,start.y);
        await page.mouse.down();
        await page.mouse.move(end.x,end.y,{steps:8});
        await page.mouse.up();
      }
    }
    await select(.39,.61);
    if(mode==="batch-custom"){
      const images=page.getByRole("combobox",{name:"Edit selection",exact:true});
      const reset=page.getByRole("button",{name:"Use shared selection",exact:true});
      await images.selectOption("1");
      await select(.09,.32);
      await reset.click();
      await expect(reset).toBeDisabled();
      await select(.09,.32);
      await images.selectOption("-1");
    }
    await page.getByTestId("acceptance-image-cleanup").click();
    const save = page.getByRole("button", {name: "Save result", exact: true});
    await expect(save).toHaveCount(files.length);
    for (let i = 0; i < files.length; i++) {
      const event = page.waitForEvent("download");
      await save.nth(i).click();
      const output = await readFile((await (await event).path())!);
      const {data, info} = await sharp(output).removeAlpha().raw().toBuffer({resolveWithObject: true});
      expect([info.width, info.height]).toEqual([160, 120]);
      const original = [...Buffer.from(colors[i].slice(1), "hex")];
      const offset=(60*160+markLeft[i]+10)*3;
      const repaired=[...data.subarray(offset,offset+3)];
      for (let c = 0; c < 3; c++) expect(Math.abs(original[c] - repaired[c])).toBeLessThan(12);
      expect([...data.subarray(0, 3)]).toEqual(original);
    }
  });
}
