import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
function load(file,dependencies={}){const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>dependencies[name]);return exports}
const formatting=load('lib/tools/autonomous/subtitle-format.ts');
const {editTranscriptSegment,transcriptExports}=load('lib/tools/autonomous/transcript-edit.ts',{'./subtitle-format':formatting});
test('correcting recognized words updates all downloads while preserving timestamps and original text',async()=>{
 const original=[{start:1.25,end:3.5,text:'Bring the blue note book.'},{start:4,end:5.75,text:'中文 10元。'}];
 const edited=editTranscriptSegment(original,0,'Bring the blue notebook.');
 assert.equal(original[0].text,'Bring the blue note book.');
 assert.deepEqual(edited.map(({start,end})=>[start,end]),[[1.25,3.5],[4,5.75]]);
 const files=transcriptExports(edited),values=Object.fromEntries(await Promise.all(files.map(async file=>[file.name,await file.blob.text()])));
 assert.equal(files.length,3);
 assert.equal(values['lingxifield-transcript.txt'],'Bring the blue notebook.\n中文 10元。');
 assert.equal(values['lingxifield-transcript.srt'],'1\n00:00:01,250 --> 00:00:03,500\nBring the blue notebook.\n\n2\n00:00:04,000 --> 00:00:05,750\n中文 10元。');
 assert.equal(values['lingxifield-transcript.vtt'],'WEBVTT\n\n00:00:01.250 --> 00:00:03.500\nBring the blue notebook.\n\n00:00:04.000 --> 00:00:05.750\n中文 10元。');
 assert.deepEqual(transcriptExports(editTranscriptSegment([{start:0,end:1,text:'Hello'}],0,'  ')),[]);
 assert.throws(()=>editTranscriptSegment(original,-1,'bad'),/INVALID/);
 assert.throws(()=>editTranscriptSegment(original,2,'bad'),/INVALID/);
});
