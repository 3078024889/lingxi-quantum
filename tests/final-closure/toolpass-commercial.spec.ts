import {expect,test} from "playwright/test";

test("ToolPass placement, comparisons, cost and checkout use the live page",async ({page,isMobile})=>{
 test.setTimeout(230000);
 await page.goto("/?lang=zh",{waitUntil:"domcontentloaded",timeout:90000});
 const business=page.locator(".home-business");
 const pass=page.getByRole("complementary",{name:"ToolPass",exact:true});
 const popular=page.getByRole("heading",{name:"常用工具",exact:true});
 await expect(business.locator("article")).toHaveCount(3);
 await expect(business.locator("xpath=following-sibling::*[1]")).toHaveAttribute("aria-label","ToolPass");
 await expect(pass.locator("xpath=following-sibling::*[1]")).toContainText(await popular.textContent() || "常用工具");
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
 await expect(table.getByRole("rowheader",{name:"OnlineOCR",exact:true})).toBeVisible();
 await expect(table.getByRole("rowheader",{name:"Cronometer",exact:true})).toBeVisible();
 expect(await table.locator("tbody tr").count()).toBeGreaterThanOrEqual(100);
 await page.getByRole("button",{name:"PDF",exact:true}).click();
 await expect(table.getByRole("rowheader",{name:"Adobe Acrobat"})).toBeVisible();
 await expect(table.getByRole("rowheader",{name:"DeepL"})).toHaveCount(0);
 await page.getByRole("searchbox",{name:"搜索品牌或功能"}).fill("PDF24");
 await expect(table.locator("tbody tr")).toHaveCount(1);
 await expect(table.getByRole("link",{name:"官方资料"})).toHaveAttribute("href","https://tools.pdf24.org/en/");

 const calculator=page.locator("#cost-calculator");
 await calculator.getByRole("checkbox",{name:/Adobe Acrobat/}).check();
 await calculator.getByRole("checkbox",{name:/Convertio/}).check();
 await calculator.getByRole("combobox",{name:"使用周期"}).selectOption("90");
 await expect(calculator.getByText(/已核价小计/)).toContainText("110.94");
 await expect(calculator.getByText(/CNY.*269/)).toBeVisible();
 await calculator.getByRole("combobox",{name:"使用周期"}).selectOption("365");
 await expect(calculator.getByText(/已核价小计/)).toContainText("263.76");
 await expect(calculator.getByText(/CNY.*899/)).toBeVisible();
 await calculator.getByRole("checkbox",{name:/Sonix/}).check();
 await calculator.getByRole("spinbutton",{name:"需要转录的小时数"}).fill("2.5");
 await expect(calculator.getByText(/已核价小计/)).toContainText("288.76");
 await calculator.getByRole("checkbox",{name:/可使用免费版/}).check();
 await expect(calculator.getByText(/已核价小计/)).toContainText("288.76");
 await calculator.getByRole("checkbox",{name:/可使用免费版/}).uncheck();
 const costSearch=calculator.getByRole("searchbox",{name:"查找可估价产品"});
 await costSearch.fill("WatermarkRemover");
 await calculator.getByRole("checkbox",{name:/WatermarkRemover/}).check();
 await calculator.getByRole("spinbutton",{name:"需要的积分数"}).fill("70");
 await expect(calculator.getByText(/已核价小计/)).toContainText("306.74");
 await costSearch.fill("DocHub");
 await calculator.getByRole("checkbox",{name:/DocHub/}).check();
 await expect(calculator.getByText(/已核价小计.*EUR/)).toContainText("96.00");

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
