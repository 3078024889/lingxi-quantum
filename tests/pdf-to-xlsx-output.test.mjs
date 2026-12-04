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
  assert.equal(result.confidence,0);
  assert.equal(workbook.getWorksheet('Extracted Text').getCell('B2').value,'Order 123');
});

test('whitespace-only OCR tokens cannot produce a headings-only workbook',async()=>{
  await assert.rejects(positionedTextPagesToXlsx('blank.pdf',[{tokens:[token(' '),token('\t')]}]),/PDF_TABLE_TEXT_NOT_FOUND/);
});
