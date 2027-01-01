import {expect,test,type Page} from "playwright/test";

const channels={wechat:true,alipay:false,paypal:true,cnyBalanceTopupReady:true,usdBalanceTopupReady:true};
const balances={
 CNY:{availableMinor:6000,refundableMinor:5000,refundHoldMinor:1000},
 USD:{availableMinor:2125,refundableMinor:1750,refundHoldMinor:375},
};
const date="2026-12-18T03:00:00Z";
const ledgerEntry={id:"ledger-a",source:"SASI",kind:"topup",delta_minor:6000,balance_after_minor:6000,created_at:date};

async function useFinanceFixtures(page:Page){
 await page.route("**/api/pay/create",route=>route.abort());
 await page.route("**/api/pay/providers",route=>route.fulfill({json:channels}));
 await page.route("**/api/money/summary",route=>route.fulfill({json:{balances,withdrawals:[{
  id:"withdrawal-test",currency:"USD",amount_minor:375,created_at:date,normalized_status:"pending",
 }]}}));
 await page.route("**/api/tools/pass?**",route=>route.fulfill({json:{available:true,expiresAt:"2026-12-30T00:00:00Z"}}));
 await page.route("**/api/site-announcements",route=>route.fulfill({json:{items:[
  {id:"release-test",titleZh:"验收用公告",titleEn:"Acceptance test announcement",publishedAt:date},
 ]}}));
 await page.route("**/api/account/wallet-ledger?**",route=>{
  const params=new URL(route.request().url()).searchParams;
  if(params.get("currency")==="USD")return route.fulfill({json:{rows:[],hasMore:false}});
  if(params.has("cursor"))return route.fulfill({json:{rows:[{...ledgerEntry,id:"ledger-b",source:"AI"}],hasMore:false}});
  return route.fulfill({json:{rows:[ledgerEntry],hasMore:true,nextCursor:"next-test-page"}});
 });
}

test("announcement waits for the billing currency before offering a top-up link",async({page})=>{
 test.setTimeout(90000);
 await useFinanceFixtures(page);
 await page.emulateMedia({reducedMotion:"reduce"});
 let allowScripts!:()=>void;
 const scriptsReady=new Promise<void>(resolve=>{allowScripts=resolve;});
 await page.route(/\/_next\/static\/.*\.js(?:\?|$)/,async route=>{
  await scriptsReady;
  await route.continue();
 });
 try{
  await page.goto("/tools/pass?lang=zh&currency=CNY",{waitUntil:"commit"});
  const ticker=page.getByRole("region",{name:"灵犀场最新公告"});
  await expect(ticker).toContainText("ToolPass 30 天",{timeout:30000});
  await expect(ticker.locator('a[href^="/ai-wallet"]')).toHaveCount(0);
  allowScripts();
  const topup=ticker.getByRole("link",{name:/ToolPass.*¥3\.30.*立即充值/});
  await expect(topup).toHaveAttribute("href","/ai-wallet?currency=CNY#wallet-topup",{timeout:30000});
  await ticker.getByRole("link",{name:"余额 · 充值",exact:true}).click();
  await expect(page).toHaveURL(/\/ai-wallet\?currency=CNY#wallet-topup$/);
 }finally{allowScripts();}
});

test("wallet confirms a selected amount and preserves the ToolPass order, ledger currencies and pagination",async({page},testInfo)=>{
 test.setTimeout(120000);
 await useFinanceFixtures(page);
 await page.goto("/ai-wallet?lang=zh&currency=CNY&pass=tool_pass_30d",{waitUntil:"domcontentloaded"});
 const main=page.locator("main");
 await expect(main.getByRole("heading",{name:"资产总览"})).toBeVisible({timeout:30000});
 await expect(main.locator(".lx26-balance-card.is-cny")).toContainText("60.00");
 await expect(main.locator(".lx26-balance-card.is-usd")).toContainText("21.25");
 await expect(main).toContainText("微信支付");
 await expect(main.locator(".lx26-topup-provider")).not.toContainText("支付宝");
 const button=page.getByTestId("wallet-custom-topup");
 await expect(button).toBeDisabled();
 await page.screenshot({path:testInfo.outputPath("wallet.png"),fullPage:true,animations:"disabled"});
 await main.getByRole("button",{name:"¥88",exact:true}).click();
 await expect(button).toHaveAttribute("href",/productId=sasi-balance-88/);
 const preset=new URL(await button.getAttribute("href")??"",page.url());
 expect(preset.searchParams.get("redirect")).toBe("/tools/pass?currency=CNY&resume=tool_pass_30d");
 await main.getByRole("button",{name:"填入差额",exact:true}).click();
 await expect(page.getByTestId("wallet-custom-amount-input")).toHaveValue("39.00");
 await expect(button).toHaveAttribute("href",/sasi-balance-custom-39/);
 await page.getByTestId("wallet-custom-amount-input").fill("1.005");
 await expect(button).toBeDisabled();
 await main.getByRole("tablist",{name:"Top-up currency"}).getByRole("tab",{name:"美元 USD",exact:true}).click();
 await main.getByRole("button",{name:"$10",exact:true}).click();
 await expect(button).toHaveAttribute("href",/\/checkout-usd.+productId=sasi-usd-balance-10/);
 await expect(main.locator(".lx26-topup-provider")).toContainText("PayPal");

 const history=page.getByTestId("wallet-history-panel");
 await expect(history.getByRole("table")).toBeVisible();
 await history.getByRole("button",{name:"下一页",exact:true}).click();
 await expect(history.getByRole("button",{name:"上一页",exact:true})).toBeEnabled();
 await expect(history.getByRole("button",{name:"下一页",exact:true})).toBeDisabled();
 await page.getByTestId("wallet-ledger-currency-USD").click();
 await expect(history.getByRole("table")).toHaveCount(0);
 await history.getByRole("tab",{name:"退款与提现",exact:true}).click();
 await expect(history).toContainText("3.75");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test("ToolPass keeps the four plans, restores a USD order and shares one footer with the wallet and home",async({page},testInfo)=>{
 test.setTimeout(180000);
 await useFinanceFixtures(page);
 await page.goto("/tools/pass?lang=zh&currency=USD&resume=tool_pass_30d",{waitUntil:"domcontentloaded"});
 const dialog=page.getByRole("dialog",{name:"确认购买"});
 await expect(dialog.getByRole("button",{name:/PayPal/})).toBeEnabled({timeout:25000});
 await expect(dialog).toContainText("$99");
 await expect(dialog.getByRole("button",{name:"立即支付",exact:true})).toBeDisabled();
 await page.keyboard.press("Escape");
 await expect(dialog).toHaveCount(0);
 await expect(page.locator("main").getByRole("button",{name:"立即购买",exact:true})).toHaveCount(4);
 await expect(page.locator("main")).toContainText("验收用公告");
 await expect(page.getByRole("heading",{name:"开通流程",exact:true})).toBeVisible();
 await page.screenshot({path:testInfo.outputPath("toolpass.png"),fullPage:true,animations:"disabled"});

 let baseline:string[]|undefined;
 for(const path of ["/tools/pass?lang=zh","/ai-wallet?lang=zh","/?lang=zh"]){
  await page.goto(path,{waitUntil:"domcontentloaded"});
  const footer=page.locator("footer.lx-shared-site-footer");
  await expect(footer).toHaveCount(1);
  await expect(footer.locator(".lx-footer-directory")).not.toHaveAttribute("open","");
  await expect(footer.locator(".lx-footer-v4-nav > :is(nav,section)")).toHaveCount(6);
  await expect(footer.locator(".lx-footer-v4-qr-grid img")).toHaveCount(4);
  await expect.poll(()=>footer.locator(".lx-footer-v4-qr-grid img").evaluateAll(images=>images.every(img=>(img as HTMLImageElement).naturalWidth>0)),{timeout:20000}).toBe(true);
  const links=await footer.locator(".lx-footer-v4-nav a").evaluateAll(anchors=>anchors.map(a=>a.getAttribute("href")||""));
  if(baseline)expect(links).toEqual(baseline);
  else baseline=links;
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 const footer=page.locator("footer.lx-shared-site-footer");
 await footer.screenshot({path:testInfo.outputPath("shared-footer.png"),animations:"disabled"});
});
