import type {SiaiHomeRow} from "@/components/SiaiRankingHome";
import type {SiaiCapitalFact} from "@/lib/siai-capital";

export const MARKET_CAP_DATE = "2026-12-11";
type Listing = readonly [
 ticker:string, entity:string, amount:number, currency:"USD"|"HKD", quotePath:string,
 direct:readonly string[], parent:readonly string[], relationshipSource?:string,
];

// Market capitalizations at the local trading close, in units of the quoted currency.
const listings:readonly Listing[] = [
 ["AAPL","Apple Inc.",4.92e12,"USD","stocks/aapl",[],["apple-intelligence"]],
 ["GOOGL","Alphabet Inc.",3.31e12,"USD","stocks/googl",[],["gemini"]],
 ["MSFT","Microsoft Corporation",3.27e12,"USD","stocks/msft",["microsoft-copilot"],["github-copilot"]],
 ["NVDA","NVIDIA Corporation",3.07e12,"USD","stocks/nvda",[],["nvidia-nim"]],
 ["AMZN","Amazon.com, Inc.",2.73e12,"USD","stocks/amzn",[],["amazon-bedrock"]],
 ["SPCX","Space Exploration Technologies Corp.",1.97e12,"USD","stocks/spcx",[],["grok","cursor"],"https://www.sec.gov/Archives/edgar/data/1181412/000162828026066880/R29.htm"],
 ["META","Meta Platforms, Inc.",1.76e12,"USD","stocks/meta",[],["meta-ai"]],
 ["ANT","Anthropic, PBC",1.66e12,"USD","stocks/ant",["claude","anthropic-sdk-python"],[],"https://www.anthropic.com/news/ipo-close"],
 ["0700","Tencent Holdings Limited",3.12e12,"HKD","quote/hkg/0700",[],["tencent-hunyuan"]],
 ["ORCL","Oracle Corporation",302.98e9,"USD","stocks/orcl",[],["oracle-oci-generative-ai"]],
 ["IBM","International Business Machines Corporation",260.19e9,"USD","stocks/ibm",[],["ibm-watsonx-ai"]],
 ["SAP","SAP SE",228.10e9,"USD","stocks/sap",[],["sap-joule"]],
 ["BABA","Alibaba Group Holding Limited",216.80e9,"USD","stocks/baba",[],["qwen"]],
 ["CRM","Salesforce, Inc.",130.98e9,"USD","stocks/crm",[],["salesforce-agentforce"]],
 ["NET","Cloudflare, Inc.",110.90e9,"USD","stocks/net",[],["replicate"],"https://www.sec.gov/Archives/edgar/data/1477333/000147733326000016/cloud-20251231.htm"],
 ["SNOW","Snowflake Inc.",94.31e9,"USD","stocks/snow",[],["snowflake-cortex-ai"]],
 ["ADBE","Adobe Inc.",80.91e9,"USD","stocks/adbe",["adobe-firefly"],[]],
 ["2513","Z.AI Co., Ltd.",203.52e9,"HKD","quote/hkg/2513",["zhipu-bigmodel"],[]],
 ["CBRS","Cerebras Systems, Inc.",25.59e9,"USD","stocks/cbrs/market-cap",["cerebras-inference"],[]],
 ["BIDU","Baidu, Inc.",21.74e9,"USD","stocks/bidu",[],["baidu-qianfan"]],
 ["MDB","MongoDB, Inc.",20.31e9,"USD","stocks/mdb",[],["voyage-ai"],"https://investors.mongodb.com/static-files/7c29e663-c32a-424e-847f-15806da8bce8#page=177"],
 ["1024","Kuaishou Technology",92.33e9,"HKD","quote/hkg/1024",[],["kling"]],
 ["0100","MiniMax Group Inc.",80.22e9,"HKD","quote/hkg/0100",["minimax-api"],[]],
 ["FIG","Figma, Inc.",8.35e9,"USD","stocks/fig",["figma-make"],[]],
 ["ESTC","Elastic N.V.",8.14e9,"USD","stocks/estc",[],["jina-embeddings"],"https://ir.elastic.co/News--Events/news/news-details/2025/Elastic-Completes-Acquisition-of-Jina-AI-a-Leader-in-Frontier-Models-for-Multimodal-and-Multilingual-Search/default.aspx"],
 ["RSSS","Research Solutions, Inc.",105.14e6,"USD","stocks/rsss",[],["scite"],"https://www.sec.gov/Archives/edgar/data/1386301/000110465926107044/rsss-20260630x10k.htm"],
];
const registeredCapital:Readonly<Partial<Record<string,SiaiCapitalFact>>> = {
 deepl:{metric:"registeredCapital",entity:"DeepL SE",amount:162_739,currency:"EUR",date:"2026-12-13",source:"https://www.online-handelsregister.de/handelsregisterauszug/nw/Koeln/HRB/104617/DeepL-SE"},
 qdrant:{metric:"registeredCapital",entity:"Qdrant Solutions GmbH",amount:56_001,currency:"EUR",date:"2026-12-13",source:"https://www.registercheck.de/companies/qdrant-solutions-gmbh"},
 n8n:{metric:"registeredCapital",entity:"n8n GmbH",amount:51_084,currency:"EUR",date:"2025-10-02",source:"https://find-and-update.company-information.service.gov.uk/company/FC043684/filing-history/MzU1MjQwMDk3NGFkaXF6a2N4/document#page=17"},
 "freepik-ai":{metric:"registeredCapital",entity:"Magnific AI, S.L.",amount:3_158,currency:"EUR",date:"2017-03-31",source:"https://www.boe.es/borme/dias/2017/03/31/pdfs/BORME-A-2017-63-29.pdf#page=1",relationshipSource:"https://boe.es/diario_borme/txt.php?id=BORME-A-2026-185-29"},
 veed:{metric:"registeredCapital",entity:"Veed Limited",amount:123.697865,currency:"GBP",date:"2026-06-30",source:"https://find-and-update.company-information.service.gov.uk/company/11264311/filing-history"},
 deepseek:{metric:"registeredCapital",entity:"杭州深度求索人工智能基础技术研究有限公司",amount:16_447_496,currency:"CNY",date:"2026-07-16",source:"https://disc.static.szse.cn/download/disc/disk03/finalpage/2026-07-16/73b1770f-f2ff-4c49-929b-3cbe740e1ca2.PDF#page=3"},
 "moonshot-kimi-api":{metric:"registeredCapital",entity:"北京月之暗面科技股份有限公司",amount:2_238_500,currency:"CNY",date:"2026-08-12",source:"https://finance.eastmoney.com/a/202608123839041235.html"},
 "mistral-le-chat":{metric:"registeredCapital",entity:"Mistral AI SAS",amount:3_537_107.74,currency:"EUR",date:"2026-12-13",source:"https://www.pappers.fr/entreprise/mistral-ai-952418325"},
 photoroom:{metric:"registeredCapital",entity:"PHOTOROOM SAS",amount:21_400_630.82,currency:"EUR",date:"2026-12-13",source:"https://www.pappers.fr/entreprise/photoroom-853059384"},
};

// Private-market valuations for unlisted frontier labs. Without this, a
// trillion-dollar private company (OpenAI) ranked below registered-capital
// microcaps and effectively disappeared from the Top 100 front page.
// Labelled "private valuation" in the UI; never presented as market cap.
const privateValuations:Readonly<Partial<Record<string,SiaiCapitalFact>>> = {
 chatgpt:{metric:"privateValuation",entity:"OpenAI Group PBC",amount:1.25e12,currency:"USD",date:"2026-11-06",source:"https://www.coindesk.com/markets/2026/12/01/openai-struggles-to-close-usd20-billion-round-after-cutting-valuation"},
 "openai-python":{metric:"privateValuation",entity:"OpenAI Group PBC",amount:1.25e12,currency:"USD",date:"2026-11-06",source:"https://www.coindesk.com/markets/2026/12/01/openai-struggles-to-close-usd20-billion-round-after-cutting-valuation"},
};

// ECB reference rates for 2026-12-11. Divide by currency units per euro to compare.
const perEuro = {EUR:1,USD:1.0820,CNY:7.2284,HKD:8.4751,GBP:0.83505} as const;
const financialRows = new Map<string,SiaiCapitalFact>(
 listings.flatMap(([ticker,entity,amount,currency,quotePath,direct,parent,relationshipSource])=>
  [...direct.map(id=>({id,scope:"company" as const})),...parent.map(id=>({id,scope:"parent" as const}))]
   .map(({id,scope})=>[id,{
    metric:"marketCap",ticker,entity,amount,currency,date:MARKET_CAP_DATE,
    source:"https://stockanalysis.com/"+quotePath+"/",scope,relationshipSource:id==="grok"?"https://new.spacex.com/updates":relationshipSource,
   }] as const),
 ),
);

export function rankSiaiDirectoryRows(rows:readonly SiaiHomeRow[]):SiaiHomeRow[] {
 const entries=rows.map(row=>{
  const capital=row.kind==="company"?(financialRows.get(row.id)??privateValuations[row.id]??registeredCapital[row.id]):undefined;
  const listed=capital?.metric==="marketCap"||row.listing==="listed_parent"||row.listing==="listed_company";
  const tier=capital?.metric==="marketCap"||capital?.metric==="privateValuation"?0:listed?1:capital?2:3;
  return {row,capital,tier,normalized:capital?capital.amount/perEuro[capital.currency]:0};
 });
 entries.sort((a,b)=>a.tier-b.tier||b.normalized-a.normalized);
 let rank=0;
 let lastSubject:string|undefined;
 return entries.map(({row,capital})=>{
  if(!capital)return {...row,capitalRank:null};
  const subject=capital.metric+" "+capital.entity;
  if(subject!==lastSubject)rank++;
  lastSubject=subject;
  const listing=capital.metric==="marketCap"
   ? capital.scope==="parent"?"listed_parent":"listed_company"
   : capital.metric==="privateValuation"?row.listing
   : "unconfirmed";
  const updatedLegal=capital.metric==="registeredCapital"&&capital.relationshipSource
   ? {legal:capital.entity,legalScope:"service_operator" as const,legalSource:capital.relationshipSource}
   : {};
  return {...row,...updatedLegal,capital,capitalRank:rank,listing,ipoFiling:capital.metric==="marketCap"?false:row.ipoFiling,
   listingSource:capital.metric==="marketCap"?(capital.relationshipSource??row.listingSource??capital.source):row.listingSource};
 });
}
