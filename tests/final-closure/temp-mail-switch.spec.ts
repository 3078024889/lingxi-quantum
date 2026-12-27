import { test, expect } from "./export-test";
import { readFile } from "node:fs/promises";

test("an old inbox response cannot replace the currently selected mailbox", async ({page}) => {
 test.setTimeout(90000);
 const expiresAt=new Date(Date.now()+600000).toISOString();
 const owned=(id:string)=>({id,address:id+"@example.test",expiresAt,messageCount:0});
 const first=owned("first"),second=owned("second");
 let release!:()=>void;
 const held=new Promise<void>(resolve=>{release=resolve;});
 let firstRequests=0;
 await page.route("**/api/tools/temp-mail/recover",route=>route.fulfill({json:{box:first}}));
 await page.route("**/api/tools/temp-mail/mine",route=>route.fulfill({json:{mailboxes:[first,second]}}));
 await page.route("**/api/tools/temp-mail/attachment?*",route=>{
  expect(new URL(route.request().url()).searchParams.get("id")).toBe(second.id);
  return route.fulfill({body:"Attachment bytes",headers:{"content-type":"application/octet-stream","content-disposition":'attachment; filename="sample.txt"'}});
 });
 await page.route("**/api/tools/temp-mail/inbox?*",async route=>{
  const id=new URL(route.request().url()).searchParams.get("id");
  if(id==="first"&&++firstRequests>1)await held;
  await route.fulfill({json:{expired:false,expiresAt,messages:[{
   id,sender:"test@example.test",subject:id+" received",text_body:"Code 123456",received_at:new Date().toISOString(),
   attachment_list:[{name:"sample.txt",size:16}],
  }]}});
 });
 await page.goto("/tools/temp-mail?lang=en",{waitUntil:"domcontentloaded"});
 await expect(page.getByText("first received",{exact:true})).toBeVisible({timeout:30000});
 await expect(page.getByRole("button",{name:"Refresh",exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Refresh",exact:true}).click();
 await expect.poll(()=>firstRequests).toBe(2);
 await page.locator("article").filter({hasText:second.address}).getByRole("button",{name:"Open inbox"}).click();
 await expect(page.getByText("second received",{exact:true})).toBeVisible();
 const completed=page.waitForResponse(response=>response.url().includes("inbox?id=first"));
 release();
 await completed;
 await expect(page.getByText("second received",{exact:true})).toBeVisible();
 await expect(page.getByText("first received",{exact:true})).toHaveCount(0);
 await page.getByText("second received",{exact:true}).click();
 await expect(page.getByText("123456",{exact:true})).toBeVisible();
 const pending=page.waitForEvent("download");
 await page.getByRole("button",{name:/sample.txt/}).click();
 const download=await pending;
 expect(download.suggestedFilename()).toBe("sample.txt");
 expect(await download.failure()).toBeNull();
 expect(await readFile((await download.path())!,"utf8")).toBe("Attachment bytes");
});

test("an interrupted mailbox recovery can still reopen a saved address and receive its message list",async({page})=>{
 test.setTimeout(90000);
 const box={id:"saved",address:"saved@example.test",expiresAt:new Date(Date.now()+600000).toISOString()};
 await page.addInitScript(saved=>localStorage.setItem("lingxifield:temp-mail",JSON.stringify(saved)),box);
 await page.route("**/api/tools/temp-mail/recover",route=>route.abort());
 await page.route("**/api/tools/temp-mail/mine",route=>route.fulfill({json:{mailboxes:[]}}));
 await page.route("**/api/tools/temp-mail/inbox?*",route=>{
  expect(new URL(route.request().url()).searchParams.get("id")).toBe(box.id);
  return route.fulfill({json:{expired:false,messages:[{id:"saved-message",sender:"test@example.test",subject:"Recovered message",text_body:"Recovered content",received_at:new Date().toISOString()}]}});
 });
 await page.goto("/tools/temp-mail?lang=en",{waitUntil:"domcontentloaded"});
 await expect(page.getByText("Recovered message",{exact:true})).toBeVisible({timeout:30000});
});
