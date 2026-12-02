import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const source=readFileSync(new URL('../lib/tools/shared/download.ts',import.meta.url),'utf8');
const body=source.slice(source.indexOf('export async function downloadBlob('),source.indexOf('\nconst urlFiles='));
function setup(granted,authorize){
 const events=[],exports={};
 const anchor={click:()=>events.push('click'),remove:()=>events.push('remove')};
 vm.runInNewContext(ts.transpileModule(body,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{
  exports,location:{pathname:'/tools/svg-to-png'},trackToolEvent:()=>{},
  isExportAccessGranted:()=>granted,ensureToolExportAccess:authorize,
  deliveryFile:()=>({name:'result.png'}),URL:{createObjectURL:()=>{events.push('url');return 'blob:test'},revokeObjectURL:()=>{}},
  document:{createElement:()=>anchor,body:{appendChild:()=>events.push('append')}},setTimeout:()=>{}
 });return {events,download:exports.downloadBlob};
}
test('authorized local output starts download synchronously in the save click',async()=>{
 const {events,download}=setup(true,()=>{throw Error('unexpected authorization')});
 const pending=download({},'result.png');assert.ok(events.includes('click'));await pending;
});
test('a download waits for authorization and is never started after denial',async()=>{
 let allow;const gate=new Promise(resolve=>{allow=resolve});
 const allowed=setup(false,()=>gate);const pending=allowed.download({},'result.png');
 assert.deepEqual(allowed.events,[]);allow();await pending;assert.ok(allowed.events.includes('click'));
 const denied=setup(false,async()=>{throw Error('EXPORT_CANCELLED')});
 await assert.rejects(denied.download({},'result.png'),/EXPORT_CANCELLED/);assert.deepEqual(denied.events,[]);
});
