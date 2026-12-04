import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import JSZip from 'jszip';
import {JSDOM} from 'jsdom';

const require=createRequire(import.meta.url);
const {DOMParser}=new JSDOM('').window;
function load(file, dependencies={}) {
  const module={exports:{}};
  const {outputText}=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true},
  });
  new Function('require','module','exports','DOMParser',outputText)(
    name=>dependencies[name]??require(name),module,module.exports,DOMParser,
  );
  return module.exports;
}
const archive=load('../lib/files/bounded-archive.ts');
const {pptxToText}=load('../lib/tools/shared/pptx-text.ts',{'@/lib/files/bounded-archive':archive});

async function slides(...bodies) {
  const zip=new JSZip();
  bodies.forEach((body,index)=>zip.file(`ppt/slides/slide${index+1}.xml`,`<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:d="http://schemas.openxmlformats.org/drawingml/2006/main">${body}</p:sld>`));
  return new File([await zip.generateAsync({type:'uint8array'})],'sample.pptx');
}

test('PPTX extraction keeps the order and spacing of formatted runs and line breaks',async()=>{
  const input=await slides('<d:p><d:r><d:t xml:space="preserve">Sales </d:t></d:r><d:r><d:t>&amp; costs</d:t></d:r><d:br/><d:fld><d:t>2</d:t></d:fld></d:p>','<d:p><d:r><d:t>第 2 页</d:t></d:r></d:p>');
  const output=await pptxToText(input);
  assert.equal(output.name,'sample.txt');
  assert.equal(await output.blob.text(),'# Slide 1\nSales & costs\n2\n\n# Slide 2\n第 2 页');
});

test('empty and malformed slides produce distinct errors instead of a headings-only file',async()=>{
  await assert.rejects(pptxToText(await slides('<d:p/>')),/PPTX_NO_TEXT/);
  await assert.rejects(pptxToText(await slides('<d:p>')),/PPTX_XML_INVALID/);
});
