import { expect, test } from './export-test';
import { PDFDocument } from 'pdf-lib';

for(const slug of ['pdf-search','pdf-editor','e-sign-pdf','pdf-to-jpg'])test(`${slug}: a selected PDF stays available when tool access asks the user to sign in`, async ({ page }) => {
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText('Upload recovery fixture');
  let requests = 0;
  await page.route('**/api/tools/access', route => {
    if (route.request().method() !== 'POST') return route.continue();
    const { requestId } = route.request().postDataJSON();
    requests += 1;
    return requests === 1
      ? route.fulfill({ status: 401, json: { ok: false, error: 'LOGIN_REQUIRED' } })
      : route.fulfill({ json: { ok: true, accessKind: 'daily_free', requestId } });
  });

  await page.goto(`/tools/${slug}?lang=en`, { waitUntil: 'domcontentloaded' });
  const workbench = page.locator('[data-tool-workbench]');
  const picker = workbench.locator('input[type=file]');
  await expect(picker).toBeEnabled({ timeout: 45_000 });
  await picker.setInputFiles({ name: 'recovery.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save()) });
  const signIn = workbench.getByRole('link', { name: 'Open sign-in' });
  await expect(signIn).toHaveAttribute('href', `/account?next=%2Ftools%2F${slug}`);
  await expect(signIn).toHaveAttribute('target', '_blank');
  await workbench.getByRole('button', { name: 'Continue with selected files' }).click();
  if(slug==='e-sign-pdf'||slug==='pdf-editor'){
    await expect(workbench.getByTestId('pdf-stage').locator(':scope > img')).toBeVisible({timeout:45000});
    await workbench.getByRole('button',{name:'Draw signature'}).click();
    await expect(workbench.getByTestId('signature-draw-pad')).toBeVisible();
  } else {
    await expect(workbench.getByText(/recovery\.pdf/)).toBeVisible({timeout:45000});
  }
  await expect(signIn).toHaveCount(0);
  expect(requests).toBe(2);
});

test('e-sign-pdf retries a lost access response without claiming a second use', async ({page}) => {
  const source=await PDFDocument.create();
  source.addPage().drawText('Upload receipt fixture');
  const ids:string[]=[];
  await page.route('**/api/tools/access',route=>{
    if(route.request().method()!=='POST')return route.continue();
    const {requestId}=route.request().postDataJSON();
    ids.push(requestId);
    return ids.length===1?route.abort('connectionclosed'):
      route.fulfill({json:{ok:true,accessKind:'daily_free',requestId}});
  });
  await page.goto('/tools/e-sign-pdf?lang=en',{waitUntil:'domcontentloaded'});
  const picker=page.locator('[data-tool-workbench] input[type=file]').first();
  await expect(picker).toBeEnabled({timeout:45000});
  await picker.setInputFiles({name:'connection.pdf',mimeType:'application/pdf',buffer:Buffer.from(await source.save())});
  await expect(page.getByTestId('pdf-stage').locator(':scope > img')).toBeVisible({timeout:45000});
  expect(ids).toHaveLength(2);
  expect(ids[0]).toBeTruthy();
  expect(ids[1]).toBe(ids[0]);
});

test('a temporarily unavailable PDF search script is retried on the same page', async ({page}) => {
  test.setTimeout(90_000);
  let failed = false;
  let documentLoads = 0;
  await page.route(url => /\/_next\/static\/chunks\/app\/tools\/pdf-search\/page(?:-[a-f0-9]+)?\.js$/.test(url.pathname), route => {
    if (failed) return route.continue();
    failed = true;
    return route.abort('connectionclosed');
  });
  await page.route(url => url.pathname === '/tools/pdf-search', route => {
    if (route.request().isNavigationRequest()) documentLoads++;
    return route.continue();
  });
  await page.goto('/tools/pdf-search?lang=en', {waitUntil: 'commit'});
  await expect(page.locator('[data-tool-workbench] input[type=file]')).toBeEnabled({timeout: 75_000});
  expect(failed).toBe(true);
  expect(documentLoads).toBe(2);
  await expect(page).toHaveURL(/\/tools\/pdf-search\?lang=en$/);
});
