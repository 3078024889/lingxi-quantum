import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {PDFDocument} from "pdf-lib";
import {expect,test} from "./export-test";

const cases=[
 ["zh","选择文件","开始检测","导出检测报告"],
 ["en","Choose files","Inspect files","Export inspection report"],
 ["ja","ファイルを選択","検査を開始","検査レポートを出力"],
 ["ko","파일 선택","검사 시작","검사 보고서 내보내기"],
 ["fr","Choisir des fichiers","Contrôler les fichiers","Exporter le rapport de contrôle"],
 ["de","Dateien auswählen","Dateien prüfen","Prüfbericht exportieren"],
 ["es","Elegir archivos","Inspeccionar archivos","Exportar informe de inspección"],
 ["pt","Escolher arquivos","Inspecionar arquivos","Exportar relatório de inspeção"],
 ["ar","اختيار الملفات","فحص الملفات","تصدير تقرير الفحص"],
] as const;

for(const [lang,query,tool] of [
 ["zh","文件去重","archaeology"],
 ["en","delivery check","inspector"],
] as const){
 test(`Originals ${lang} task search and directory anchor open the correct workspace`,async({page})=>{
  test.setTimeout(90000);
  await page.goto(`/tools?lang=${lang}&q=${encodeURIComponent(query)}`,{waitUntil:"domcontentloaded"});
  const originals=page.locator("#lingxifield-originals");
  const selected=originals.locator(`a[href^="/tools/originals/${tool}"]`);
  await expect(originals.getByRole("link")).toHaveCount(1);
  await expect(selected).toBeVisible();
  await page.goto(`/tools?lang=${lang}&q=NoSuchCollectionXYZ`,{waitUntil:"domcontentloaded"});
  await expect(originals).toHaveCount(0);
  await page.locator('a[href$="#lingxifield-originals"]').first().click();
  await expect(originals.getByRole("link")).toHaveCount(5);
  await selected.click();
  await expect(page).toHaveURL(new RegExp(`/tools/originals/${tool}(?:\\?|$)`));
  await expect(page.locator('input[type="file"]').first()).toBeEnabled({timeout:45000});
 });
}

for(const [lang,pickerLabel,runLabel,exportLabel] of cases){
 test(`Originals ${lang} directory and real PDF inspection`,async({page})=>{
  test.setTimeout(110000);
  await page.goto(`/tools?lang=${lang}`,{waitUntil:"domcontentloaded"});
  const originals=page.locator("#lingxifield-originals");
  const cards=originals.getByRole("link");
  await expect(cards).toHaveCount(5,{timeout:45000});
  await expect(page.locator("html")).toHaveAttribute("lang",lang==="zh"?"zh-CN":lang);
  await expect(cards.first()).toHaveAttribute("href",lang==="zh"?"/tools/originals/fusion":`/tools/originals/fusion?lang=${lang}`);
  for(const card of await cards.all()){
   const title=await card.locator("strong").textContent();
   const description=await card.locator("p").textContent();
   expect(title?.trim()).toBeTruthy();
   expect(description?.trim()).toBeTruthy();
   if(lang!=="zh"&&lang!=="ja")expect(title+" "+description).not.toMatch(/\p{Script=Han}/u);
  }
  await originals.locator('a[href^="/tools/originals/inspector"]').click();
  const picker=page.getByLabel(pickerLabel,{exact:true});
  await expect(picker).toBeEnabled({timeout:45000});
  const path="/tools/originals/inspector";
  const canonical=lang==="zh"?`https://lingxifield.cn${path}`:`https://lingxifield.com${path}?lang=${lang}`;
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href",canonical);
  await expect(page.locator(`link[rel="alternate"][hreflang="${lang==="zh"?"zh-CN":lang}"]`)).toHaveAttribute("href",canonical);
  await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute("href",`https://lingxifield.com${path}?lang=en`);
  const schema=await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(schema.map(text=>JSON.parse(text)).some(item=>item["@type"]==="WebApplication"&&item.url===canonical)).toBe(true);
  if(lang==="ar")await expect(picker.locator('xpath=ancestor::*[@dir="rtl"]').first()).toBeVisible();
  const pdf=await PDFDocument.create();
  pdf.addPage();
  const input=Buffer.from(await pdf.save());
  await picker.setInputFiles({name:"originals-audit.pdf",mimeType:"application/pdf",buffer:input});
  await page.getByRole("button",{name:runLabel,exact:true}).click();
  const save=page.getByRole("button",{name:exportLabel,exact:true});
  await expect(save).toBeVisible({timeout:45000});
  const pending=page.waitForEvent("download");
  await save.click();
  const download=await pending;
  const report=JSON.parse(await readFile((await download.path())!,"utf8"));
  expect(report.files[0].sha256).toBe(createHash("sha256").update(input).digest("hex"));
  expect(report.files[0].bytes).toBe(input.length);
 });
}
