import type {SiaiHomeRow} from "@/components/SiaiRankingHome";
import {getSiaiSourcePreviewRows} from "./candidate-public";
import {DIRECTORY_PUBLISHERS} from "./directory-publishers";
import {DIRECTORY_FOUNDING} from "./directory-founding";
import {rankSiaiDirectoryRows} from "./capital-ranking";
import {rankBySearchVolume,readSearchVolumeSnapshot} from "@/lib/siai-search-volume.mjs";
import {getSiaiTop100Additions} from "./top-100-additions";
import {MARKET_API_PRODUCTS} from "../../lingxifield-ai-market/lib/market-api-service-catalog";
import {findPlatform} from "../../lingxifield-ai-market/lib/platform-repository";
import {researchedFact,marketProductReviewedAt} from "../../lingxifield-ai-market/lib/market-researched-facts";
import {companyPresentationFor} from "../../lingxifield-ai-market/lib/market-company-evidence";
import {questionForProduct} from "../../lingxifield-ai-market/lib/market-user-task-queries.mjs";
import {capabilityProfile} from "../../lingxifield-ai-market/lib/capability-profiles";
import {productAnswerHeadline} from "../../lingxifield-ai-market/lib/market-result-headlines";

function getCuratedRows():SiaiHomeRow[]{
 return MARKET_API_PRODUCTS.flatMap(id=>{
  const platform=findPlatform(id);
  if(!platform)return [];
  const publisher=companyPresentationFor(id,platform.company);
  const fact=researchedFact(id);
  return [{
   id:platform.id,name:platform.name,company:publisher.name,legal:publisher.legalEntity,creator:publisher.creator,
   legalScope:publisher.legalEntityScope,kind:publisher.kind,listing:publisher.listingState,
   ipoFiling:Boolean(publisher.ipoFiling),year:publisher.year,checkedAt:fact?marketProductReviewedAt(id):null,
   companySource:publisher.companySource,legalSource:publisher.legalEntitySource,
   listingSource:publisher.ipoFilingSource||publisher.listingSource,yearSource:publisher.yearSource,
   category:platform.category,about:id==="chatgpt"
    ?"OpenAI 的通用 AI 助手，使用 GPT 系列模型阅读文件、写作、搜索研究和生成图片。需要直接修改代码库、运行测试或审查改动时，可查看同属 OpenAI 的 Codex。"
    :platform.about,
   strength:[productAnswerHeadline(id),capabilityProfile(id)?.differentiator].filter(Boolean).join(" ")||platform.guide?.strengths||platform.about,
   searchTerms:questionForProduct(id),
   features:platform.features,free:fact?.free||platform.free||"—",freeSource:fact?.freeSource||null,
   price:fact?.price||platform.price||"—",priceSource:fact?.priceSource||null,
   region:fact?.region||platform.location||"—",regionSource:fact?.regionSource||null,
   payment:fact?.payments?.join(" · ")||"—",
   paymentSource:fact?.paymentSource||null,
   models:fact?.models||platform.features.slice(0,3).join(" · "),modelsSource:fact?.modelsSource||null,
   commercial:fact?.commercial||"查看官网商用条件",commercialSource:fact?.commercialSource||null,
   website:platform.website
  }];
 });
}


/** Return only the approved public catalogue; exclude private research previews. */
export function getPublishedSiaiRows():SiaiHomeRow[]{
 const rows=getCuratedRows();
 if(!rows.length||rows.length!==MARKET_API_PRODUCTS.length||new Set(rows.map(r=>r.id)).size!==rows.length){
  throw Error("SIAI_PUBLISHED_CATALOG_INCONSISTENT");
 }
 return rows;
}

/** Read-only SIAI directory data shared by 9 indexable language routes. */
export function getSiaiCatalog():{curated:SiaiHomeRow[];rows:SiaiHomeRow[]} {
 const curated=getPublishedSiaiRows();
 const curatedIds=new Set(curated.map(r=>r.id));
 // When a reviewed preview is promoted, retain the approved row and drop its old preview duplicate.
 const preview=getSiaiSourcePreviewRows().filter(r=>!curatedIds.has(r.id));
 const candidates=new Map<string,SiaiHomeRow>();
 for(const row of [...curated,...preview,...getSiaiTop100Additions()]){
  if(!candidates.has(row.id))candidates.set(row.id,row);
 }
 // The public shortlist has 100 seats; the approved service catalogue is independent.
 // Research-only previews must never silently become approved catalogue entries.
 if(!curated.length||curated.length!==MARKET_API_PRODUCTS.length||
    curatedIds.size!==curated.length||
    candidates.size<100)
  throw Error("SIAI_DIRECTORY_MISSING_OR_DUPLICATE_ROWS");
 const enriched=[...candidates.values()].map(row=>({...row,...DIRECTORY_PUBLISHERS[row.id],...DIRECTORY_FOUNDING[row.id]}));
 return {curated,rows:enriched};
}

export function getSiaiDirectoryRows():{curated:SiaiHomeRow[];rows:SiaiHomeRow[]} {
 const {curated,rows:enriched}=getSiaiCatalog();
 const snapshot=readSearchVolumeSnapshot(process.env.SIAI_SEARCH_VOLUME_SNAPSHOT);
 const rows=rankBySearchVolume(rankSiaiDirectoryRows(enriched),snapshot).slice(0,100)
  .map(row=>({...row,searchVolumeSource:row.searchRank===null?null:snapshot?.info??null}));
 return {curated,rows};
}
