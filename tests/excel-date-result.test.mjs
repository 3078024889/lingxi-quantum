import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
function load(path){const exports={};new Function('exports',ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports);return exports;}
const {excelSerialToDate}=load('../lib/tools/shared/excel-date.ts');
const {resultDetailLabel}=load('../lib/tools/result-details.ts');
test('Excel date systems match known dates and preserve fractions',()=>{
 for(const [serial,system,iso] of [[1,false,'1900-01-01T00:00:00.000Z'],[59,false,'1900-02-28T00:00:00.000Z'],[61,false,'1900-03-01T00:00:00.000Z'],[45292,false,'2024-01-01T00:00:00.000Z'],[45292.5,false,'2024-01-01T12:00:00.000Z'],[0,true,'1904-01-01T00:00:00.000Z'],[43830,true,'2024-01-01T00:00:00.000Z']])assert.equal(excelSerialToDate(serial,system)?.toISOString(),iso);
 for(const serial of [60,60.5,NaN,Infinity,1e30])assert.equal(excelSerialToDate(serial,false),null);
});
test('date result fields have public labels while internal identifiers remain hidden',()=>{
 for(const key of ['ISO','local','relative','unixSec','unixMs','unixUs','unixNs'])assert.ok(resultDetailLabel(key,'zh'));
 assert.equal(resultDetailLabel('internal_debug_trace','zh'),null);
});
