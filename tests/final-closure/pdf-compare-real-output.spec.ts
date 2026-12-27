import {readFile} from "node:fs/promises";
import {PDFDocument} from "pdf-lib";
import {expect, test} from "./export-test";

test("PDF compare reports text, image-only and extra-page changes", async ({page}) => {
  test.setTimeout(120_000);
  const imageBytes = await readFile("tests/fixtures/c2pa-official/CA.jpg");
  const makePdf = async (name: string, text: string, imageX: number, extraPage = false) => {
    const doc = await PDFDocument.create();
    doc.addPage([300, 300]).drawText(text);
    const image = await doc.embedJpg(imageBytes);
    doc.addPage([300, 300]).drawImage(image, {x: imageX, y: 20, width: 90, height: 90});
    if (extraPage) doc.addPage([300, 300]);
    return {name, mimeType: "application/pdf", buffer: Buffer.from(await doc.save())};
  };
  const a = await makePdf("first.pdf", "Original amount: 100", 10);
  const b = await makePdf("second.pdf", "Revised amount: 200", 80, true);
  await page.goto("/tools/pdf-compare?lang=en");
  const workbench = page.locator("[data-tool-workbench]");
  const picker = workbench.locator('input[type="file"]').first();
  const compare = async (second: typeof a) => {
    await picker.setInputFiles([a, second]);
    await workbench.getByRole("button", {name: "Compare PDFs", exact: true}).click();
    const download = page.waitForEvent("download");
    await workbench.getByRole("button", {name: "Save file", exact: true}).click();
    return readFile((await (await download).path())!, "utf8");
  };
  const changes = await compare(b);
  expect(changes).toContain("Compared 3 pages. 3 pages differ.");
  expect(changes).toContain("## Page 2\n\nPage appearance differs.\n\n## Page 3");
  expect(changes).toContain("This page is missing from file A.");
  expect(changes).toContain("Original amount: 100");
  expect(changes).toContain("Revised amount: 200");
  await page.reload();
  expect(await compare({...a, name: "identical.pdf"})).toContain("Compared 2 pages. 0 pages differ.");
});

test("PDF comparison can be stopped during loading and restarted with the same files",async({page})=>{
 test.setTimeout(120000);
 const doc=await PDFDocument.create();
 doc.addPage().drawText("This page is retained after cancellation");
 const bytes=Buffer.from(await doc.save());
 let release:()=>void=()=>{};
 const pending=new Promise<void>(resolve=>{release=resolve;});
 await page.route("**/pdfjs/pdf.worker.min.mjs",async route=>{await pending;await route.continue().catch(()=>{});});
 try{
  await page.goto("/tools/pdf-compare?lang=en",{waitUntil:"domcontentloaded"});
  const area=page.locator("[data-tool-workbench]");
  const picker=area.locator('input[type="file"]').first();
  await expect(picker).toBeEnabled({timeout:45000});
  await picker.setInputFiles(["a.pdf","b.pdf"].map(name=>({name,mimeType:"application/pdf",buffer:bytes})));
  const compare=area.getByRole("button",{name:"Compare PDFs",exact:true});
  await compare.click();
  await area.getByRole("button",{name:"Cancel",exact:true}).click();
  release();
  await expect(area.getByText("Comparison stopped. You can start again with the same files.")).toBeVisible({timeout:40000});
  await expect(area.getByRole("button",{name:"Save file",exact:true})).toHaveCount(0);
  await compare.click();
  await expect(area.getByText("Compared 1 pages. 0 pages differ.",{exact:true})).toBeVisible({timeout:45000});
  const download=page.waitForEvent("download");
  await area.getByRole("button",{name:"Save file",exact:true}).click();
  expect(await readFile((await (await download).path())!,"utf8")).toContain("0 pages differ.");
 }finally{release();}
});
