import {expect,test} from "playwright/test";

test("ToolPass placement, comparisons, cost and checkout use the live page",async ({page,isMobile})=>{
 test.setTimeout(230000);
 await page.goto("/?lang=zh",{waitUntil:"domcontentloaded",timeout:90000});
 const business=page.locator(".home-business");
 const pass=page.getByRole("complementary",{name:"ToolPass",exact:true});
 const popular=page.getByRole("heading",{name:"常用工具",exact:true});
 await expect(business.locator("article")).toHaveCount(3);
 await expect(business.locator("xpath=following-sibling::*[1]")).toHaveAttribute("aria-label","ToolPass");
 const following=pass.locator("xpath=following-sibling::*[not(@id='lingxifield-originals')][1]");
 await expect(following).toContainText(await popular.textContent() || "常用工具");
 await expect(page.getByRole("link",{name:/^开通工具包/}).first()).toHaveAttribute("href","/tools/pass");
 const navigation=page.locator(".lx11-nav-scroll").first();
 await expect(navigation.locator('a[href="/tools"] + a')).toHaveAttribute("href","/tools/pass");
 await pass.getByRole("link").click();

 const heading=page.getByRole("heading",{name:"100+ 实用工具，一个工具包。",exact:true});
 await expect(heading).toBeVisible({timeout:60000});
 const plans=page.locator("#pass-plans");
 const cny=plans.getByRole("combobox");
 await expect(async()=>{
  await cny.selectOption("CNY");
  await cny.selectOption("USD");
  await expect(page.locator("#tool_pass_30d")).toContainText("$99",{timeout:2500});
 }).toPass({timeout:75000});
 await cny.selectOption("CNY");
 await expect(page.locator("#tool_pass_30d")).toContainText("¥99");
 await expect(page.locator("#tool_pass_30d")).toContainText("¥3.30");
 const table=page.getByRole("table");
 await page.getByRole("button",{name:"查看全部匹配项目"}).click();
 await expect(table.getByRole("rowheader",{name:/^OnlineOCR/})).toBeVisible();
 await expect(table.getByRole("rowheader",{name:/^Cronometer/})).toBeVisible();
 expect(await table.locator("tbody tr").count()).toBeGreaterThanOrEqual(100);
 await page.getByRole("button",{name:"PDF",exact:true}).click();
 await expect(table.getByRole("rowheader",{name:"Adobe Acrobat"})).toBeVisible();
 await expect(table.getByRole("rowheader",{name:"DeepL"})).toHaveCount(0);
 await page.getByRole("searchbox",{name:"搜索品牌或功能"}).fill("PDF24");
 await expect(table.locator("tbody tr")).toHaveCount(1);
 await expect(table.getByRole("link",{name:"官方资料"})).toHaveAttribute("href","https://tools.pdf24.org/en/");

 const calculator=page.locator("#cost-calculator");
 const costSearch=calculator.getByRole("searchbox",{name:"查找可估价产品"});
 await calculator.getByRole("checkbox",{name:/Canva/}).check();
 await costSearch.fill("Convertio");
 await calculator.getByRole("checkbox",{name:/Convertio/}).check();
 await calculator.getByRole("combobox",{name:"使用周期"}).selectOption("90");
 await expect(calculator.getByText(/已核价小计/)).toContainText("89.97");
 await expect(calculator.getByText(/CNY.*269/)).toBeVisible();
 await expect(calculator.getByText(/同币种预算差额/)).toContainText("360.79");
 await calculator.getByRole("spinbutton",{name:/示例汇率/}).fill("8");
 await expect(calculator.getByText(/同币种预算差额/)).toContainText("450.76");
 await calculator.getByRole("combobox",{name:"使用周期"}).selectOption("365");
 await expect(calculator.getByText(/已核价小计/)).toContainText("227.88");
 await expect(calculator.getByText(/CNY.*899/)).toBeVisible();
 await costSearch.fill("Sonix");
 await calculator.getByRole("checkbox",{name:/Sonix/}).check();
 await calculator.getByRole("spinbutton",{name:/Sonix.*转录小时数/}).fill("2.5");
 await expect(calculator.getByText(/已核价小计/)).toContainText("252.88");
 await calculator.getByRole("checkbox",{name:/可使用免费版/}).check();
 await expect(calculator.getByText(/已核价小计/)).toContainText("252.88");
 await calculator.getByRole("checkbox",{name:/可使用免费版/}).uncheck();
 await costSearch.fill("WatermarkRemover");
 await calculator.getByRole("checkbox",{name:/WatermarkRemover/}).check();
 await calculator.getByRole("spinbutton",{name:/WatermarkRemover.*积分数/}).fill("70");
 await expect(calculator.getByText(/已核价小计/)).toContainText("270.86");
 await costSearch.fill("DocHub");
 await calculator.getByRole("checkbox",{name:/DocHub/}).check();
 await expect(calculator.getByText(/已核价小计.*EUR/)).toContainText("96.00");
 await expect(calculator.getByText(/同币种预算差额/)).toHaveCount(0);
 await calculator.getByRole("spinbutton",{name:/1 EUR/}).fill("7.5");
 await expect(calculator.getByText(/同币种预算差额/)).toContainText("1,987.88");
 await costSearch.fill("Adobe");
 await calculator.getByRole("combobox",{name:"使用周期"}).selectOption("30");
 await calculator.getByRole("checkbox",{name:/Adobe Acrobat/}).check();
 await expect(calculator.getByText("预算计入完整 12 个月合约")).toBeVisible();

 await page.getByRole("searchbox",{name:"搜索工具名称"}).fill("food-calorie");
 await expect(page.locator('[aria-labelledby="pass-directory"] a[href="/tools/food-calorie"]')).toBeVisible();

 await cny.selectOption("USD");
 await page.locator("#tool_pass_30d").getByRole("button").click();
 const dialog=page.getByRole("dialog");
 await expect(dialog).toBeVisible();
 await expect(dialog).toContainText("$99");
 await page.keyboard.press("Escape");
 await expect(dialog).toHaveCount(0);
 if (isMobile) expect(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(2);
});

test("a late currency preference response cannot undo the user's ToolPass currency",async({page})=>{
 test.setTimeout(120000);
 let release:()=>void=()=>{};
 let requestStarted:()=>void=()=>{};
 const pending=new Promise<void>(resolve=>{release=resolve;});
 const began=new Promise<void>(resolve=>{requestStarted=resolve;});
 await page.route("**/api/preferences/currency",async route=>{
  if(route.request().method()==="POST")return route.fulfill({json:{ok:true}});
  requestStarted();
  await pending;
  return route.fulfill({json:{recommendedCurrency:"USD"}});
 });
 try{
  await page.goto("/tools/pass",{waitUntil:"domcontentloaded"});
  await began;
  const select=page.locator("#pass-plans").getByRole("combobox");
  await select.selectOption("USD");
  await expect(page.locator("#tool_pass_30d")).toContainText("$99");
  await select.selectOption("CNY");
  await expect(page.locator("#tool_pass_30d")).toContainText("¥99");
  const lateResponse=page.waitForResponse(response=>response.url().endsWith("/api/preferences/currency")&&response.request().method()==="GET");
  release();
  await lateResponse;
  await expect(select).toHaveValue("CNY");
  await expect(page.locator("#tool_pass_30d")).toContainText("¥99");
 }finally{release();}
});
