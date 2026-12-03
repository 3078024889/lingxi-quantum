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
const {readOdtText}=moduleAt('../lib/files/odt-reader.ts',{'./bounded-archive':archive});
async function document(raw){
 const zip=new JSZip();zip.file('content.xml',raw);
 return new Blob([await zip.generateAsync({type:'uint8array',compression:'DEFLATE'})]);
}
const wrap=body=>`<office:document xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:t="urn:oasis:names:tc:opendocument:xmlns:text:1.0"><office:body><office:text>${body}</office:text></office:body></office:document>`;

test('ODT text keeps explicit spaces, tabs, line breaks and Unicode paragraphs',async()=>{
 const output=await readOdtText(await document(wrap('<t:h>标题 🌍</t:h><t:p>甲<t:s t:c="3"/>乙<t:tab/>0.01<t:line-break/>下一行</t:p>')));
 assert.equal(output,'标题 🌍\n甲   乙\t0.01\n下一行');
});
test('ODT malformed XML and empty content cannot produce an empty successful download',async()=>{
 await assert.rejects(readOdtText(await document('<root>')),/ODT_XML_INVALID/);
 await assert.rejects(readOdtText(await document(wrap('<t:p/>'))),/ODT_NO_TEXT/);
});
test('ODT compressed space runs are bounded before allocating repeated text',async()=>{
 await assert.rejects(readOdtText(await document(wrap('<t:p>x<t:s t:c="99999999999999999999"/></t:p>'))),/ODT_TEXT_TOO_LARGE/);
});
