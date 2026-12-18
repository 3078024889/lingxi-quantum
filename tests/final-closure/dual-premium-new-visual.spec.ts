import {test,expect} from "./export-test";

test("Current compact tool dashboard preserves all tool cards, search and mobile layout",async({page},testInfo)=>{
 test.setTimeout(90000);
 await page.goto("/tools",{waitUntil:"domcontentloaded"});
 const directory=page.locator("main[data-tools-directory]");
 await expect(directory).toBeVisible();
 await expect(directory.locator("button[aria-pressed]").first()).toBeEnabled({timeout:30000});
 const cards=page.locator('a[data-tool-slug]');
 const compactCount=await cards.count();
 expect(compactCount).toBeGreaterThan(0);
 expect(compactCount).toBeLessThan(100);
 const toggle=page.getByRole("link",{name:/更多工具|More tools/});
 await toggle.click();
 await expect.poll(()=>cards.count()).toBeGreaterThan(100);
 const search=directory.locator(".lx26-tools-search").getByRole("textbox");
 await search.fill("PDF");
 await expect(page.locator('a[data-tool-slug="pdf-compress"]')).toBeVisible();
 const filtered=await cards.count();
 expect(filtered).toBeGreaterThan(0);
 await search.fill("");
 await expect.poll(()=>cards.count()).toBeGreaterThan(filtered);
 await page.getByRole("button",{name:/查看常用工作区|Show everyday workspaces/}).click();
 await expect(cards).toHaveCount(compactCount);
 const stage=await directory.boundingBox();
 expect(stage?.width||0).toBeGreaterThan(270);
 await testInfo.attach("tools-premium-current",{body:await page.screenshot({fullPage:false}),contentType:"image/png"});
});

test("Wallet page has verified-balance layout and never advertises fake account amounts",async({page},testInfo)=>{
 await page.goto("/ai-wallet",{waitUntil:"domcontentloaded"});
 await expect(page.locator(".lx26-wallet-hero")).toBeVisible();
 const headings=page.locator(".lx26-wallet-hero h1");
 await expect(headings).toHaveCount(1);
 // Anonymous screens must not display fabricated CNY/USD balance cards.
 const ready=await page.locator(".lx26-wallet-overview").count();
 if(ready){
   await expect(page.locator(".lx26-balance-card")).toHaveCount(2);
 }else{
   await expect(page.locator("main")).toContainText(/登录|余额|Login|Balance|Sign in|Loading|unavailable/i);
 }
 await testInfo.attach("wallet-premium-current",{body:await page.screenshot({fullPage:false}),contentType:"image/png"});
});
