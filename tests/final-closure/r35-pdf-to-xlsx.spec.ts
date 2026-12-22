import{test,expect}from"./export-test";
import{PDFDocument,StandardFonts}from"pdf-lib";
import ExcelJS from"exceljs";

async function tablePdf(){
 const pdf=await PDFDocument.create(),page=pdf.addPage([500,700]),font=await pdf.embedFont(StandardFonts.Helvetica);
 const rows=[["Name","Qty","Price"],["Apple","2","3.50"],["Pear","4","2.00"]];
 const xs=[55,245,350];let y=625;
 for(const row of rows){for(let i=0;i<row.length;i++)page.drawText(row[i],{x:xs[i],y,size:12,font});y-=28}
 return Buffer.from(await pdf.save());
}
async function imageOnlyPdf(browserPage:import('playwright').Page){
 const png=await browserPage.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=660;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#fff';ctx.fillRect(0,0,1200,660);
  ctx.fillStyle='#000';ctx.font='52px Arial';
  const rows=[['Item','Count','Amount'],['Apple','12','350'],['Pear','24','200']];
  for(const [row,cells] of rows.entries())for(const [column,cell] of cells.entries())ctx.fillText(cell,[100,490,840][column],155+row*150);
  return canvas.toDataURL('image/png').split(',')[1];
 });
 const pdf=await PDFDocument.create(),page=pdf.addPage([500,700]);
 page.drawImage(await pdf.embedPng(Buffer.from(png,'base64')),{x:20,y:350,width:460,height:253});
 return Buffer.from(await pdf.save());
}
async function paragraphPdf(){
 const pdf=await PDFDocument.create(),page=pdf.addPage([500,700]),font=await pdf.embedFont(StandardFonts.Helvetica);
 const lines=["This is a normal paragraph, not a table.","It has several lines of prose with no repeated columns.","The converter should not invent spreadsheet structure."];
 let y=620;for(const line of lines){page.drawText(line,{x:55,y,size:12,font});y-=26}
 return Buffer.from(await pdf.save());
}

test("PDF to Excel exports a real editable XLSX from positioned table text",async({page})=>{
 await page.goto("/tools/pdf-to-xlsx?lang=en");
 await expect(page.locator('input[type="file"]').first()).toBeEnabled({timeout:15000});
 await page.locator('input[type="file"]').first().setInputFiles({name:"invoice.pdf",mimeType:"application/pdf",buffer:await tablePdf()});
 await page.getByRole("button",{name:"Process now"}).click();
 await expect(page.getByText("invoice.xlsx")).toBeVisible({timeout:30000});
 const downloadPromise=page.waitForEvent("download");
 await page.getByRole("button",{name:/Save/}).click();
 const download=await downloadPromise,path=await download.path();expect(path).not.toBeNull();
 const workbook=new ExcelJS.Workbook();await workbook.xlsx.readFile(path!);
 const sheet=workbook.getWorksheet("Page 1");expect(sheet).toBeTruthy();
 const values:string[]=[];
 sheet!.eachRow(row=>row.eachCell(cell=>values.push(String(cell.value??""))));
 expect(values).toEqual(expect.arrayContaining(["Name","Qty","Price","Apple","2","3.50","Pear","4","2.00"]));
});

test("image-only PDF continues to OCR and delivers an editable Excel table",async({page})=>{
 test.setTimeout(240000);
 await page.goto("/tools/pdf-to-xlsx?lang=en");
 const input=await imageOnlyPdf(page);
 await expect(page.locator('input[type="file"]').first()).toBeEnabled({timeout:15000});
 await page.locator('input[type="file"]').first().setInputFiles({name:"scan.pdf",mimeType:"application/pdf",buffer:input});
 await expect(page.getByText(/^scan\.pdf ·/)).toBeVisible({timeout:30000});
 await page.getByRole("button",{name:"Process now"}).click();
 await expect(page.getByText("This PDF has no extractable text table. It may be a scanned or image-based PDF.")).toBeVisible({timeout:30000});
 await expect(page.getByText("Run PDF OCR first, then export the recognized table to Excel.")).toBeVisible();
 await page.getByRole("button",{name:"Continue with PDF OCR"}).click();
 await expect(page).toHaveURL(/\/tools\/pdf-ocr/,{timeout:45000});
 await expect(page.getByText("This scanned PDF was continued from PDF to Excel.",{exact:false})).toBeVisible({timeout:30000});
 await expect(page.getByText(/^scan\.pdf ·/)).toBeVisible();
 const area=page.locator('[data-tool-workbench]');
 await area.locator('select').selectOption('eng');
 await area.getByRole('button',{name:'Recognize page 1 free',exact:true}).click();
 const save=area.getByRole('button',{name:'Save file',exact:true}).first();
 await expect(save).toBeVisible({timeout:135000});
 const pending=page.waitForEvent('download');
 await save.click();
 const file=await pending;
 expect(file.suggestedFilename()).toMatch(/\.xlsx$/);
 const workbook=new ExcelJS.Workbook();
 await workbook.xlsx.readFile((await file.path())!);
 const values:string[]=[];
 workbook.getWorksheet('Page 1')!.eachRow(row=>row.eachCell(cell=>values.push(String(cell.value??''))));
 expect(values).toEqual(expect.arrayContaining(['Item','Count','Amount','Apple','12','350','Pear','24','200']));
});

test("text-heavy PDF preserves readable text in an Excel worksheet instead of losing the document",async({page})=>{
 await page.goto("/tools/pdf-to-xlsx?lang=en");
 await expect(page.locator('input[type="file"]').first()).toBeEnabled({timeout:15000});
 await page.locator('input[type="file"]').first().setInputFiles({name:"article.pdf",mimeType:"application/pdf",buffer:await paragraphPdf()});
 await page.getByRole("button",{name:"Process now"}).click();
 await expect(page.getByText("article.xlsx")).toBeVisible({timeout:30000});
 const downloadPromise=page.waitForEvent("download");
 await page.getByRole("button",{name:/Save/}).click();
 const download=await downloadPromise,path=await download.path();expect(path).not.toBeNull();
 const workbook=new ExcelJS.Workbook();await workbook.xlsx.readFile(path!);
 const sheet=workbook.getWorksheet("Extracted Text");expect(sheet).toBeTruthy();
 const values:string[]=[];sheet!.eachRow(row=>row.eachCell(cell=>values.push(String(cell.value??""))));
 expect(values).toEqual(expect.arrayContaining(["This is a normal paragraph, not a table.","It has several lines of prose with no repeated columns.","The converter should not invent spreadsheet structure."]));
});
