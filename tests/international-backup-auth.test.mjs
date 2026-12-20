import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {runInNewContext} from "node:vm";
import ts from "typescript";

const source=readFileSync(new URL("../lib/sasi/request-security.ts",import.meta.url),"utf8");
const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS}});
const backup="lingxifield-international.vercel.app";
const production={VERCEL:"1",VERCEL_ENV:"production",VERCEL_PROJECT_PRODUCTION_URL:backup};

function guards(env){
 const exports={};
 runInNewContext(outputText,{exports,URL,process:{env},require:()=>({})});
 return exports;
}

function request(host,origin,site="same-origin"){
 const headers=new Headers({host,"sec-fetch-site":site});
 if(origin!==null)headers.set("origin",origin);
 return {headers,nextUrl:new URL(`https://${host}/account/auth`)};
}

test("the production backup accepts its own login and keeps unrelated mutations locked down",()=>{
 const {isSameOriginWithInternationalBackup,isSameOriginMutation}=guards(production);
 const login=request(backup,`https://${backup}`);
 assert.equal(isSameOriginWithInternationalBackup(login),true);
 assert.equal(isSameOriginMutation(login),false);
 assert.equal(isSameOriginWithInternationalBackup(request("lingxifield.com","https://lingxifield.com")),true);
});

test("the backup exception is limited to the configured production deployment",()=>{
 const login=request(backup,`https://${backup}`);
 assert.equal(guards({}).isSameOriginWithInternationalBackup(login),false);
 assert.equal(guards({...production,VERCEL_ENV:"preview"}).isSameOriginWithInternationalBackup(login),false);
 assert.equal(guards({...production,VERCEL_PROJECT_PRODUCTION_URL:"other.vercel.app"}).isSameOriginWithInternationalBackup(login),false);
 const {isSameOriginWithInternationalBackup}=guards(production);
 assert.equal(isSameOriginWithInternationalBackup(request(backup,"https://other.vercel.app","same-site")),false);
 assert.equal(isSameOriginWithInternationalBackup(request(backup,`https://${backup}`,"cross-site")),false);
 assert.equal(isSameOriginWithInternationalBackup(request(backup,null)),false);
 const legacy=request(backup,null);
 legacy.headers.set("referer",`https://${backup}/account`);
 assert.equal(isSameOriginWithInternationalBackup(legacy),true);
});
