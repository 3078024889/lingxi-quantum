import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const exports={};
new Function('exports',ts.transpileModule(readFileSync(new URL('../lib/tools/shared/text-result-preview.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports);
const {readTextResultPreview,TEXT_PREVIEW_BYTES}=exports;
test('preview retains literal markup, Chinese, tabs and subtitle line breaks without changing the file',async()=>{
 const text='<script>alert(1)</script>\n黄金   0.01\tUSD\n你好 🌍';const blob=new Blob([text]);
 assert.deepEqual(await readTextResultPreview(blob,'result.TXT'),{text,truncated:false});
 assert.equal(await blob.text(),text);
 assert.equal(await readTextResultPreview(blob,'file.pdf'),null);
});
test('preview reads only a bounded prefix and omits incomplete UTF-8 at the cutoff',async()=>{
 const prefix='a'.repeat(TEXT_PREVIEW_BYTES-1),blob=new Blob([prefix+'你好']);let read=0;
 const bounded={size:blob.size,slice(start,end){read=end-start;return blob.slice(start,end)}};
 const result=await readTextResultPreview(bounded,'large.csv');
 assert.equal(read,TEXT_PREVIEW_BYTES);assert.equal(result.truncated,true);
 assert.equal(result.text,prefix);assert.equal(result.text.includes('\ufffd'),false);
 assert.equal(await blob.text(),prefix+'你好');
});
