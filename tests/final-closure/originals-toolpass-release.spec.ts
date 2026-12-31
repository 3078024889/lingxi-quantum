import {expect,test} from "playwright/test";
import {readFile} from "node:fs/promises";

test("Originals keeps the selected PDF through login and gates a second completed use",async({page})=>{
 const file=process.env.LINGXIFIELD_ORIGINALS_PDF;
 test.skip(!file||process.env.LINGXIFIELD_ORIGINALS_METERED!=="1","Requires the metered preview and an authorized PDF fixture.");
 test.setTimeout(100000);
 const requestIds:string[]=[];
 await page.route("**/api/tools/access",async route=>{
  const body=route.request().postDataJSON();
  expect(body).toMatchObject({toolSlug:"originals-inspector",units:1});
  requestIds.push(body.requestId);
  if(requestIds.length===1)return route.fulfill({status:401,json:{error:"LOGIN_REQUIRED"}});
  if(requestIds.length===2)return route.fulfill({json:{ok:true,accessKind:"daily_free"}});
  return route.fulfill({status:402,json:{error:"DAILY_TOOL_FREE_USED"}});
 });
 await page.goto("/tools/originals/inspector",{waitUntil:"domcontentloaded"});
 const picker=page.getByLabel("选择文件",{exact:true});
 await expect(picker).toBeEnabled({timeout:45000});
 await picker.setInputFiles(file!);
 const start=page.getByRole("button",{name:"开始检测"});
 await start.click();
 await expect(page.getByRole("link",{name:"登录后在此重试"})).toBeVisible();
 await start.click();
 await expect(page.getByText("PDF 页数 · 通过 8")).toBeVisible({timeout:45000});
 const downloading=page.waitForEvent("download");
 await page.getByRole("button",{name:"导出检测报告"}).click();
 const download=await downloading;
 const report=JSON.parse(await readFile((await download.path())!,"utf8"));
 expect(report.files[0].bytes).toBe((await readFile(file!)).length);
 await start.click();
 await expect(page.getByRole("link",{name:"查看全场实用工具包"})).toBeVisible();
 await expect(page.getByRole("alert").filter({hasText:"免费体验已用完"})).toBeVisible();
 await expect(page.getByRole("button",{name:"导出检测报告"})).toBeEnabled();
 expect(requestIds[0]).toBe(requestIds[1]);
 expect(requestIds[2]).not.toBe(requestIds[1]);
});
