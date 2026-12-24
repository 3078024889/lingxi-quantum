import assert from "node:assert/strict";
import test from "node:test";
import {rankSiaiDirectoryRows} from "../app/siai/capital-ranking.ts";
import {filterMarketRows,DEFAULT_MARKET_ORDER} from "../lib/siai-home-facets.ts";
import {PRODUCT_FACTS,PUBLISHER_FACTS} from "../app/siai/top-100-public-facts.ts";

test("listed issuers precede registered capital, with currency normalization and shared issuer ranks",()=>{
 const ids=["unverified","deepseek","minimax-api","claude","apple-intelligence","photoroom","qwen",
  "tencent-hunyuan","github-copilot","microsoft-copilot","veed","anthropic-sdk-python"];
 const rows=ids.map(id=>({id,kind:"company",listing:"unconfirmed",name:id,category:"*",features:[],about:"",strength:"",models:"",region:"",payment:""}));
 const ranked=rankSiaiDirectoryRows(rows);
 assert.deepEqual(ranked.map(row=>row.id),[
  "apple-intelligence","github-copilot","microsoft-copilot","claude","anthropic-sdk-python","tencent-hunyuan","qwen",
  "minimax-api","photoroom","deepseek","veed","unverified",
 ]);
 assert.equal(ranked[1].capitalRank,ranked[2].capitalRank);
 assert.equal(ranked.at(-1).capitalRank,null);
 assert.equal(ranked[3].listing,"listed_company");
 assert.equal(ranked[4].listing,"listed_company");
 assert.equal(ranked[3].capitalRank,ranked[4].capitalRank);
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

test("all six product facts are sourced for the Top 100 additions, including the follow-up rows",()=>{
 for(const [id,facts] of Object.entries(PRODUCT_FACTS)){
  assert.equal(facts.filter(Boolean).length,6,id);
 }
 for(const id of ["pinecone","weaviate","zilliz-cloud","vercel-ai-gateway","kagi-assistant","jasper","databricks-foundation-model-apis","cohere-model-api","stability-ai-developer-platform","sambanova-cloud","ai21-studio","jina-embeddings"]){
  assert.ok(PUBLISHER_FACTS[id]?.legal,id);
  assert.match(PUBLISHER_FACTS[id].source,/^https:/);
 }
 const [jina,n8n]=rankSiaiDirectoryRows([
  {id:"n8n",kind:"company",listing:"unconfirmed"},
  {id:"jina-embeddings",kind:"company",listing:"unconfirmed"},
 ]);
 assert.equal(jina.capital.entity,"Elastic N.V.");
 assert.equal(jina.listing,"listed_parent");
 assert.equal(n8n.capital.amount,51084);
});

test("private frontier-lab valuation ranks ChatGPT in the front tier, labelled not listed",()=>{
 const rows=["unverified","deepseek","chatgpt","openai-python","claude","meta-ai"].map(id=>({id,kind:"company",listing:"unconfirmed",name:id,category:"*",features:[],about:"",strength:"",models:"",region:"",payment:""}));
 const ranked=rankSiaiDirectoryRows(rows);
 assert.deepEqual(ranked.map(row=>row.id),["meta-ai","claude","chatgpt","openai-python","deepseek","unverified"]);
 const chatgpt=ranked.find(row=>row.id==="chatgpt");
 assert.equal(chatgpt.capital.metric,"privateValuation");
 assert.equal(chatgpt.capital.amount,1.25e12);
 assert.equal(chatgpt.capitalRank,ranked.find(row=>row.id==="openai-python").capitalRank);
 assert.notEqual(chatgpt.listing,"listed_company");
});
