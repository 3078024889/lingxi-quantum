import { test, expect } from 'playwright/test';
import { PDFDocument, degrees, rgb } from 'pdf-lib';
import { readFile } from 'node:fs/promises';

test.skip(process.env.LINGXIFIELD_TEST_TOOLPASS !== 'true', 'Requires a local build with ToolPass enforcement');

test('a metered signing session retains its work and downloads the signed PDF', async ({ page }) => {
  test.setTimeout(90_000);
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

  const overlay = page.getByTestId('pdf-overlay');
  const grip = page.getByTestId('pdf-grip-se');
  await expect(grip).toBeVisible();
  await page.getByTestId('pdf-stage').click({ position: { x: 20, y: 24 } });
  await expect(grip).toHaveCount(0);
  await expect(overlay.locator('img')).toBeVisible();
  await overlay.click();
  await expect(grip).toBeVisible();
  await overlay.press('Escape');
  await expect(grip).toHaveCount(0);

  const downloaded = page.waitForEvent('download');
  await page.getByTestId('save-authorized-pdf').click();
  const path = await (await downloaded).path();
  const pdf = await PDFDocument.load(await readFile(path));
  expect(pdf.getPageCount()).toBe(1);
  expect(pdf.getPage(0).node.Resources()?.toString()).toContain('/XObject');
  expect(attempts).toHaveLength(2);

  await page.reload({waitUntil:'domcontentloaded'});
  await expect(input).toBeEnabled({ timeout: 30_000 });
  await input.setInputFiles(file);
  await expect(page.locator('main').getByRole('alert')).toContainText("Today's free use is complete");
  await expect(page.getByTestId('save-authorized-pdf')).toHaveCount(0);
});

test('rotated cropped PDF preview and reopened export contain the positioned signature and stamp', async ({ page }) => {
  test.setTimeout(150_000);
  await page.route('**/api/tools/access', async route => {
    const { requestId } = route.request().postDataJSON();
    await route.fulfill({ json: { ok: true, requestId, accessKind: 'daily_free' } });
  });
  const pdf = await PDFDocument.create();
  const original = pdf.addPage([900, 1000]);
  original.setCropBox(440, 500, 330, 440);
  original.setRotation(degrees(90));
  original.drawRectangle({ x: 440, y: 500, width: 330, height: 440, color: rgb(.79, .88, .96) });
  await page.goto('/tools/e-sign-pdf?lang=en');
  const input = page.locator('main input[type=file]').first();
  await expect(input).toBeEnabled({ timeout: 45_000 });
  await input.setInputFiles({ name: 'cropped.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save()) });
  const stage = page.getByTestId('pdf-stage');
  await expect(stage.locator(':scope > img')).toBeVisible({ timeout: 55_000 });
  const originalSrc = await stage.locator(':scope > img').getAttribute('src');
  expect(originalSrc).toBeTruthy();
  await page.getByRole('button', { name: 'Draw signature' }).click();
  const pad = page.getByTestId('signature-draw-pad');
  const rect = (await pad.locator('canvas').boundingBox())!;
  await page.mouse.move(rect.x + 20, rect.y + 40);
  await page.mouse.down();
  await page.mouse.move(rect.x + 90, rect.y + 52, { steps: 8 });
  await page.mouse.up();
  await pad.getByRole('button', { name: 'Place in PDF' }).click();
  const stamp = await page.evaluate(() => {
    const canvas = document.createElement('canvas');canvas.width=160;canvas.height=110;
    const ctx=canvas.getContext('2d')!;ctx.fillStyle='#e01524';ctx.fillRect(18,22,124,66);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.locator('label').filter({ hasText: 'Add stamp' }).locator('input[type=file]').setInputFiles({ name: 'stamp.png', mimeType: 'image/png', buffer: Buffer.from(stamp,'base64') });
  const overlays = page.getByTestId('pdf-overlay');
  await expect(overlays).toHaveCount(2);
  const [inkBounds, stampBounds] = await Promise.all([overlays.first().boundingBox(), overlays.last().boundingBox()]);
  expect(inkBounds).toBeTruthy();
  expect(stampBounds).toBeTruthy();
  expect(stampBounds!.x + stampBounds!.width).toBeLessThan(inkBounds!.x);
  await overlays.last().scrollIntoViewIfNeeded();
  const image = (await overlays.last().boundingBox())!, canvas = (await stage.boundingBox())!;
  await page.mouse.move(image.x + image.width/2, image.y + image.height/2);
  await page.mouse.down();
  await page.mouse.move(canvas.x + canvas.width*.25, canvas.y + canvas.height*.35, { steps: 10 });
  await page.mouse.up();
  await stage.click({ position: { x: 14, y: 18 } });
  await expect(stage.getByTestId('pdf-grip-se')).toHaveCount(0);
  const preview = page.getByRole('button', { name: /^Preview$/ });
  await preview.click();
  const result = page.getByTestId('pdf-output-preview-page');
  await expect(result).toBeVisible({ timeout: 45_000 });
  const inspect = async (image: ReturnType<typeof page.locator>) => image.evaluate(async (element: HTMLImageElement) => {
    await element.decode();
    const canvas = document.createElement('canvas');canvas.width=440;canvas.height=330;
    const ctx=canvas.getContext('2d')!;ctx.drawImage(element,0,0,canvas.width,canvas.height);
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    let red=0,redX=0,ink=0,inkX=0;
    for(let i=0;i<pixels.length;i+=4){
      const x=((i/4)%canvas.width)/canvas.width;
      if(pixels[i]>140&&pixels[i+1]<90&&pixels[i+2]<115){red++;redX+=x;}
      if(pixels[i]<120&&pixels[i+1]<150&&pixels[i+2]-pixels[i]>20){ink++;inkX+=x;}
    }
    return {red,redX:redX/red,ink,inkX:inkX/ink};
  });
  const shown = await inspect(result);
  expect(shown.red).toBeGreaterThan(100);
  expect(shown.ink).toBeGreaterThan(15);
  expect(shown.redX).toBeLessThan(.5);
  expect(shown.inkX).toBeGreaterThan(.6);
  const downloaded = page.waitForEvent('download');
  await page.getByTestId('save-authorized-pdf').click();
  const bytes = await readFile(await (await downloaded).path());
  await input.setInputFiles({ name:'reopened.pdf',mimeType:'application/pdf',buffer:bytes });
  await expect(overlays).toHaveCount(0);
  await expect(result).toHaveCount(0);
  await expect(stage.locator(':scope > img')).toBeVisible({ timeout: 50_000 });
  await expect(stage.locator(':scope > img')).not.toHaveAttribute('src', originalSrc!, { timeout: 45_000 });
  const reopened = await inspect(stage.locator(':scope > img'));
  expect(reopened.red).toBeGreaterThan(100);
  expect(reopened.ink).toBeGreaterThan(15);
  expect(reopened.redX).toBeCloseTo(shown.redX, 2);
  expect(reopened.inkX).toBeCloseTo(shown.inkX, 2);
});
