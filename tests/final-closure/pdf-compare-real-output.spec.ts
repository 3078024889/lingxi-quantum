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
