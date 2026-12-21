import { expect, test } from './export-test';
import { PDFDocument } from 'pdf-lib';

test('a selected PDF stays available when tool access asks the user to sign in', async ({ page }) => {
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

  await page.goto('/tools/pdf-search?lang=en', { waitUntil: 'domcontentloaded' });
  const workbench = page.locator('[data-tool-workbench]');
  const picker = workbench.locator('input[type=file]');
  await expect(picker).toBeEnabled({ timeout: 45_000 });
  await picker.setInputFiles({ name: 'recovery.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save()) });
  const signIn = workbench.getByRole('link', { name: 'Open sign-in' });
  await expect(signIn).toHaveAttribute('href', '/account?next=%2Ftools%2Fpdf-search');
  await expect(signIn).toHaveAttribute('target', '_blank');
  await workbench.getByRole('button', { name: 'Continue with selected files' }).click();
  await expect(workbench.getByText(/recovery\.pdf/)).toBeVisible();
  await expect(signIn).toHaveCount(0);
  expect(requests).toBe(2);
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
