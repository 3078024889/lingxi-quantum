import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import ts from "typescript";

test("subtitle language-pack failure stays local and leaves the page ready to retry",async()=>{
 const code=readFileSync(new URL("../components/tools/SubtitleTranslateWorkbench.tsx",import.meta.url),"utf8");
 const start=code.indexOf(" async function run()"),end=code.indexOf(" async function exportPaid()",start);
 assert(start>=0&&end>start);
 let output="stale result",onlineCalls=0,error="",busy=false,localCalls=0;
 const runtime={AbortController,Error,files:[{name:"sample.srt",text:async()=>"source subtitle"}],busy:false,source:"en",target:"es",
 active:{current:null},c:["","","failed","login"],setBusy:value=>{busy=value},setError:value=>{error=value},setOut:value=>{output=value},setNeedsLogin(){},setCharCount(){},setName(){},
 translateSubtitleLocal:async()=>{localCalls++;throw Error("LOCAL_LANGUAGE_PACK_NOT_READY")},
 translateSubtitleOnline:async()=>{onlineCalls++;throw Error("TEXT_UPLOAD_FORBIDDEN")},fetch:()=>{onlineCalls++;throw Error("TEXT_UPLOAD_FORBIDDEN")}};
 vm.runInNewContext(ts.transpileModule(code.slice(start,end)+"\n globalThis.run=run;",{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText,runtime);
 await runtime.run();
 assert.equal(output,"");assert.equal(error,"failed");assert.equal(onlineCalls,0);assert.equal(busy,false);assert.equal(runtime.active.current,null);
 runtime.translateSubtitleLocal=async()=>{localCalls++;return "translated subtitle"};
 await runtime.run();assert.equal(output,"translated subtitle");assert.equal(error,"");assert.equal(localCalls,2);assert.equal(onlineCalls,0);assert.equal(busy,false);
});
