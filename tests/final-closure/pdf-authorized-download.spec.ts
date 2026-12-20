import { test, expect } from 'playwright/test';
import { PDFDocument } from 'pdf-lib';
import { readFile } from 'node:fs/promises';

test.skip(process.env.LINGXIFIELD_TEST_TOOLPASS !== 'true', 'Requires a local build with ToolPass enforcement');

test('a metered signing session retains its work and downloads the signed PDF', async ({ page }) => {
  const source = await PDFDocument.create();
  source.addPage().drawText('Sample agreement');
  const file = { name: 'sample.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await source.save()) };
  const attempts: string[] = [];
  await page.route('**/api/tools/access', async route => {
    const { requestId, toolSlug } = route.request().postDataJSON();
    expect(toolSlug).toBe('e-sign-pdf');
    attempts.push(requestId);
    if (attempts.length === 1) {
      await route.fulfill({ status: 409, json: { error: 'DEVICE_SESSION_READY' } });
    } else if (attempts.length === 2) {
      await route.fulfill({ json: { ok: true, requestId, accessKind: 'daily_free' } });
    } else {
      await route.fulfill({ status: 402, json: { error: 'DAILY_TOOL_FREE_USED' } });
    }
  });

  await page.goto('/tools/e-sign-pdf?lang=en');
  const input = page.locator('main input[type=file]').first();
  await expect(input).toBeEnabled({ timeout: 30_000 });
  await expect(page.getByTestId('save-authorized-pdf')).toHaveCount(0);
  await input.setInputFiles(file);
  await expect(page.getByTestId('pdf-source-page-count')).toContainText('1');
  expect(attempts).toHaveLength(2);
  expect(attempts[1]).toBe(attempts[0]);

  await page.getByRole('button', { name: 'Draw signature' }).click();
  const pad = page.getByTestId('signature-draw-pad');
  await pad.locator('canvas').scrollIntoViewIfNeeded();
  const rect = (await pad.locator('canvas').boundingBox())!;
  await page.mouse.move(rect.x + 25, rect.y + 45);
  await page.mouse.down();
  await page.mouse.move(rect.x + 80, rect.y + 55, { steps: 8 });
  await page.mouse.up();
  await pad.getByRole('button', { name: 'Place in PDF' }).click();

  const downloaded = page.waitForEvent('download');
  await page.getByTestId('save-authorized-pdf').click();
  const path = await (await downloaded).path();
  const pdf = await PDFDocument.load(await readFile(path));
  expect(pdf.getPageCount()).toBe(1);
  expect(pdf.getPage(0).node.Resources()?.toString()).toContain('/XObject');
  expect(attempts).toHaveLength(2);

  await page.reload();
  await expect(input).toBeEnabled({ timeout: 30_000 });
  await input.setInputFiles(file);
  await expect(page.locator('main').getByRole('alert')).toContainText("Today's free use is complete");
  await expect(page.getByTestId('save-authorized-pdf')).toHaveCount(0);
});
