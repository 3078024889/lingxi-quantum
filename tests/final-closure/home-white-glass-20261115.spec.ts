import {expect,test} from 'playwright/test';

test.beforeEach(async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('lx-public-upgrade:web-cn-upgrade-20261108','closed'));
});

for(const width of [1920,1440,1024,768,390,360]){
 test(`homepage v3 follows the reference layout at ${width}px`,async({page})=>{
  test.setTimeout(90000);
  await page.setViewportSize({width,height:width<=768?844:900});
  await page.goto('/');
  const home=page.locator('[data-home-version="3"]');
  await expect(home.locator('h1')).toHaveText('用工具，选 AI，找软件。',{timeout:60000});
  await expect(home.locator('.home-business article')).toHaveCount(3);
  await expect(home.locator('.home-business-icon')).toHaveCount(3);
  await expect(home.locator('.home-tools > a')).toHaveCount(8);
  const pass=home.getByRole('complementary',{name:'ToolPass'});
  await expect(pass).toBeVisible();
  await expect(pass.locator('.home-pass-prices span')).toHaveCount(2);
  await expect(pass.getByRole('link')).toHaveAttribute('href',/^\/tools\/pass(?:\?|$)/);
  expect(await home.evaluate(root=>{
   const business=root.querySelector('.home-business');
   const offer=root.querySelector('.home-quick-pass');
   const tools=root.querySelector('.home-tools');
   return !!(business&&offer&&tools&&
    business.compareDocumentPosition(offer)&Node.DOCUMENT_POSITION_FOLLOWING&&
    offer.compareDocumentPosition(tools)&Node.DOCUMENT_POSITION_FOLLOWING);
  })).toBe(true);
  await expect(home.locator('.home-faq article')).toHaveCount(16);
  await expect(home.locator('[id^="siai-search-home-"]')).toHaveCount(6);
  await expect(page.locator('.lx-home-hero-art,.lx-home-feature-strip')).toHaveCount(0);
  const result=await home.evaluate(root=>{
   const main=root.querySelector('main')!;
   const rects=[...main.querySelectorAll(':scope > section')].map(el=>el.getBoundingClientRect());
   const cols=(selector:string)=>getComputedStyle(root.querySelector(selector)!).gridTemplateColumns.split(' ').length;
   return {
    align:rects.every(rect=>Math.abs(rect.left-rects[0].left)<=1&&Math.abs(rect.right-rects[0].right)<=1),
    background:getComputedStyle(root).backgroundColor,
    overflow:document.documentElement.scrollWidth>innerWidth+1||main.scrollWidth>main.clientWidth+1,
    faqColumns:cols('.home-faq'),
    toolColumns:cols('.home-tools'),
   };
  });
  expect(result.background).toBe('rgb(255, 255, 255)');
  expect(result.align).toBe(true);
  expect(result.overflow).toBe(false);
  expect(result.faqColumns).toBe(width>=1024?4:2);
  expect(result.toolColumns).toBe(width>=1024?4:2);
  if(width>=1024)await expect(page.locator('[data-home-sidebar]')).toBeVisible();
  if(width<=768)await expect(page.locator('.home-bottom-nav a')).toHaveCount(5);
  await page.screenshot({path:`artifacts/home-v3-${width}.png`,fullPage:true});
 });
}
