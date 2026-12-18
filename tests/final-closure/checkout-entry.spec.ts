import {expect, test} from "playwright/test";

test("ToolPass asks for a payment method and returns signed-out wallet buyers to login", async ({page}) => {
  await page.route("**/api/pay/providers", route => route.fulfill({json: {wechat: true, alipay: true, paypal: false}}));
  await page.route("**/api/money/summary", route => route.fulfill({status: 401, json: {error: "LOGIN_REQUIRED"}}));
  await page.route("**/account?next=**", route => route.fulfill({contentType: "text/html", body: "<h1>Sign in</h1>"}));
  await page.route("**/api/tools/pass**", route => route.request().method() === "POST"
    ? route.fulfill({status: 401, json: {error: "LOGIN_REQUIRED"}})
    : route.fulfill({json: {available: true}}));
  test.setTimeout(90000);
  await page.goto("/tools/pass?lang=zh&currency=CNY", {waitUntil: "domcontentloaded"});
  await expect(page.getByRole("link", {name: "登录后查看实际余额"})).toBeVisible({timeout: 30000});
  await page.getByRole("button", {name: "立即购买"}).first().click();

  const dialog = page.getByRole("dialog", {name: "确认购买"});
  const pay = dialog.getByRole("button", {name: "立即支付"});
  const wallet = dialog.getByRole("button", {name: /账户余额/});
  await expect(wallet).toBeEnabled();
  await expect(dialog.getByRole("button", {name: /PayPal/})).toBeDisabled();
  await expect(pay).toBeDisabled();
  await wallet.click();
  await expect(pay).toBeEnabled();
  await pay.click();
  await expect(page.getByRole("heading", {name: "Sign in"})).toBeVisible();
  expect(new URL(page.url()).searchParams.get("next")).toBe("/tools/pass");
});

test("a reviewed SASI listing with CNY only gives USD visitors a usable checkout link", async ({page}) => {
  const id = "57bc041c-0c40-495f-b827-3173637ac1b1";
  await page.route("**/api/sasi/marketplace/product?**", route => route.fulfill({json: {
    product: {id: `sasi-market:${id}`, name: "Test software", nameEn: "Test software", priceRmb: 6900, priceUsd: 6900, note: "", noteEn: ""},
    availableCny: true,
    availableUsd: false,
  }}));
  await page.route("**/api/sasi/marketplace/images?**", route => route.fulfill({json: {items: {}}}));
  await page.goto(`/sasi/marketplace/${id}?lang=zh&currency=USD`);
  await expect(page.getByRole("heading", {name: "Test software", exact: true})).toBeVisible();
  await expect(page.getByRole("button", {name: "PayPal 安全支付"})).toHaveCount(0);
  const checkout = page.getByRole("link", {name: /用人民币支付/});
  await expect(checkout).toHaveAttribute("href", `/checkout?productId=sasi-market%3A${id}&redirect=%2Faccount%2Fsoftware`);
});
