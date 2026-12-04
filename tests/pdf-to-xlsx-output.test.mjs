import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import ExcelJS from 'exceljs';

const require=createRequire(import.meta.url);
const source=readFileSync(new URL('../lib/tools/shared/pdf-to-xlsx.ts',import.meta.url),'utf8');
const {outputText}=ts.transpileModule(source,{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true},
});
const module={exports:{}};
new Function('require','module','exports',outputText)(require,module,module.exports);
const {positionedTextPagesToXlsx}=module.exports;
const token=text=>({text,x:30,y:60,width:45,height:12});

test('one readable text item exports to a valid workbook with a finite confidence score',async()=>{
  const result=await positionedTextPagesToXlsx('label.pdf',[{tokens:[token('Order 123')]}]);
  const workbook=new ExcelJS.Workbook();
  await workbook.xlsx.load(await result.blob.arrayBuffer());
  assert.equal(result.name,'label.xlsx');
  assert.equal(result.hasTables,false);
  assert.equal(result.tableRows,0);
  assert.equal(result.textLines,1);
  assert.equal(result.confidence,0);
  assert.equal(workbook.getWorksheet('Extracted Text').getCell('B2').value,'Order 123');
});

test('table row count excludes the separate source text worksheet',async()=>{
  const expected=[['Product','Units','Total'],['Notebook','3','24.00'],['Pencil','12','18.00'],['Marker','5','20.00']];
  const tokens=expected.flatMap((row,rowIndex)=>row.map((text,columnIndex)=>({
    ...token(text),x:40+130*columnIndex,y:250-30*rowIndex,
  })));
  const result=await positionedTextPagesToXlsx('table.pdf',[{tokens}]);
  const workbook=new ExcelJS.Workbook();
  await workbook.xlsx.load(await result.blob.arrayBuffer());
  assert.equal(result.tableRows,4);
  assert.equal(result.textLines,4);
  assert.deepEqual(workbook.getWorksheet('Page 1').getSheetValues().slice(1).map(row=>row.slice(1)),expected);
});

test('whitespace-only OCR tokens cannot produce a headings-only workbook',async()=>{
  await assert.rejects(positionedTextPagesToXlsx('blank.pdf',[{tokens:[token(' '),token('\t')]}]),/PDF_TABLE_TEXT_NOT_FOUND/);
});
