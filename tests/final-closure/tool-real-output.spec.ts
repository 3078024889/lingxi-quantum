import {test,expect,type Page} from './export-test';
import {readFile} from 'node:fs/promises';
import {PDFDocument,PDFName,PDFDict} from 'pdf-lib';
import sharp from 'sharp';

for(const [slug,input,expected] of [
 ['remove-duplicate-lines','first\r\nsecond\r\nfirst','first\nsecond'],
 ['remove-empty-lines','first\n  \nsecond\n','first\nsecond'],
 ['base64-encode-decode','汉字 🌍',Buffer.from('汉字 🌍').toString('base64')],
 ['url-encode-decode','汉字 & 🌍',encodeURIComponent('汉字 & 🌍')],
])test(`${slug} processes real Unicode input and preserves the source`,async({page})=>{
 await page.goto(`/tools/${slug}?lang=en`);
 await page.getByRole('textbox',{name:'Input text',exact:true}).fill(input);
 await page.getByRole('button',{name:'Start processing',exact:true}).click();
 await expect(page.getByRole('textbox',{name:'Result',exact:true})).toHaveValue(expected);
 await expect(page.getByRole('textbox',{name:'Input text',exact:true})).toHaveValue(input.replace(/\r\n/g,'\n'));
 if(slug.endsWith('encode-decode')){
  await page.getByRole('combobox',{name:'Direction'}).selectOption('decode');
  await page.getByRole('textbox',{name:'Input text',exact:true}).fill(expected);
  await page.getByRole('button',{name:'Start processing',exact:true}).click();
  await expect(page.getByRole('textbox',{name:'Result',exact:true})).toHaveValue(input);
 }
});

async function saveOutput(page:Page){
 const pending=page.waitForEvent('download');
 await page.getByRole('button',{name:'Save file',exact:true}).first().click();
 const download=await pending;expect(await download.failure()).toBeNull();
 const path=await download.path();expect(path).toBeTruthy();return readFile(path!);
}

test('a processed image passes directly into image-to-PDF without uploading again',async({page})=>{
 await page.goto('/tools/remove-exif?lang=en');
 const png=await sharp({create:{width:12,height:8,channels:3,background:'#55aaff'}}).png().toBuffer();
 await page.locator('main input[type=file]').first().setInputFiles({name:'handoff-pixel.png',mimeType:'image/png',buffer:png});
 await page.getByRole('button',{name:'Process now',exact:true}).click();
 await expect(page.getByRole('button',{name:'Save file',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Turn images into PDF',exact:true}).click();
 await expect(page).toHaveURL(/\/tools\/image-to-pdf/);
 await expect(page.getByRole('button',{name:'Create PDF',exact:true})).toBeEnabled();
 await expect(page.getByTestId('image-to-pdf-sort-item')).toHaveCount(1);
 await page.getByRole('button',{name:'Create PDF',exact:true}).click();
 const exported=await PDFDocument.load(await saveOutput(page));
 expect(exported.getPageCount()).toBe(1);
});

test('Image compression meets the selected size and preserves an original already below target', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/tools/compress-image?lang=en');
  const source = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 500;
    canvas.height = 400;
    const paint = canvas.getContext('2d')!;
    const pixels=paint.createImageData(canvas.width,canvas.height);
    let seed=41;
    for(let offset=0;offset<pixels.data.length;offset+=4){
      for(let channel=0;channel<3;channel++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        pixels.data[offset+channel]=seed>>>24;
      }
      pixels.data[offset+3]=255;
    }
    paint.putImageData(pixels,0,0);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  const picker=page.locator('main input[type=file]').first();
  await expect(picker).toBeEnabled({timeout:45000});
  const original=Buffer.from(source,'base64');
  expect(original.length).toBeGreaterThan(50*1024);
  await picker.setInputFiles({
    name: 'color-tile.png',
    mimeType: 'image/png',
    buffer: original,
  });
  const preset = page.getByRole('button', { name: '50 KB', exact: true });
  await preset.click();
  await expect(preset).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Process now', exact: true }).click();
  const output = await saveOutput(page);
  expect(output.byteLength).toBeLessThanOrEqual(50 * 1024);
  expect([...output.subarray(0, 3)]).toEqual([255, 216, 255]);
  const dimensions = await page.evaluate(async data => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${data}`)).blob());
    try {
      return [bitmap.width, bitmap.height];
    } finally {
      bitmap.close();
    }
  }, output.toString('base64'));
  expect(dimensions[0]).toBeGreaterThan(0);
  expect(dimensions[1]).toBeGreaterThan(0);
  // Changing export settings must not leave a downloadable file from the old run.
  await page.getByRole('button', { name: '20 KB', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save file', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Process now', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save file', exact: true })).toBeVisible();
  await page.getByRole('spinbutton', { name: 'Target size (KB)', exact: true }).fill('100');
  await expect(page.getByRole('button', { name: 'Save file', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Process now', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save file', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save file', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Process now', exact: true })).toBeDisabled();
  const tiny=await sharp({create:{width:35,height:22,channels:4,background:'#deff9080'}}).png().toBuffer();
  await picker.setInputFiles({name:'tiny.png',mimeType:'image/png',buffer:tiny});
  await page.getByRole('button',{name:'Process now',exact:true}).click();
  expect(await saveOutput(page)).toEqual(tiny);
  await expect(page.getByText('Your original already meets this size and has been preserved.')).toBeVisible();
});

test('PDF compression preserves the physical dimensions of each exported page', async ({ page }) => {
  const source = await PDFDocument.create();
  source.addPage([530, 710]).drawRectangle({ x: 40, y: 50, width: 100, height: 80 });
  source.addPage([600, 410]).drawRectangle({ x: 35, y: 60, width: 65, height: 90 });

  await page.goto('/tools/compress-pdf?lang=en');
  const upload = page.locator('main input[type=file]').first();
  await upload.setInputFiles({
    name: 'mixed-page-sizes.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(await source.save()),
  });
  await page.getByRole('button', { name: 'Process now', exact: true }).click();
  const exported = await PDFDocument.load(await saveOutput(page));
  expect(exported.getPages().map(page => page.getSize())).toEqual([
    { width: 530, height: 710 },
    { width: 600, height: 410 },
  ]);
});

test('PNG to JPG produces a downloadable image with dimensions and white transparency',async({page})=>{
 await page.goto('/tools/png-to-jpg?lang=en');
 const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=16;c.height=12;return c.toDataURL('image/png').split(',')[1]});
 await expect(page.locator('input[type=file]').first()).toBeEnabled({timeout:15000});
 await page.locator('input[type=file]').first().setInputFiles({name:'transparent.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
 await page.getByRole('button',{name:/^Convert ·/}).click();
 const output=await saveOutput(page);expect([...output.subarray(0,3)]).toEqual([255,216,255]);
 const pixels=await page.evaluate(async base64=>{const image=new Image();image.src='data:image/jpeg;base64,'+base64;await image.decode();const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d')!;ctx.drawImage(image,0,0);return {width:image.width,height:image.height,pixel:[...ctx.getImageData(8,6,1,1).data]};},output.toString('base64'));
 expect(pixels).toEqual({width:16,height:12,pixel:[255,255,255,255]});
});

test('PDF merge downloads both pages in input order with original page boxes',async({page})=>{
 const files=[];
 for(const width of [123,456]){const pdf=await PDFDocument.create();pdf.addPage([width,200]);files.push({name:`${width}.pdf`,mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())})}
 await page.goto('/tools/merge-pdf?lang=en');
 await expect(page.locator('input[type=file]').first()).toBeEnabled({timeout:15000});
 await page.locator('input[type=file]').first().setInputFiles(files);
 await page.getByRole('button',{name:'Process now',exact:true}).click();
 const pdf=await PDFDocument.load(await saveOutput(page));
 expect(pdf.getPages().map(p=>p.getWidth())).toEqual([123,456]);
 expect(pdf.getPages().map(p=>p.getHeight())).toEqual([200,200]);
});

for(const [slug,inputType,outputType] of [['jpg-to-png','image/jpeg','image/png'],['webp-to-jpg','image/webp','image/jpeg']] as const)test(`${slug} downloads a decodable image and preserves its dimensions`,async({page})=>{
 await page.goto(`/tools/${slug}?lang=en`);
 const input=await page.evaluate(type=>{const c=document.createElement('canvas');c.width=31;c.height=17;const ctx=c.getContext('2d')!;ctx.fillStyle='#e03070';ctx.fillRect(0,0,31,17);return c.toDataURL(type).split(',')[1]},inputType);
 await expect(page.locator('input[type=file]').first()).toBeEnabled({timeout:15000});
 await page.locator('input[type=file]').first().setInputFiles({name:'sample.'+(inputType==='image/jpeg'?'jpg':'webp'),mimeType:inputType,buffer:Buffer.from(input,'base64')});
 await page.getByRole('button',{name:/^Convert ·/}).click();const output=await saveOutput(page);
 if(outputType==='image/png')expect([...output.subarray(0,8)]).toEqual([137,80,78,71,13,10,26,10]);else expect([...output.subarray(0,3)]).toEqual([255,216,255]);
 const decoded=await page.evaluate(async({type,base64})=>{const image=new Image();image.src=`data:${type};base64,${base64}`;await image.decode();const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d')!;ctx.drawImage(image,0,0);return{width:image.width,height:image.height,pixel:[...ctx.getImageData(15,8,1,1).data]};},{type:outputType,base64:output.toString('base64')});
 expect(decoded.width).toBe(31);expect(decoded.height).toBe(17);expect(decoded.pixel[0]).toBeGreaterThan(200);expect(decoded.pixel[1]).toBeLessThan(80);expect(decoded.pixel[3]).toBe(255);
});

test('image to PDF preserves pixel dimensions, page aspect ratio and embeds the image',async({page})=>{
 await page.goto('/tools/image-to-pdf?lang=en');
 const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=37;c.height=23;const ctx=c.getContext('2d')!;ctx.fillStyle='red';ctx.fillRect(0,0,37,23);return c.toDataURL('image/png').split(',')[1]});
 await expect(page.locator('input[type=file]').first()).toBeEnabled({timeout:15000});
 await page.locator('input[type=file]').first().setInputFiles({name:'image.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
 // Explicit zero-margin preset preserves original pixel-sized page geometry.
 await page.getByRole('combobox',{name:'Margin',exact:true}).selectOption('none');
 await page.getByRole('button',{name:/^(Create PDF|Process now)$/}).click();
 const pdf=await PDFDocument.load(await saveOutput(page));expect(pdf.getPageCount()).toBe(1);const outputPage=pdf.getPage(0);expect(outputPage.getWidth()/outputPage.getHeight()).toBeCloseTo(37/23,8);const images=outputPage.node.Resources()!.lookup(PDFName.of('XObject'),PDFDict);expect(images.keys().length).toBeGreaterThan(0);const image=pdf.context.lookup(images.values()[0]) as any;expect(image.dict.get(PDFName.of('Width')).asNumber()).toBe(37);expect(image.dict.get(PDFName.of('Height')).asNumber()).toBe(23);
});
