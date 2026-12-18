import { expect, test, type Page } from "playwright/test";

test.setTimeout(90_000);

const routes = [
  ["/", [".home-main > .home-hero"]],
  ["/siai", [".siai-home-head"]],
  ["/tools", ["main[data-tools-directory] > div"]],
  ["/tools/compress-image", ["[data-tool-workbench]", ".lx-tool-guide > section"]],
  ["/tools/pdf-to-jpg", ["[data-tool-workbench]", ".lx-tool-guide > section"]],
  ["/tools/pdf-compress", ["[data-tool-workbench]", ".lx-tool-guide > section"]],
  ["/tools/ocr", ["[data-tool-workbench]"]],
  ["/tools/rotate-video", ["[data-tool-workbench]"]],
  ["/tools/temp-mail", ["[data-tool-workbench]"]],
  ["/tools/burn-after-read", ["[data-tool-workbench]", ".lx-tool-guide > section"]],
  ["/tools/food-calorie", ["[data-tool-workbench]"]],
  ["/en/tools", ["main[data-tools-directory] > div"]],
  ["/en/tools/pdf-to-jpg", [".lx-growth-shell"]],
  ["/tools/pass", ["section[aria-labelledby=toolpass-membership-title]", "main .lx-footer-v3-showcase", "main .lx-footer-v3-sasi"]],
  ["/ai-wallet", [".lx26-wallet-hero"]],
  ["/account", [".lx-account-reference > .lx-page-inset"]],
  ["/sasi", ["[data-testid=sasi-transparent-hero]"]],
  ["/sasi/seller", ["[data-testid=seller-workspace-hero]"]],
  ["/products", ["main.lx11-page > .lx11-wrap"]],
] as const;

async function checkAlignment(page: Page, selectors: readonly string[]) {
  for (const selector of [...selectors, ".lx-shared-site-footer"]) {
    const target = page.locator(selector).first();
    await expect(target).toBeVisible();
    const { left, right, expected } = await target.evaluate(element => {
      const site = element.closest(".lx-site-content")!;
      const surface = site.getBoundingClientRect();
      const bounds = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const paddingLeft = element.classList.contains("lx-page-inset") ? parseFloat(style.paddingLeft) : 0;
      const paddingRight = element.classList.contains("lx-page-inset") ? parseFloat(style.paddingRight) : 0;
      const gutter = innerWidth <= 700 ? 13 : Math.min(32, Math.max(16, innerWidth * 0.021));
      return {
        left: bounds.left + paddingLeft - surface.left,
        right: surface.right - bounds.right + paddingRight,
        expected: gutter + Math.max(0, (surface.width - 1680) / 2),
      };
    });
    expect(Math.abs(left - expected), `${selector} left gutter: ${left} vs ${expected}`).toBeLessThan(1);
    expect(Math.abs(right - expected), `${selector} right gutter: ${right} vs ${expected}`).toBeLessThan(1);
  }
}

for (const [route, selectors] of routes) {
  test(`uses the homepage content spacing on ${route}`, async ({ page }) => {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await checkAlignment(page, selectors);
  });
}

test("centers the homepage and footer on wide desktop screens", async ({ page, isMobile }) => {
  test.skip(isMobile, "Wide desktop layout");
  await page.setViewportSize({ width: 2100, height: 1050 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await checkAlignment(page, routes[0][1]);
});
