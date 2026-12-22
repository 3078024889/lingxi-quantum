import {test,expect} from './export-test';
import sharp from 'sharp';
import fs from 'node:fs/promises';
import JSZip from 'jszip';
const fixture=process.env.HEIC_FIXTURE_PATH;
for(const slug of ['heic-local','heic-to-jpg'])test(`${slug} converts a real HEIC fixture into a decodable JPEG`,async({page})=>{
 test.skip(!fixture,'Set HEIC_FIXTURE_PATH to a local authorized HEIC sample.');test.setTimeout(90000);
 await page.route('**/api/tools/quote',route=>route.abort());await page.goto(`/tools/${slug}?lang=en`);const area=page.locator('[data-tool-workbench]');const input=area.locator('input[type=file]').first();await expect(input).toBeEnabled();await input.setInputFiles({name:'real-example.heic',mimeType:'image/heic',buffer:await fs.readFile(fixture!)});await area.locator('button:visible:enabled').filter({hasNotText:/^(Remove|Clear|Choose file)$/}).last().click();const save=page.getByRole('button',{name:'Save file',exact:true}).first();await expect(save).toBeVisible({timeout:60000});const waiting=page.waitForEvent('download');await save.click();const file=await waiting;expect(file.suggestedFilename()).toMatch(/\.jpe?g$/i);const metadata=await sharp(await fs.readFile((await file.path())!)).metadata();expect(metadata.format).toBe('jpeg');expect(metadata.width).toBeGreaterThan(100);expect(metadata.height).toBeGreaterThan(100);
});

test('HEIC batch outputs match the ZIP and changing the files clears previous results',async({page})=>{
 test.skip(!fixture,'Set HEIC_FIXTURE_PATH to a local authorized HEIC sample.');
 test.setTimeout(150000);
 const image=await fs.readFile(fixture!);
 await page.goto('/tools/heic-local?lang=en',{waitUntil:'domcontentloaded'});
 const area=page.locator('[data-tool-workbench]');
 const input=area.locator('input[type=file]').first();
 await expect(input).toBeEnabled({timeout:45000});
 await input.setInputFiles(['first.heic','second.heif'].map(name=>({name,mimeType:'image/heic',buffer:image})));
 await area.getByRole('button',{name:/^Convert batch/}).click();
 const zipButton=area.getByRole('button',{name:'Download ZIP',exact:true});
 await expect(zipButton).toBeEnabled({timeout:60000});
 const pending=page.waitForEvent('download');
 await zipButton.click();
 const zip=await JSZip.loadAsync(await fs.readFile((await (await pending).path())!));
 const names=Object.keys(zip.files);
 expect(names.some(name=>name.startsWith('first'))).toBe(true);
 expect(names.some(name=>name.startsWith('second'))).toBe(true);
 for(const name of names){
  const metadata=await sharp(await zip.file(name)!.async('nodebuffer')).metadata();
  expect(metadata.format).toBe('jpeg');
  expect(metadata.width).toBeGreaterThan(100);
 }
 await input.setInputFiles({name:'new.heic',mimeType:'image/heic',buffer:image});
 await expect(zipButton).toHaveCount(0);
 await expect(area.getByRole('button',{name:'Save file',exact:true})).toHaveCount(0);
});
