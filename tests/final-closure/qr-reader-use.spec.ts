import QRCode from 'qrcode';
import sharp from 'sharp';
import {expect,test} from './export-test';

const link='https://example.com/?entry=qr';
const plain='图片二维码 🌍';

test('QR reader decodes a real image and reports when a replacement has no QR code',async({page})=>{
 test.setTimeout(120000);
 await page.goto('/tools/qr-code-reader?lang=en',{waitUntil:'domcontentloaded'});
 const area=page.locator('[data-tool-workbench]');
 const input=area.locator('input[type=file]').first();
 await expect(input).toBeEnabled({timeout:60000});
 await input.setInputFiles({name:'qr.png',mimeType:'image/png',buffer:await QRCode.toBuffer(plain,{width:260})});
 const read=area.getByRole('button',{name:'Process now',exact:true});
 await read.click();
 await expect(area.getByText(plain,{exact:true})).toBeVisible({timeout:45000});
 const blank=await sharp({create:{width:260,height:260,channels:3,background:'#eee'}}).png().toBuffer();
 await input.setInputFiles({name:'blank.png',mimeType:'image/png',buffer:blank});
 await read.click();
 await expect(area).toContainText(/no QR code|could not find a QR code/i,{timeout:45000});
 await expect(area.getByText(plain,{exact:true})).toHaveCount(0);
});

test('safe QR reader handles a mixed batch and only offers explicit review links',async({page})=>{
 test.setTimeout(120000);
 await page.context().grantPermissions(['clipboard-read','clipboard-write']);
 await page.goto('/tools/qr-safe-reader?lang=en',{waitUntil:'domcontentloaded'});
 const area=page.locator('[data-tool-workbench]');
 const input=area.locator('input[type=file]').first();
 await expect(input).toBeEnabled({timeout:60000});
 const blank=await sharp({create:{width:260,height:260,channels:3,background:'#eee'}}).png().toBuffer();
 await input.setInputFiles([
  {name:'link.png',mimeType:'image/png',buffer:await QRCode.toBuffer(link,{width:260})},
  {name:'plain.png',mimeType:'image/png',buffer:await QRCode.toBuffer(plain,{width:260})},
  {name:'blank.png',mimeType:'image/png',buffer:blank},
 ]);
 await area.getByRole('button',{name:'Read 3 images',exact:true}).click();
 const review=area.getByRole('link',{name:/Open after review/});
 await expect(review).toHaveCount(1,{timeout:45000});
 await expect(review).toHaveAttribute('href',link);
 await expect(review).toHaveAttribute('target','_blank');
 await expect(area.getByText('No QR code found',{exact:true})).toBeVisible();
 const row=area.locator('section').filter({has:page.getByText(plain,{exact:true})});
 await row.getByRole('button',{name:'Copy',exact:true}).click();
 expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe(plain);
 await expect(page).toHaveURL(/\/tools\/qr-safe-reader/);
});
