import {test,expect} from './export-test';

test('the ranking shows 100 products on one page and retains search when returning from details',async({page})=>{
 await page.goto('/siai?lang=zh');
 const table=page.locator('.siai-v4-rank');
 await expect(table.locator('tbody tr')).toHaveCount(100);
 await expect(page.locator('.siai-page-controls')).toHaveCount(0);
 const search=page.locator('.siai-v4-search').first();
 await expect(search.getByRole('button')).toBeEnabled();
 await search.getByRole('textbox').fill('Codex');
 await search.getByRole('button').click();
 const codex=table.getByRole('link',{name:'Codex',exact:true});
 await expect(codex).toBeVisible();
 await codex.click();
 await expect(page.getByRole('heading',{level:1,name:'Codex'})).toBeVisible();
 await page.getByRole('link',{name:'返回榜单',exact:true}).click();
 await expect(page).toHaveURL(/\/siai\?.*q=Codex/);
 await expect(table.getByRole('link',{name:'Codex',exact:true})).toBeVisible();
});

test('OpenAI groups the canonical Codex profile and exposes the evidence categories',async({page})=>{
 await page.goto('/siai/vendors/openai');
 await expect(page.getByRole('heading',{name:'法律注册与创始人',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'资本与公司背景',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'产品与使用条款',exact:true})).toBeVisible();
 await expect(page.locator('main a[href="/siai/product/openai-codex"]')).toBeVisible();
});

test('returning from product details preserves a non-default ranking window',async({page})=>{
 await page.goto('/siai?lang=zh&hours=720');
 await expect(page.locator('.siai-v4-windows [aria-current="page"]')).toHaveText('30D');
 await page.locator('.siai-v4-rank').getByRole('link',{name:'Adobe Firefly',exact:true}).click();
 await page.getByRole('link',{name:'返回榜单',exact:true}).click();
 await expect(page).toHaveURL(/\/siai\?.*hours=720/);
 await expect(page.locator('.siai-v4-windows [aria-current="page"]')).toHaveText('30D');
});

test('access queries keep uncertain region and payment combinations pending',async({page})=>{
 await page.goto('/siai/access?region=CN&payment=wechat&q=Gemini');
 await expect(page.getByRole('heading',{name:'使用条件说明',exact:true})).toBeVisible();
 await expect(page.getByRole('row').filter({hasText:'Gemini'})).toContainText('待核实');
});

test('comparison has a share action and supports removing a product',async({page})=>{
 await page.goto('/siai/compare?compare=gemini,github-copilot');
 await expect(page.getByRole('button',{name:'分享对比'})).toBeVisible();
 await page.getByRole('link',{name:'Gemini ×',exact:true}).click();
 await expect(page.getByRole('heading',{name:'已选 1 个产品',exact:true})).toBeVisible();
 await expect(page.locator('.siai-v4-comparison')).not.toContainText('Gemini');
});

test('main-site vendor submission is reachable and rejects invalid requests',async({page})=>{
 await page.goto('/siai/claim?lang=zh&product=chatgpt&name=ChatGPT');
 await expect(page.locator('input[name="productName"]')).toHaveValue('ChatGPT');
 await expect(page.locator('input[name="officialSite"]')).toBeVisible();
 // Submit from the actual browser origin; the server must reject malformed data at validation.
 const sameOrigin=await page.evaluate(async()=>{
  const result=await fetch('/api/vendor/submit',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
  const body=await result.json();
  return {status:result.status,error:body.error};
 });
 expect(sameOrigin).toEqual({status:400,error:'INVALID_SUBMISSION'});
 // A forged cross-site origin must still fail closed before body validation.
 const forged=await page.request.post('/api/vendor/submit',{headers:{origin:'https://untrusted.example'},data:{}});
 expect(forged.status()).toBe(403);
 expect((await forged.json()).error).toBe('INVALID_ORIGIN');
});
