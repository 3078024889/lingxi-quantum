import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PDFDocument,StandardFonts} from 'pdf-lib';
import ts from 'typescript';
const exports={};new Function('exports',ts.transpileModule(readFileSync(new URL('../lib/tools/shared/compression-result.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports);
const {smallerFileResult}=exports;
test('larger and equal encodings retain original PDF bytes, filename and editable structure',async()=>{
 const pdf=await PDFDocument.create();const font=await pdf.embedFont(StandardFonts.Helvetica);
 pdf.addPage([300,200]).drawText('Keep selectable text',{font});const bytes=await pdf.save();
 const original=new File([bytes],'source.pdf',{type:'application/pdf'});
 for(const size of [original.size,original.size+1000]){
  const chosen=smallerFileResult(original,new Blob([new Uint8Array(size)]),'compressed.pdf');
  assert.equal(chosen.retainedOriginal,true);assert.equal(chosen.name,'source.pdf');
  assert.deepEqual(new Uint8Array(await chosen.blob.arrayBuffer()),bytes);
  const reopened=await PDFDocument.load(await chosen.blob.arrayBuffer());assert.equal(reopened.getPageCount(),1);
  assert.ok(reopened.getPage(0).node.Contents());
 }
});
test('smaller valid PDF candidate is retained with its new filename',async()=>{
 const pdf=await PDFDocument.create();pdf.addPage();const bytes=await pdf.save();
 const candidate=new Blob([bytes],{type:'application/pdf'});
 const original=new File([bytes,new Uint8Array(1000)],'source.pdf',{type:'application/pdf'});
 const chosen=smallerFileResult(original,candidate,'compressed.pdf');
 assert.equal(chosen.retainedOriginal,false);assert.equal(chosen.blob,candidate);assert.equal(chosen.name,'compressed.pdf');
 assert.equal((await PDFDocument.load(await chosen.blob.arrayBuffer())).getPageCount(),1);
});
