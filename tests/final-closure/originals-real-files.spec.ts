import {expect,test} from "playwright/test";
import {readFile} from "node:fs/promises";
import {getDocument} from "pdfjs-dist/legacy/build/pdf.mjs";
import sharp from "sharp";
import JSZip from "jszip";

const pdf=process.env.LINGXIFIELD_ORIGINALS_PDF;
const matchingPdf=process.env.LINGXIFIELD_ORIGINALS_PDF_COPY;
const image=process.env.LINGXIFIELD_ORIGINALS_IMAGE;

test.beforeEach(async({context,baseURL})=>{
 test.skip(!pdf||!matchingPdf||!image,"Provide the authorized on-device file fixtures.");
 await context.route("**/*",route=>{
   const url=new URL(route.request().url());
   return url.origin!==new URL(baseURL!).origin||route.request().method()!=="GET"?route.abort():route.continue();
 });
});
async function load(page:import("playwright/test").Page,path:string,files:string|string[]){
 await page.goto("/tools/originals/"+path,{waitUntil:"domcontentloaded"});
 const picker=page.getByLabel("选择文件",{exact:true});
 await expect(picker).toBeEnabled({timeout:45000});
 await picker.setInputFiles(files);
}
test("delivery inspector reads the actual E drive PDF and exports its complete checksum",async({page})=>{
 test.setTimeout(100000);
 await load(page,"inspector",pdf!);
 await page.getByRole("button",{name:"开始检测"}).click();
 await expect(page.getByText("PDF 页数 · 通过 8")).toBeVisible({timeout:45000});
 const pending=page.waitForEvent("download");
 await page.getByRole("button",{name:"导出检测报告"}).click();
 const output=await pending;
 const report=JSON.parse(await readFile((await output.path())!,"utf8"));
 expect(report.files[0].sha256).toMatch(/^[a-f0-9]{64}$/);
 expect(report.files[0].bytes).toBe((await readFile(pdf!)).length);
});
test("asset archaeology finds the actual byte-identical E drive PDF pair",async({page})=>{
 test.setTimeout(100000);
 await load(page,"archaeology",[pdf!,matchingPdf!,image!]);
 await page.getByRole("button",{name:"扫描文件"}).click();
 await expect(page.getByText(/扫描 3 个 · 完全重复 1 组/)).toBeVisible({timeout:45000});
});
test("time machine verifies the retrieved E drive snapshot against the original after reload",async({page})=>{
 test.setTimeout(100000);
 await load(page,"time-machine",pdf!);
 await page.getByRole("button",{name:"创建快照"}).click();
 await expect(page.getByRole("button",{name:"校验并恢复此版本"})).toBeVisible({timeout:45000});
 await page.reload({waitUntil:"domcontentloaded"});
 const pending=page.waitForEvent("download");
 await page.getByRole("button",{name:"校验并恢复此版本"}).click();
 const output=await pending;
 expect(await readFile((await output.path())!)).toEqual(await readFile(pdf!));
});
test("fusion merges two real E drive PDFs and exports a reopened 16-page file",async({page})=>{
 test.setTimeout(100000);
 await load(page,"fusion",[pdf!,matchingPdf!]);
 await page.getByRole("button",{name:"PDF 合并与整理"}).click();
 await page.getByRole("button",{name:"运行工作流"}).click();
 const download=page.getByRole("button",{name:"下载文件"});
 await expect(download).toBeVisible({timeout:50000});
 const pending=page.waitForEvent("download");
 await download.click();
 const output=await pending;
 const result=await getDocument({data:new Uint8Array(await readFile((await output.path())!))}).promise;
 expect(result.numPages).toBe(16);
 await result.destroy();
});
test("platform fit renders three sizes from the E drive image and opens the ZIP",async({page})=>{
 test.setTimeout(100000);
 await load(page,"universal-fit",image!);
 await page.getByLabel("单张体积上限（KiB）").fill("100");
 await page.getByRole("button",{name:"批量生成"}).click();
 const save=page.getByRole("button",{name:"下载文件"});
 await expect(save).toBeVisible({timeout:50000});
 const pending=page.waitForEvent("download");
 await save.click();
 const output=await pending;
 const zip=await JSZip.loadAsync(await readFile((await output.path())!));
 const sizes=[];
 for(const file of Object.values(zip.files)){
   if(file.dir||file.name==="specifications.json")continue;
   const bytes=await file.async("nodebuffer");
   expect(bytes.length).toBeLessThanOrEqual(102400);
   const info=await sharp(bytes).metadata();
   sizes.push([info.width,info.height]);
 }
 expect(sizes).toEqual([[1080,1080],[1080,1920],[1920,1080]]);
 const report=JSON.parse(await zip.file("specifications.json")!.async("string"));
 expect(report.files.map((item:{dimensions:string})=>item.dimensions)).toEqual(["1080x1080","1080x1920","1920x1080"]);
});
test("fusion rejects a cyclic recipe and can still run a saved local recipe",async({page})=>{
 test.setTimeout(100000);
 await load(page,"fusion",[pdf!,matchingPdf!]);
 await page.getByRole("button",{name:"PDF 合并与整理"}).click();
 await page.getByRole("button",{name:"保存到本机"}).click();
 await page.getByLabel("导入配方").setInputFiles({name:"cycle.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({version:1,steps:[{id:"cycle",operation:"zip",from:["cycle"]}],output:"cycle"}))});
 await expect(page.getByRole("alert").filter({hasText:"RECIPE_INVALID"})).toBeVisible();
 await page.getByRole("button",{name:"读取上次配方"}).click();
 await page.getByRole("button",{name:"运行工作流"}).click();
 await expect(page.getByRole("button",{name:"下载文件"})).toBeVisible({timeout:45000});
});
