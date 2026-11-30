import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {JSDOM} from 'jsdom';
function moduleAt(path,globals={}){const exports={};new Function('exports',...Object.keys(globals),ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,...Object.values(globals));return exports;}
const data=moduleAt('../lib/tools/shared/developer-data.ts');
const window=new JSDOM('').window;
const {formatXml}=moduleAt('../lib/tools/shared/xml-format.ts',{DOMParser:window.DOMParser,XMLSerializer:window.XMLSerializer});
test('URL parsing preserves repeated, empty and Unicode query parameters',()=>{
 const parsed=data.parseUrlParts('https://example.com:8443/a%20b?tag=one&tag=two&q=%E4%B8%AD%E6%96%87&empty=&__proto__=safe#part');
 assert.deepEqual(parsed.search.tag,['one','two']);assert.equal(parsed.search.q,'中文');assert.equal(parsed.search.empty,'');assert.equal(parsed.search.__proto__,'safe');assert.equal(parsed.pathname,'/a%20b');assert.equal(parsed.hash,'#part');assert.equal(Object.getPrototypeOf(parsed.search),Object.prototype);
});
test('XML formatting preserves text and CDATA without adding content whitespace',()=>{
 const source='<?xml version="1.0"?><root><name>中文 &amp; Ada</name><note><![CDATA[a < b]]></note><mixed>Hello <b>Ada</b> !</mixed><space xml:space="preserve"><item/> <item/></space></root>';
 const output=formatXml(source),parser=new window.DOMParser(),before=parser.parseFromString(source,'application/xml'),after=parser.parseFromString(output,'application/xml');
 for(const tag of ['name','note','mixed','space'])assert.equal(after.querySelector(tag).textContent,before.querySelector(tag).textContent);
 assert.ok(output.startsWith('<?xml version="1.0"?>'));assert.ok(output.includes('\n  <name>'));
 assert.throws(()=>formatXml('<root><item></root>'),/XML/);
});
