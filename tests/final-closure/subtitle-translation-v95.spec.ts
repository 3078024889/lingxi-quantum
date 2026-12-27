import {test, expect, type Page} from './export-test';
import fs from 'node:fs/promises';

const subtitle = 'WEBVTT\n\nNOTE original metadata\n\nintro\n00:00:01.000 --> 00:00:02.000 align:start\n<b>Hello</b>\n\noutro\n00:00:03.000 --> 00:00:04.000\nWorld\n';
const translated = subtitle.replace('Hello', '你好').replace('World', '世界');
const url = '/tools/subtitle-translate?lang=en';

test.beforeEach(async ({page}) => {
  test.setTimeout(90000);
  await page.addInitScript(() => {
    Object.defineProperty(globalThis, 'Translator', {configurable: true, value: {
      availability: async () => 'available',
      create: async () => ({
        translate: async (text: string) => text.replace('Hello', '你好').replace('World', '世界'),
        destroy() {},
      }),
    }});
  });
});

async function choose(page: Page, body = subtitle) {
  await page.goto(url, {waitUntil: 'domcontentloaded'});
  const area = page.locator('[data-tool-workbench]');
  const input = area.locator('input[type=file]');
  await expect(input).toBeEnabled({timeout: 30000});
  await input.setInputFiles({name: 'sample.vtt', mimeType: 'text/vtt', buffer: Buffer.from(body)});
  await area.locator('select').first().selectOption('en');
  await expect(area.getByRole('button', {name: 'Start translation', exact: true})).toBeDisabled();
  await area.locator('select').nth(1).selectOption('zh');
  await area.getByRole('button', {name: 'Start translation', exact: true}).click();
  return area;
}

async function download(page: Page) {
  const wait = page.waitForEvent('download');
  await page.getByTestId('acceptance-subtitle-download').click();
  const file = await wait;
  expect(file.suggestedFilename()).toBe('translated-sample.vtt');
  return fs.readFile((await file.path())!, 'utf8');
}

test('local subtitle preview downloads and shares the same VTT including the original timings and notes', async ({page}) => {
  const unexpected: string[] = [];
  await page.route(/\/api\/tools\/(document-translate|quote|pay\/)/, async route => {
    unexpected.push(route.request().url());
    await route.abort();
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', {configurable: true, value: () => true});
    Object.defineProperty(navigator, 'share', {configurable: true, value: async (data: ShareData) => {
      const file = data.files![0];
      Object.assign(window, {subtitleSent: {name: file.name, type: file.type, text: await file.text()}});
    }});
  });
  const area = await choose(page);
  await expect(area.getByRole('textbox', {name: 'Text'})).toHaveValue(translated);
  expect(await download(page)).toBe(translated);
  const actions = page.getByTestId('result-file-actions');
  await actions.getByRole('button', {name: 'Send file', exact: true}).click();
  await expect(actions.getByRole('status')).toContainText('Handed to the system');
  expect(await page.evaluate(() => Reflect.get(window, 'subtitleSent'))).toEqual({
    name: 'translated-sample.vtt', type: 'text/vtt', text: translated,
  });
  expect(unexpected).toEqual([]);
});

test('restored subtitle draft retries the same ToolPass request and keeps the translation across login and quota errors', async ({page}) => {
  const requests: string[] = [];
  let access = 'ok';
  await page.route('**/api/tools/access', route => {
    if (route.request().method() !== 'POST') return route.fallback();
    const {requestId, toolSlug, units} = route.request().postDataJSON();
    expect(toolSlug).toBe('subtitle-translate');
    expect(units).toBe(1);
    requests.push(requestId);
    if (access === 'login') return route.fulfill({status: 401, json: {error: 'LOGIN_REQUIRED'}});
    if (access === 'quota') return route.fulfill({status: 402, json: {error: 'DAILY_TOOL_FREE_USED'}});
    return route.fulfill({json: {ok: true, alreadyClaimed: requests.length > 1, requestId}});
  });
  const area = await choose(page);
  const preview = area.getByRole('textbox', {name: 'Text'});
  await expect(preview).toHaveValue(translated);
  expect(requests).toHaveLength(1);
  const [id] = requests;
  await expect.poll(() => page.evaluate(async expected => {
    const id = localStorage.getItem('lingxifield:paid-draft:latest:subtitle-translate');
    if (!id) return '';
    return new Promise(resolve => {
      const request = indexedDB.open('lingxifield-paid-task-drafts', 2);
      request.onerror = () => resolve('');
      request.onsuccess = () => {
        const db = request.result;
        const row = db.transaction('drafts', 'readonly').objectStore('drafts').get(id);
        row.onsuccess = () => { db.close(); resolve(row.result?.state?.out === expected ? id : ''); };
        row.onerror = () => { db.close(); resolve(''); };
      };
    });
  }, translated), {timeout: 10000}).toBe(id);
  await page.goto(url + '&resumeDraft=' + id, {waitUntil: 'domcontentloaded'});
  await expect(preview).toHaveValue(translated, {timeout: 30000});
  const save = page.getByTestId('acceptance-subtitle-download');

  access = 'login';
  await save.click();
  await expect(area.getByRole('link', {name: /Sign in/})).toBeVisible();
  await expect(preview).toHaveValue(translated);

  access = 'quota';
  await save.click();
  await expect(area.getByRole('link', {name: 'Use the all-tools pass', exact: true})).toBeVisible();
  await expect(preview).toHaveValue(translated);

  access = 'ok';
  expect(await download(page)).toBe(translated);
  expect(await download(page)).toBe(translated);
  expect(requests).toEqual([id, id, id, id]);
  await expect(area.getByRole('alert')).toHaveCount(0);
});

test('a malformed VTT stays available for replacement and cannot be exported', async ({page}) => {
  const area = await choose(page, 'WEBVTT\n\nThe timestamps are missing.\n');
  await expect(area.getByRole('alert')).toContainText('Translation is incomplete');
  await expect(area.getByRole('listitem').filter({hasText: 'sample.vtt'})).toBeVisible();
  await expect(area.getByRole('textbox', {name: 'Text'})).toHaveCount(0);
  await expect(page.getByTestId('acceptance-subtitle-download')).toHaveCount(0);
});
