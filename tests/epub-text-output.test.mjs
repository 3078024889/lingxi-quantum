import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {JSDOM} from 'jsdom';
import JSZip from 'jszip';

const require=createRequire(import.meta.url),window=new JSDOM('').window;
function moduleAt(path,dependencies={}){
 const mod={exports:{}};
 const code=ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 new Function('require','module','exports','DOMParser',code)(name=>dependencies[name]??require(name),mod,mod.exports,window.DOMParser);
 return mod.exports;
}
const archive=moduleAt('../lib/files/bounded-archive.ts');
const {readEpub}=moduleAt('../lib/files/epub-reader.ts',{'./bounded-archive':archive});
async function book(){
 const zip=new JSZip();
 zip.file('mimetype','application/epub+zip');
 zip.file('META-INF/container.xml','<container><rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>');
 zip.file('OPS/book.opf','<package><manifest><item id="second" href="two.xhtml"/><item id="first" href="one.xhtml"/></manifest><spine><itemref idref="first"/><itemref idref="second"/></spine></package>');
 zip.file('OPS/one.xhtml','<html><body><h1>第一章</h1><table><tr><th>品种</th><th>手数</th></tr><tr><td>黄金</td><td>0.01</td></tr></table><p>段落甲</p><p>段落乙</p><script>unwantedScript()</script><style>.unwanted{}</style></body></html>');
 zip.file('OPS/two.xhtml','<html><body><h2>第二章</h2><p>最后一段。</p></body></html>');
 return new Blob([await zip.generateAsync({type:'uint8array',compression:'DEFLATE'})]);
}

test('EPUB text preserves table columns and rows instead of joining unrelated values',async()=>{
 const {text}=await readEpub(await book());
 assert(text.includes('品种\t手数\n黄金\t0.01'));
 assert(!text.includes('品种手数黄金0.01'));
});

test('EPUB uses declared reading order and retains Chinese paragraphs without scripts or styles',async()=>{
 const {text,chapters}=await readEpub(await book());
 assert.equal(chapters,2);
 assert(text.indexOf('第一章')<text.indexOf('第二章'));
 assert(text.includes('段落甲\n段落乙'));
 assert(text.endsWith('最后一段。'));
 assert(!text.includes('unwanted'));
});
