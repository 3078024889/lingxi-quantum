import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function load(path, globals) {
 const exports={};
 const source=readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
 vm.runInNewContext(outputText,{exports,...globals});
 return exports;
}

for(const flag of ["false","true"]){
 test(`Originals page publication and server metering are independent with global ToolPass ${flag}`,async()=>{
  const process={env:{NODE_ENV:"production",NEXT_PUBLIC_LX_ORIGINALS_RELEASE:"true",NEXT_PUBLIC_TOOL_PASS_ENFORCED:flag}};
  const catalog=load("lib/tools/originals/catalog.ts",{process});
  assert.equal(catalog.ORIGINALS_PUBLISHED,true);
  assert.equal(catalog.ORIGINALS_VISIBLE,true);
  assert.equal(catalog.isOriginalsTool("unknown"),false);
  let response={status:401,body:{ok:false,error:"LOGIN_REQUIRED"}};
  const calls=[];
  const client=load("lib/tools/commerce/tool-start-client.ts",{
   process,AbortController,setTimeout,clearTimeout,
   require(name){
    if(name==="../originals/catalog")return catalog;
    if(name==="../core-workspaces")return {quotaToolSlug:slug=>slug};
    if(name==="./free-acceptance")return {isFreeLocalAcceptanceTool:()=>true,isFreeTranslationAcceptanceTool:()=>false};
    throw new Error(name);
   },
   async fetch(url,options){
    calls.push({url,tool:JSON.parse(options.body).toolSlug});
    return {status:response.status,ok:response.status===200,json:async()=>response.body};
   },
  });
  for(const [status,error] of [[401,"LOGIN_REQUIRED"],[402,"DAILY_TOOL_FREE_USED"],[503,"TOOL_PASS_BACKEND_NOT_READY"]]){
   response={status,body:{ok:false,error}};
   await assert.rejects(client.claimToolStart("originals-inspector",1,"fixture"),{code:error});
  }
  for(const kind of ["daily_free","pass"]){
   response={status:200,body:{ok:true,accessKind:kind}};
   assert.equal((await client.claimToolStart("originals-inspector",1,"fixture")).accessKind,kind);
  }
  assert.equal(calls.length,5);
  assert.ok(calls.every(call=>call.url==="/api/tools/access"&&call.tool==="originals-inspector"));
 });
}
