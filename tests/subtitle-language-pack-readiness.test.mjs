import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
function loadEngine(native){
 const cache=new Map();
 function load(file){
  if(cache.has(file))return cache.get(file);
  const exports={};cache.set(file,exports);
  vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{
   exports,AbortController,setTimeout,clearTimeout,Translator:native,
   fetch:()=>{throw Error('TEXT_UPLOAD_FORBIDDEN')},
   require:name=>{if(!name.startsWith('.'))throw Error('UNEXPECTED_DEPENDENCY');return load(path.resolve(path.dirname(file),name+'.ts'))},
  });return exports;
 }
 return load(path.resolve('lib/tools/autonomous/subtitle-local.ts'));
}
const srt='1\n00:00:01,000 --> 00:00:03,000\nHello.';
test('cancelled language-pack preparation stops promptly and releases a late translator',async()=>{
 let started,resolveCreation,destroyed=false;
 const ready=new Promise(resolve=>{started=resolve});
 const pending=new Promise(resolve=>{resolveCreation=resolve});
 const local=loadEngine({availability:async()=> 'downloadable',create:async()=>{started();return pending}});
 const controller=new AbortController(),operation=local.translateSubtitleLocal(srt,'es','en',controller.signal);
 await ready;controller.abort();await assert.rejects(operation,{name:'AbortError'});
 resolveCreation({translate:async()=> 'Hola.',destroy:()=>{destroyed=true}});
 await new Promise(resolve=>setTimeout(resolve,0));assert.equal(destroyed,true);
});
test('ready browser translation preserves cue timing and releases the translator',async()=>{
 let destroyed=false;
 const local=loadEngine({availability:async()=> 'available',create:async()=>({translate:async()=> 'Hola.',destroy:()=>{destroyed=true}})});
 assert.equal(await local.translateSubtitleLocal(srt,'es','en'),'1\n00:00:01,000 --> 00:00:03,000\nHola.\n');
 assert.equal(destroyed,true);
});
