import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';

function reader(){
 const cache=new Map();
 function load(name){
  if(cache.has(name))return cache.get(name);
  const exports={};cache.set(name,exports);
  const source=readFileSync(new URL('../lib/tools/shared/'+name+'.ts',import.meta.url),'utf8');
  const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  runInNewContext(code,{exports,Blob,TextDecoder,Map,AbortController,require:key=>{
   if(key==='./subtitle-document')return load('subtitle-document');
   // PDF and archive dependencies are unused in these text-format cases.
   if(['@/lib/files/bounded-archive','pdf-lib','@/lib/tools/pdf-render-client'].includes(key))return {};
   throw Error('Unexpected dependency '+key);
  },fetch:()=>{throw Error('Text must stay on device')}});
  return exports;
 }
 return load('document-translation').prepareTranslationDocument;
}
const signal=()=>new AbortController().signal;
const file=(text,name)=>new File([text],name,{type:'text/plain'});

test('ordinary TXT lines beginning with a clock or WEBVTT remain translatable and retain newlines',async()=>{
 const original='12:30 开始会议\r\nWEBVTT is a file format\r\n';
 const doc=await reader()(file(original,'notes.txt'),signal());
 assert.equal(doc.segments.length,2);
 const result=await doc.finish(new Map(doc.segments.map(s=>[s.id,s.text])),'layout',signal());
 assert.equal(await result.text(),original);
});

test('document translation preserves VTT metadata, cue names, settings and timestamps',async()=>{
 const original='WEBVTT\n\nNOTE Do not translate this note\n\nSTYLE\n::cue { color: red; }\n\nchapter-a\n00:01.000 --> 00:02.000 align:start\n你好。\n';
 const doc=await reader()(file(original,'captions.vtt'),signal());
 assert.equal(doc.segments.length,1);assert.equal(doc.segments[0].text,'你好。');
 const result=await doc.finish(new Map([[doc.segments[0].id,'Hello.']]),'layout',signal());
 assert.equal(await result.text(),original.replace('你好。','Hello.'));
 assert.match(result.type,/^text\/vtt/);
});

test('SRT numeric dialogue and cue IDs survive while only speech is translated',async()=>{
 const original='12\n00:00:01,000 --> 00:00:02,000\n123\n\n13\n00:00:03,000 --> 00:00:04,000\n第二句。\n';
 const doc=await reader()(file(original,'captions.srt'),signal());
 assert.equal(doc.segments.length,1);
 const result=await doc.finish(new Map([[doc.segments[0].id,'Second sentence.']]),'layout',signal());
 assert.equal(await result.text(),original.replace('第二句。','Second sentence.'));
});

test('damaged subtitle styling and missing translations cannot produce a downloadable result',async()=>{
 const doc=await reader()(file('1\n00:00:01,000 --> 00:00:02,000\n<b>你好</b>\n','captions.srt'),signal());
 await assert.rejects(doc.finish(new Map([[doc.segments[0].id,'Hello']]),'layout',signal()),/SUBTITLE_MARKUP_CHANGED/);
 await assert.rejects(doc.finish(new Map(),'layout',signal()),/TRANSLATION_INCOMPLETE/);
});
