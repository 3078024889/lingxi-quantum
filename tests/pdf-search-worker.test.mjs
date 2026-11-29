import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Worker} from 'node:worker_threads';
import ts from 'typescript';
const code=ts.transpileModule(readFileSync(new URL('../lib/tools/workers/pdf-search.worker.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
function search(input,timeout=1500){return new Promise((resolve,reject)=>{
 const worker=new Worker(`const {parentPort}=require('node:worker_threads');global.self={postMessage:v=>parentPort.postMessage(v)};${code};parentPort.on('message',data=>self.onmessage({data}));`,{eval:true});
 const timer=setTimeout(()=>{worker.terminate();reject(new Error('SEARCH_TIMEOUT'));},timeout);
 worker.on('message',value=>{clearTimeout(timer);worker.terminate();resolve(value)});
 worker.on('error',error=>{clearTimeout(timer);worker.terminate();reject(error)});worker.postMessage(input);
});}
test('PDF search worker returns counts and positions, including zero length matches',async()=>{
 assert.deepEqual(await search({text:'PUBLIC public',query:'public',caseSensitive:false}),{count:2,index:0});
 assert.deepEqual(await search({text:'PUBLIC public',query:'public',caseSensitive:true}),{count:1,index:7});
 assert.deepEqual(await search({text:'abc',query:'^|$',caseSensitive:false}),{count:2,index:0});
 assert.deepEqual(await search({text:'abc',query:'[',caseSensitive:false}),{error:true});
});
test('pathological regex can be terminated without blocking the caller',async()=>{
 await assert.rejects(search({text:'a'.repeat(20000)+'!',query:'(a+)+$',caseSensitive:false},200),/SEARCH_TIMEOUT/);
 assert.deepEqual(await search({text:'abc',query:'a',caseSensitive:false}),{count:1,index:0});
});
