const assert = require("node:assert/strict");
const {chromium, devices} = require("playwright");

const tools = {
  fusion: "超级工具合成器",
  "time-machine": "数字文件时光机",
  archaeology: "数字资产考古仪",
  inspector: "全球文件交付检测仪",
  "universal-fit": "全球平台规格适配器",
};

async function verify(browser, origin, device) {
  const context = await browser.newContext({...devices[device], locale: "zh-CN"});
  try {
    const page = await context.newPage();
    for (const [slug, title] of Object.entries(tools)) {
      const path = "/tools/originals/" + slug;
      const url = new URL(path + "?lang=zh", origin);
      const entry = await page.goto(url.href, {waitUntil: "domcontentloaded"});
      assert.equal(entry?.status(), 200, url.href);
      assert.equal(new URL(page.url()).pathname, path, "Unexpected destination for " + url.href);
      await page.getByRole("heading", {name: title, exact: true}).waitFor({timeout: 20000});
      const picker = page.locator(`[data-originals-tool="${slug}"] input[type="file"]`).first();
      await picker.waitFor({timeout: 20000});
      await page.waitForFunction(value => {
        const input = document.querySelector(`[data-originals-tool="${value}"] input[type="file"]`);
        return input instanceof HTMLInputElement && !input.disabled;
      }, slug, {timeout: 30000});
      assert.equal((await page.reload({waitUntil: "domcontentloaded"}))?.status(), 200, url.href);
      console.log(device + " " + url.href + " 200 title, workspace and reload passed");
    }
    const missing = new URL("/tools/originals/__qa_unknown__", origin);
    assert.equal((await page.goto(missing.href, {waitUntil: "domcontentloaded"}))?.status(), 404, missing.href);
  } finally {
    await context.close();
  }
}

async function main() {
  const origins = process.argv.slice(2);
  assert.ok(origins.length, "Pass at least one web origin");
  const browser = await chromium.launch();
  try {
    for (const origin of origins) {
      for (const device of ["Desktop Chrome", "Pixel 7"]) {
        await verify(browser, origin, device);
      }
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
