import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const exports={};
new Function('exports',ts.transpileModule(readFileSync(new URL('../lib/tools/shared/pdf-preview-pool.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports);
const {createPdfPreviewPool}=exports;

test('24 thumbnails share one parse and cannot destroy another active render',async()=>{
 let opened=0,destroyed=0;
 const pool=createPdfPreviewPool(async()=>{opened++;return{destroy(){destroyed++}}});
 const file={},leases=Array.from({length:24},()=>pool.acquire(file));
 const documents=await Promise.all(leases.map(lease=>lease.document));
 assert.equal(opened,1);assert(documents.every(document=>document===documents[0]));
 for(const lease of leases.slice(0,23)){lease.release();lease.release()}
 await Promise.resolve();assert.equal(destroyed,0);
 leases[23].release();await Promise.resolve();assert.equal(destroyed,1);
 const next=pool.acquire(file);await next.document;assert.equal(opened,2);
 next.release();await Promise.resolve();assert.equal(destroyed,2);
});

test('release while loading waits for the document and failed loads can retry',async()=>{
 let resolve,destroyed=0;
 const pool=createPdfPreviewPool(()=>new Promise(done=>{resolve=done}));
 const lease=pool.acquire({});await Promise.resolve();lease.release();
 assert.equal(destroyed,0);resolve({destroy(){destroyed++}});
 await lease.document;await Promise.resolve();assert.equal(destroyed,1);
 let attempts=0;
 const retry=createPdfPreviewPool(async()=>{if(++attempts===1)throw Error('BAD_PDF');return{destroy(){}}});
 const file={},failed=retry.acquire(file);
 await assert.rejects(failed.document,/BAD_PDF/);failed.release();
 const recovered=retry.acquire(file);await recovered.document;recovered.release();
 assert.equal(attempts,2);
});
