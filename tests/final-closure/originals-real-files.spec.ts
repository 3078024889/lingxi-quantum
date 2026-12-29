import {expect,test} from "playwright/test";
import {readFile} from "node:fs/promises";
import {getDocument} from "pdfjs-dist/legacy/build/pdf.mjs";
import {PDFDocument} from "pdf-lib";
import sharp from "sharp";
import JSZip from "jszip";

const pdf=process.env.LINGXIFIELD_ORIGINALS_PDF;
const matchingPdf=process.env.LINGXIFIELD_ORIGINALS_PDF_COPY;
const image=process.env.LINGXIFIELD_ORIGINALS_IMAGE;

async function sourcePageCount(path:string){
 return (await PDFDocument.load(await readFile(path))).getPageCount();
}

test.beforeEach(async({context,baseURL})=>{
 test.skip(!pdf||!matchingPdf||!image,"Provide the authorized on-device file fixtures.");
 await context.route("**/*",route=>{
   const url=new URL(route.request().url());
   return url.origin!==new URL(baseURL!).origin||route.request().method()!=="GET"?route.abort():route.continue();
 });
 await context.route("**/api/tools/access",route=>{
   const {requestId}=route.request().postDataJSON();
   return route.fulfill({json:{ok:true,accessKind:"daily_free",requestId}});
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
 await expect(page.getByText(`PDF 页数 · 通过 ${await sourcePageCount(pdf!)}`,{exact:true})).toBeVisible({timeout:45000});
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
test("fusion merges two real E drive PDFs and preserves both source page counts",async({page})=>{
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
 try{
  expect(result.numPages).toBe(await sourcePageCount(pdf!)+await sourcePageCount(matchingPdf!));
 }finally{await result.destroy()}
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
 await expect(page.getByRole("alert").filter({hasText:"配方无效，请检查各步骤和输入格式。"})).toBeVisible();
 await page.getByRole("button",{name:"读取上次配方"}).click();
 await page.getByRole("button",{name:"运行工作流"}).click();
 await expect(page.getByRole("button",{name:"下载文件"})).toBeVisible({timeout:45000});
});

test("inspector flags a mislabeled picture and inspects the next file normally",async({page})=>{
 test.setTimeout(120000);
 await load(page,"inspector",pdf!);
 const picker=page.getByLabel("选择文件",{exact:true});
 await picker.setInputFiles({name:"picture.png",mimeType:"image/png",buffer:Buffer.from("Plain text pretending to be a picture.")});
 await page.getByRole("button",{name:"开始检测"}).click();
 await expect(page.getByText("文件格式签名 · 待核对 text",{exact:true})).toBeVisible({timeout:45000});
 await picker.setInputFiles(image!);
 await page.getByRole("button",{name:"开始检测"}).click();
 await expect(page.getByText(/^图片尺寸 · 通过 \d+ × \d+/)).toBeVisible({timeout:45000});
 await expect(page.getByText("文件格式签名 · 通过 image",{exact:true})).toBeVisible();
});

test("inspector repairs a mislabeled real image without changing its bytes",async({page})=>{
 test.setTimeout(120000);
 const bytes=await readFile(image!);
 const info=await sharp(bytes).metadata();
 expect(info.format).toBe('png');
 await load(page,"inspector",image!);
 const picker=page.getByLabel("选择文件",{exact:true});
 await picker.setInputFiles({name:"delivery.jpg",mimeType:"image/jpeg",buffer:bytes});
 const inspect=page.getByRole("button",{name:"开始检测"});
 await inspect.click();
 await expect(page.getByText("文件格式签名 · 待核对 PNG",{exact:true})).toBeVisible({timeout:45000});
 const pending=page.waitForEvent("download");
 await page.getByRole("button",{name:"用正确扩展名下载 · delivery.png"}).click();
 const fixed=await pending;
 expect(fixed.suggestedFilename()).toBe('delivery.png');
 const path=(await fixed.path())!;
 const repaired=await readFile(path);
 expect(repaired).toEqual(bytes);
 expect((await sharp(repaired).metadata()).format).toBe('png');
 await picker.setInputFiles({name:fixed.suggestedFilename(),mimeType:"image/png",buffer:repaired});
 await inspect.click();
 await expect(page.getByText("文件格式签名 · 通过 image",{exact:true})).toBeVisible({timeout:45000});
});

test("inspector sends a real PDF to compression and keeps the same delivery rule on return",async({page})=>{
 test.setTimeout(150000);
 const inspectorClaims:string[]=[];
 await page.route("**/api/tools/access",route=>{
   const {toolSlug,requestId}=route.request().postDataJSON();
   if(toolSlug==="originals-inspector"){
     inspectorClaims.push(requestId);
     if(inspectorClaims[0]!==requestId)return route.fulfill({status:402,json:{error:"DAILY_TOOL_FREE_USED"}});
   }
   return route.fulfill({json:{ok:true,accessKind:"daily_free",requestId}});
 });
 // Keep the local file journey independent of paid services and production quota.
 await page.route("**/api/tools/free-export",route=>{
   const {id,units}=route.request().postDataJSON();
   return route.fulfill({json:{id,allowed:true,freeUnits:units,paidUnits:0,loginRequired:false}});
 });
 await load(page,"inspector",pdf!);
 await page.getByLabel("体积上限（MiB）").fill("0.1");
 await page.getByRole("button",{name:"开始检测"}).click();
 await page.getByRole("button",{name:"用 PDF 压缩处理"}).click();
 await expect(page).toHaveURL(/\/tools\/compress-pdf/,{timeout:45000});
 await page.getByRole("button",{name:"开始压缩",exact:true}).click({timeout:45000});
 await page.getByRole("button",{name:"返回交付检测仪复检"}).click({timeout:60000});
 await expect(page).toHaveURL(/\/tools\/originals\/inspector/,{timeout:45000});
 await expect(page.getByLabel("体积上限（MiB）")).toHaveValue("0.1",{timeout:45000});
 await page.getByRole("button",{name:"开始检测"}).click({timeout:45000});
 await expect(page.getByText(`PDF 页数 · 通过 ${await sourcePageCount(pdf!)}`,{exact:true})).toBeVisible({timeout:45000});
 if(process.env.LINGXIFIELD_ORIGINALS_METERED==="1"){
   expect(inspectorClaims).toHaveLength(2);
   expect(inspectorClaims[1]).toBe(inspectorClaims[0]);
 }
});
