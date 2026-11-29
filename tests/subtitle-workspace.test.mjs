import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const exports={};new Function('exports',ts.transpileModule(readFileSync(new URL('../lib/tools/shared/subtitle-workspace.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports);
const {parseSubtitleWorkspace,buildSubtitleWorkspace}=exports;
const defaults={shift:0,scale:1,fromFps:0,toFps:0,trimLines:true};
test('subtitle exports preserve every cue and Chinese text, trim lines, and shift all formats consistently',()=>{
 const source='1\r\n00:00:01,000 --> 00:00:02,500\r\n  Hello 灵犀场  \r\n\r\n2\r\n00:00:03,000 --> 00:00:04,000\r\nSecond line';
 const output=buildSubtitleWorkspace(source,{...defaults,shift:500});
 assert.equal(output.count,2);
 assert.equal(output.srt,'1\n00:00:01,500 --> 00:00:03,000\nHello 灵犀场\n\n2\n00:00:03,500 --> 00:00:04,500\nSecond line');
 assert.equal(output.txt,'Hello 灵犀场\nSecond line');
 assert.equal(output.vtt,'WEBVTT\n\n00:00:01.500 --> 00:00:03.000\nHello 灵犀场\n\n00:00:03.500 --> 00:00:04.500\nSecond line');
 assert.equal(parseSubtitleWorkspace(output.vtt).length,2);
});
test('minute and hour boundaries round without producing invalid 60-second fields',()=>{
 const output=buildSubtitleWorkspace('1\n00:00:59,999 --> 00:59:59,999\nBoundary',{...defaults,shift:.5});
 assert.match(output.srt,/00:01:00,000 --> 01:00:00,000/);
 assert.equal(parseSubtitleWorkspace(output.srt).length,1);
});
test('malformed cues fail the whole job rather than silently disappearing',()=>{
 for(const broken of ['broken block','2\n00:00:99,000 --> 00:02:00,000\nBad time','2\n00:00:05,000 --> 00:00:04,000\nBackwards']){
  assert.throws(()=>buildSubtitleWorkspace('1\n00:00:01,000 --> 00:00:02,000\nKeep me\n\n'+broken,defaults),/INVALID_SUBTITLE/);
 }
 for(const options of [{scale:NaN},{scale:0},{fromFps:24,toFps:0},{shift:Infinity}])assert.throws(()=>buildSubtitleWorkspace('1\n00:00:01,000 --> 00:00:02,000\nHello',{...defaults,...options}),/INVALID_SUBTITLE_OPTIONS/);
});
test('VTT positioning survives VTT export, metadata is skipped and frame conversion retains cue text',()=>{
 const raw='\uFEFFWEBVTT\n\nNOTE source note\nDo not display\n\ncue-1\n00:01.000 --> 00:02.000 align:start position:20%\n字幕';
 const output=buildSubtitleWorkspace(raw,{...defaults,fromFps:24,toFps:25});
 assert.equal(output.count,1);assert.equal(output.txt,'字幕');
 assert.match(output.vtt,/00:00:00.960 --> 00:00:01.920 align:start position:20%/);
});
