import type {PaymentFacet} from "@/lib/siai-home-facets";
import type {SiaiHomeRow} from "@/components/SiaiRankingHome";

import {PRODUCT_FACTS,PUBLISHER_FACTS,type PublishedFact} from "./top-100-public-facts";

type Selection = readonly [id:string, name:string, publisher:string, category:string, use:string, official:string, pricing:string|null];

// Editorial directory entries, backed by vendor product or documentation pages.
export const TOP_100_ADDITIONS: readonly Selection[] = [
 ["amazon-bedrock","Amazon Bedrock","Amazon Web Services","模型API","调用多家模型、构建知识库和代理","https://aws.amazon.com/bedrock/","https://aws.amazon.com/bedrock/pricing/"],
 ["ibm-watsonx-ai","IBM watsonx.ai","IBM","模型API","企业模型开发、评估和部署","https://www.ibm.com/products/watsonx-ai","https://www.ibm.com/products/watsonx-ai/pricing"],
 ["nvidia-nim","NVIDIA NIM","NVIDIA","模型API","通过容器部署模型推理服务","https://www.nvidia.com/en-us/ai/","https://build.nvidia.com/"],
 ["oracle-oci-generative-ai","OCI Generative AI","Oracle","模型API","托管模型推理和云上集成","https://www.oracle.com/artificial-intelligence/generative-ai/generative-ai-service/","https://www.oracle.com/cloud/price-list/"],
 ["salesforce-agentforce","Agentforce","Salesforce","工作流","客服、销售和 CRM 代理","https://www.salesforce.com/agentforce/","https://www.salesforce.com/agentforce/pricing/"],
 ["sap-joule","Joule","SAP","工作流","SAP 业务数据问答和任务辅助","https://help.sap.com/docs/joule/serviceguide/what-is-joule",null],
 ["meta-ai","Meta AI","Meta","综合助手","对话和多模态创作","https://www.meta.ai/",null],
 ["apple-intelligence","Apple Intelligence","Apple","综合助手","设备端写作与通知辅助","https://www.apple.com/apple-intelligence/","https://support.apple.com/en-us/121115"],
 ["baidu-ernie-bot","文心一言","百度","综合助手","中文对话、写作、文档与多模态问答","https://yiyan.baidu.com/","https://yiyan.baidu.com/"],
 ["kimi-assistant","Kimi 智能助手","Moonshot AI","综合助手","长文档阅读、联网搜索与深度研究","https://www.kimi.com/","https://www.kimi.com/"],
 ["google-notebooklm","NotebookLM","Google","学术研究","基于自有资料的问答、摘要与音频概览","https://notebooklm.google.com/","https://notebooklm.google.com/"],
 ["manus","Manus","Manus AI","工作流","通用智能代理：调研、文档、表格与网页任务","https://manus.im/","https://manus.im/pricing"],
 ["character-ai","Character.AI","Character Technologies","综合助手","与虚拟角色对话、角色创建与社区分享","https://character.ai/","https://character.ai/"],
 ["huggingface-inference-endpoints","Hugging Face Inference Endpoints","Hugging Face","模型API","托管部署 Hub 模型和扩缩容","https://huggingface.co/inference-endpoints","https://huggingface.co/pricing"],
 ["databricks-foundation-model-apis","Databricks Foundation Model APIs","Databricks","模型API","在数据平台接入和调用基础模型","https://docs.databricks.com/aws/en/machine-learning/foundation-model-apis/","https://www.databricks.com/product/pricing"],
 ["snowflake-cortex-ai","Snowflake Cortex AI","Snowflake","模型API","在数据仓库内做文档分析与模型推理","https://docs.snowflake.com/en/user-guide/snowflake-cortex/llm-functions",null],
 ["cohere-model-api","Cohere API","Cohere","模型API","文本生成、向量检索和重排序","https://cohere.com/","https://cohere.com/pricing"],
 ["stability-ai-developer-platform","Stability AI API","Stability AI","图片","图像生成与编辑 API","https://platform.stability.ai/","https://platform.stability.ai/pricing"],
 ["baidu-qianfan","百度智能云千帆","百度","模型API","模型接入、应用构建及企业部署","https://cloud.baidu.com/product/wenxinworkshop","https://cloud.baidu.com/"],
 ["tencent-hunyuan","腾讯混元","腾讯","模型API","接入混元文本和多模态模型","https://cloud.tencent.com/product/tokenhub","https://cloud.tencent.com/document/product/1823/140865"],
 ["moonshot-kimi-api","Kimi 开放平台","Moonshot AI","模型API","长文档问答、推理和工具调用","https://platform.moonshot.cn/","https://platform.moonshot.cn/docs/pricing/chat"],
 ["zhipu-bigmodel","智谱开放平台","智谱 AI","模型API","接入 GLM 系列和多模态服务","https://open.bigmodel.cn/","https://open.bigmodel.cn/pricing"],
 ["minimax-api","MiniMax API","MiniMax","模型API","接入文本、语音与多媒体模型","https://platform.minimax.io/docs/guides/quickstart","https://www.minimax.io/"],
 ["cerebras-inference","Cerebras Inference","Cerebras","模型API","低延迟语言模型推理","https://www.cerebras.ai/","https://inference-docs.cerebras.ai/"],
 ["sambanova-cloud","SambaNova Cloud","SambaNova","模型API","托管语言模型和推理 API","https://cloud.sambanova.ai/","https://sambanova.ai/"],
 ["ai21-studio","AI21 Studio","AI21 Labs","模型API","使用 Jamba 等语言模型构建应用","https://docs.ai21.com/",null],
 ["jina-embeddings","Jina AI Search APIs","Jina AI","模型API","文档读取、向量嵌入和重排序","https://jina.ai/","https://jina.ai/reader/"],
 ["voyage-ai","Voyage AI","Voyage AI","模型API","面向检索的嵌入与重排序","https://www.voyageai.com/","https://docs.voyageai.com/"],
 ["pinecone","Pinecone","Pinecone","工作流","托管向量数据库、检索与知识库","https://www.pinecone.io/","https://www.pinecone.io/pricing/"],
 ["weaviate","Weaviate","Weaviate","工作流","混合搜索与向量数据库","https://weaviate.io/","https://weaviate.io/pricing"],
 ["qdrant","Qdrant","Qdrant","工作流","向量搜索和过滤，可自托管或上云","https://qdrant.tech/","https://qdrant.tech/pricing/"],
 ["zilliz-cloud","Zilliz Cloud","Zilliz","工作流","托管 Milvus 与向量检索","https://zilliz.com/","https://zilliz.com/pricing"],
 ["vercel-ai-gateway","Vercel AI Gateway","Vercel","模型API","统一接入不同模型供应商","https://vercel.com/ai-gateway","https://vercel.com/docs/ai-gateway/pricing"],
 ["kagi-assistant","Kagi Assistant","Kagi","学术研究","搜索辅助、资料汇总和问答","https://kagi.com/assistant","https://kagi.com/pricing"],
 ["glean","Glean","Glean","工作流","企业内部搜索、问答和工作流","https://www.glean.com/",null],
 ["you-com","You.com","You.com","学术研究","带网页来源的搜索与研究","https://you.com/","https://you.com/plans"],
 ["grammarly","Grammarly","Grammarly","文档","英文校对、改写与团队写作","https://www.grammarly.com/","https://www.grammarly.com/plans"],
 ["jasper","Jasper","Jasper","文档","品牌文案、内容模板和营销协作","https://www.jasper.ai/","https://www.jasper.ai/pricing"],
 ["writer","WRITER","WRITER","工作流","企业知识辅助和代理工作流","https://writer.com/","https://writer.com/pricing/"],
 ["photoroom","Photoroom","Photoroom","图片","商品图抠图、背景替换与批处理","https://www.photoroom.com/","https://www.photoroom.com/pricing"],
 ["deepl","DeepL","DeepL","文档","翻译文档和辅助英文改写","https://www.deepl.com/","https://www.deepl.com/pro"],
 ["veed","VEED","VEED","视频剪辑","浏览器视频剪辑、字幕和转写","https://www.veed.io/","https://www.veed.io/pricing"],
 ["captions","Captions","Captions","视频剪辑","短视频字幕、配音与后期","https://www.captions.ai/","https://www.captions.ai/pricing"]
];

type PublisherFact={
 legal:string;scope:"service_operator"|"group_parent";year?:string;
 listing?:"listed_company"|"listed_parent";source:string;legalSource?:string;listingSource?:string;
 creator?:{zh:string;en:string;source:string};
};
const publishers:Readonly<Partial<Record<string,PublisherFact>>>=PUBLISHER_FACTS;
const paymentRails:Readonly<Partial<Record<string,readonly PaymentFacet[]>>>={
 "moonshot-kimi-api":["wechat","alipay"],"jina-embeddings":["card"],"cerebras-inference":["card"],"oracle-oci-generative-ai":["card"],captions:["appstore"],writer:["card"],"ibm-watsonx-ai":["card"],jasper:["card"],grammarly:["card","paypal"],"huggingface-inference-endpoints":["card"],"zilliz-cloud":["card"],photoroom:["card","paypal"],deepl:["card"],
};
const updatedFacts=new Set([
 "ai21-studio","amazon-bedrock","apple-intelligence","captions","cerebras-inference",
 "cohere-model-api","databricks-foundation-model-apis","deepl","ibm-watsonx-ai","jasper",
 "jina-embeddings","kagi-assistant","meta-ai","minimax-api","moonshot-kimi-api",
 "nvidia-nim","oracle-oci-generative-ai","photoroom","pinecone","qdrant",
 "salesforce-agentforce","sambanova-cloud","sap-joule","snowflake-cortex-ai","stability-ai-developer-platform",
 "veed","vercel-ai-gateway","voyage-ai","weaviate","writer",
 "you-com","zhipu-bigmodel","zilliz-cloud"
]);
const confirmedFreeOffers=new Set([
 "ibm-watsonx-ai","databricks-foundation-model-apis","moonshot-kimi-api","minimax-api","stability-ai-developer-platform","nvidia-nim","salesforce-agentforce","sap-joule","meta-ai","baidu-qianfan",
 "tencent-hunyuan","cohere-model-api","cerebras-inference","voyage-ai","pinecone","weaviate","qdrant",
 "zilliz-cloud","vercel-ai-gateway","grammarly","writer","you-com","jina-embeddings","photoroom","deepl","veed","captions","baidu-ernie-bot","kimi-assistant","google-notebooklm","manus","character-ai",
]);

export function getSiaiTop100Additions():SiaiHomeRow[] {
 return TOP_100_ADDITIONS.map(([id,name,company,category,use,website,pricing])=>{
  const facts=PRODUCT_FACTS[id];
  if(!facts)throw Error("SIAI_MISSING_PRODUCT_RESEARCH:"+id);
  const [free,price,region,payment,models,commercial]=facts;
  const publisher=publishers[id];
  const source=(fact:PublishedFact|null|undefined,fallback:string|null=pricing)=>fact?fact[2]??fallback:null;
  return {
   id,name,company,category,website,about:use,strength:use,features:[use],
   searchTerms:[company,name,category,use,...facts.flatMap(fact=>fact?[fact[1]]:[])],
   legal:publisher?.legal??null,legalScope:publisher?.scope??null,creator:publisher?.creator?{...publisher.creator,role:"founder"}:null,kind:"company",
   listing:publisher?.listing??"unconfirmed",ipoFiling:false,year:publisher?.year??null,
   companySource:publisher?.source??website,legalSource:publisher?.legalSource??publisher?.source??null,
   listingSource:publisher?.listing?(publisher.listingSource??publisher.source):null,
   yearSource:publisher?.year?publisher.source:null,
   checkedAt:["baidu-ernie-bot","kimi-assistant","google-notebooklm","manus","character-ai"].includes(id)?"2026-12-24":updatedFacts.has(id)?"2026-12-13":"2026-12-11",recordStatus:"source_preview",
   verifiedPaymentRails:paymentRails[id]??[],verifiedFreeOffer:confirmedFreeOffers.has(id),
   free:free?.[0]??"",freeSource:source(free),
   price:price?.[0]??"",priceSource:source(price),
   region:region?.[0]??"",regionSource:source(region),
   payment:payment?.[0]??"",paymentSource:source(payment),
   models:models?.[0]??"",modelsSource:source(models),
   commercial:commercial?.[0]??"",commercialSource:source(commercial),
   previewEnglish:{free:free?.[1],price:price?.[1],region:region?.[1],payment:payment?.[1],
    models:models?.[1],commercial:commercial?.[1]},
  };
 });
}
