import assert from "node:assert/strict";
import test from "node:test";
import {rankSiaiDirectoryRows} from "../app/siai/capital-ranking.ts";
import {filterMarketRows,DEFAULT_MARKET_ORDER} from "../lib/siai-home-facets.ts";
import {PRODUCT_FACTS} from "../app/siai/top-100-public-facts.ts";

test("listed issuers precede registered capital, with currency normalization and shared issuer ranks",()=>{
 const ids=["unverified","deepseek","minimax-api","claude","apple-intelligence","photoroom","qwen",
  "tencent-hunyuan","github-copilot","microsoft-copilot","veed"];
 const rows=ids.map(id=>({id,kind:"company",listing:"unconfirmed",name:id,category:"*",features:[],about:"",strength:"",models:"",region:"",payment:""}));
 const ranked=rankSiaiDirectoryRows(rows);
 assert.deepEqual(ranked.map(row=>row.id),[
  "apple-intelligence","github-copilot","microsoft-copilot","claude","tencent-hunyuan","qwen",
  "minimax-api","photoroom","deepseek","veed","unverified",
 ]);
 assert.equal(ranked[1].capitalRank,ranked[2].capitalRank);
 assert.equal(ranked.at(-1).capitalRank,null);
 assert.equal(ranked[3].listing,"listed_company");
 const selected=filterMarketRows(ranked,{query:"deepseek",category:"*",task:"all",payment:"any",evidence:"all",sort:DEFAULT_MARKET_ORDER});
 assert.deepEqual(selected.map(row=>row.capitalRank),[ranked.find(row=>row.id==="deepseek").capitalRank]);
});

test("verified entries in the reported rows carry bilingual facts and sources",()=>{
 for(const id of ["ai21-studio","amazon-bedrock","captions","cerebras-inference","cohere-model-api","ibm-watsonx-ai","veed","writer","you-com"]){
  const facts=PRODUCT_FACTS[id];
  assert.ok(facts.filter(Boolean).length>=5,id);
  assert.ok(facts.filter(Boolean).filter(fact=>fact[2]?.startsWith("https://")).length>=3,id);
 }
});
