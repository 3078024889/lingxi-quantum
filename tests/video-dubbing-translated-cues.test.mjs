import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import ts from "typescript";

test("dubbing translates every subtitle cue and keeps its original time",async()=>{
 const source=readFileSync(new URL("../components/tools/VideoDubbingWorkbench.tsx",import.meta.url),"utf8");
 const start=source.indexOf(" async function run("),end=source.indexOf("\n return <div",start);
 assert(start>=0&&end>start);
 const subtitles={};vm.runInNewContext(ts.transpileModule(readFileSync(new URL("../lib/tools/shared/subtitle-document.ts",import.meta.url),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:subtitles});
 const outputs=[],spoken=[],muxed=[];
 const srt="1\n00:00:01,000 --> 00:00:02,500\n你好。\n\n2\n00:00:04,000 --> 00:00:06,000\n谢谢。";
 const runtime={Blob,Map,Array,Date,Error,lang:"en",source:"zh",target:"en",sourceSubtitle:"",files:[{name:"speech.mp4"}],
  setBusy(){},setError(){},setOutputs(){},setSubtitles:items=>outputs.push(...items),setStage(){},
  transcribeLocal:async()=>({text:"你好。 谢谢。",segments:[]}),toSrt:()=>srt,
  createLocalTranslator:async()=>({destroy(){}}),
  translateWithGlossary:async(_engine,text)=>({"你好。":"Hello world.","谢谢。":"Thank you."}[text]),
  synthesizeLocal:async(text,lang)=>{spoken.push({text,lang});return new Blob(["voice"],{type:"audio/wav"})},
  isLikelyVideoMediaFile:()=>true,
  localMediaDuration:async()=>7.5,
  muxTranslatedVideo:async input=>{muxed.push(input);return new Blob(["mp4"],{type:"video/mp4"})},
  subtitleBlocks:subtitles.subtitleBlocks,rebuildSubtitles:subtitles.rebuildSubtitles};
 vm.runInNewContext(ts.transpileModule(source.slice(start,end)+"\n globalThis.run=run;",{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText,runtime);
 await runtime.run();
 const translatedSrt="1\n00:00:01,000 --> 00:00:02,500\nHello world.\n\n2\n00:00:04,000 --> 00:00:06,000\nThank you.\n";
 assert.equal(outputs.length,1);
 assert.equal(await outputs[0].blob.text(),translatedSrt);
 assert.equal(spoken.length,1);
 assert.equal(spoken[0].text,"Hello world.\nThank you.");
 assert.equal(spoken[0].lang,"en");
 assert.equal(muxed.length,1);
 assert.equal(muxed[0].subtitles,translatedSrt);
 assert.equal(muxed[0].duration,7.5);
 assert.equal(muxed[0].dubbedAudio.type,"audio/wav");
});
