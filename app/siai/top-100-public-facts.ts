/** Product-scoped observations from official pages. Null means further research is needed. */
export type PublishedFact = readonly [zh:string,en:string,source?:string];
export const PRODUCT_FACTS: Readonly<Record<string,readonly [
 free:PublishedFact|null,price?:PublishedFact|null,region?:PublishedFact|null,
 payment?:PublishedFact|null,models?:PublishedFact|null,commercial?:PublishedFact|null
]>>={
 "amazon-bedrock": [
  ["AWS 新账户可能获得 AWS 通用额度，Bedrock 抵扣资格取决于活动与账户计划。","New AWS accounts may qualify for AWS credits; Bedrock eligibility depends on the account plan and offer.","https://aws.amazon.com/free/"],
  ["按模型和输入／输出 Token 用量计费，另有批量和预置吞吐选项。","On-demand pricing varies by model and input/output tokens; batch and provisioned options are available.","https://aws.amazon.com/bedrock/pricing/"],
  ["支持区域按模型、版本及推理方式分别列出。","Supported regions vary by model, version and inference mode.","https://docs.aws.amazon.com/bedrock/latest/userguide/models-region-compatibility.html"],
  ["通过 AWS 账单结算，AWS 提供符合条件发票的访客付款入口。","Billed through AWS Billing, which offers guest checkout for eligible invoices.","https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/guest-checkout.html"],
  ["官方区域矩阵按 Amazon Nova、Anthropic Claude 等模型列出支持情况。","The regional matrix lists models such as Amazon Nova and Anthropic Claude.","https://docs.aws.amazon.com/bedrock/latest/userguide/models-region-compatibility.html"]
 ],
 "ibm-watsonx-ai": [
  ["IBM Cloud 提供 Lite 方案，用量受模型和套餐上限限制。","IBM Cloud offers a Lite plan, with model and plan limits.","https://www.ibm.com/products/watsonx-ai/pricing"],
  ["按套餐、资源用量及模型推理计费，企业客户可咨询 IBM。","Costs depend on plan, resources and model inference usage; IBM offers enterprise quotes."],
  null,
  null,
  ["支持 IBM Granite 及其他模型，具体型号依部署区域和套餐。","Supported models include IBM Granite and others; exact availability depends on region and plan.","https://www.ibm.com/docs/en/watsonx/saas?topic=solutions-supported-foundation-models"]
 ],
 "nvidia-nim": [
  ["NVIDIA Developer 提供开发和测试入口。正式生产部署适用单独授权。","NVIDIA Developer provides access for development and testing; production deployment has separate licensing.","https://docs.api.nvidia.com/nim/docs/product"],
  ["企业生产版通过 NVIDIA AI Enterprise 授权，按部署方式或采购渠道计价。","Production licensing is sold through NVIDIA AI Enterprise, with pricing dependent on the deployment and purchase channel.","https://docs.nvidia.com/nim/large-language-models/latest/day-0/index.html"],
  null,
  null,
  ["NIM 提供面向 LLM 和视觉语言模型的推理容器，可部署支持的 Llama 等模型。","NIM provides inference containers for supported LLMs and vision-language models, including Llama.","https://docs.nvidia.com/nim/large-language-models/latest/day-0/index.html"],
  ["开发测试权限与生产权限分开，生产版查 AI Enterprise 和底层模型许可。","Development and production rights are separate; review AI Enterprise and underlying model licenses.","https://docs.api.nvidia.com/nim/docs/product"]
 ],
 "oracle-oci-generative-ai": [
  ["Oracle Cloud 提供符合条件账户的限期试用额度。能否抵扣 OCI 生成式 AI 查账户交易条款。","Oracle Cloud offers trial credits to eligible accounts; check the offer for Generative AI eligibility.","https://docs.oracle.com/get-started/subscriptions-cloud/get-trial-or-subscription.html"],
  ["OCI 价目表按模型、Token 或专用集群资源列价。","OCI lists usage rates by model, tokens or dedicated cluster resources."],
  ["Oracle 公布各模型的服务端点和可用区域。","Oracle lists model endpoints and supported regions.","https://docs.oracle.com/en-us/iaas/Content/generative-ai/model-endpoint-regions.htm"],
  null,
  ["OCI 分别列出受支持的 Meta Llama、Cohere 等预训练模型及其规格。","OCI documents supported pretrained models such as Meta Llama and Cohere, with specifications.","https://docs.oracle.com/en-us/iaas/Content/generative-ai/pretrained-models.htm"]
 ],
 "salesforce-agentforce": [
  ["符合条件的 Salesforce 客户可启用 Foundations，内含起步额度。具体额度以订单为准。","Eligible Salesforce customers can activate Foundations with starter credits; check the applicable order form."],
  ["官网标价 Flex Credits 为 US$500／10 万积分，也提供 US$2／次对话和按用户计费。","Salesforce lists US$500 per 100,000 Flex Credits, US$2 per conversation and per-user options.","https://www.salesforce.com/agentforce/pricing/"],
  null,
  ["企业可通过 Salesforce 订单采购，发票问题由 Salesforce 账单团队处理。","Enterprise orders are handled by Salesforce; invoice questions go to its billing team.","https://help.salesforce.com/s/articleView?id=005036397&language=en_US&type=1"]
 ],
 "sap-joule": [
  ["符合条件的 SAP 云订阅包含 Joule Base，无额外费用。","Joule Base is included at no extra charge with eligible SAP cloud subscriptions.","https://www.sap.com/products/artificial-intelligence/pricing.html"],
  ["Joule Premium 按 AI Units 和适用套餐计费，可通过估算工具询价。","Joule Premium uses AI Units by package; SAP provides an estimator and quotes.","https://www.sap.com/products/artificial-intelligence/pricing.html"],
  null,
  ["可在 SAP Store 或通过 SAP 客户经理启用权益、采购 AI Units。","Obtain entitlements and AI Units through SAP Store or your SAP account executive.","https://www.sap.com/products/artificial-intelligence/pricing.html"]
 ],
 "meta-ai": [
  ["Meta 将消费版 Meta AI 列为免费使用。功能因应用和地区而异。","Meta lists its consumer assistant as free to use; features vary by app and region.","https://ai.meta.com/meta-ai/assistant/"],
  ["消费版助手免费。企业产品与开发者产品按各自条款。","The consumer assistant is free; business and developer products have their own terms.","https://ai.meta.com/meta-ai/assistant/"],
  null,
  ["消费版助手无需付费。","The consumer assistant requires no payment.","https://ai.meta.com/meta-ai/assistant/"],
  ["官网列出 Muse Spark，支持文本、图片和语音理解。","Meta identifies Muse Spark as the model for text, image and voice understanding.","https://ai.meta.com/meta-ai/assistant/"]
 ],
 "apple-intelligence": [
  ["内置于符合条件的 Apple 设备，部分云端功能有每日用量限制。","Built into eligible Apple devices; some cloud-assisted features have daily usage limits.","https://support.apple.com/zh-cn/121115"],
  ["Apple 智能随符合条件的设备提供。通过 Siri 调用第三方模型时，适用第三方套餐。","Apple Intelligence comes with eligible devices; third-party models accessed through Siri may have their own plans.","https://support.apple.com/en-us/121115"],
  ["受设备、系统、语言和账户地区限制。Apple 中国支持页列明中国大陆启用条件。","Availability depends on device, OS, language and account region; Apple documents restrictions for mainland China.","https://support.apple.com/zh-cn/121115"],
  null,
  ["Apple Foundation Models 驱动端侧和云端功能，部分请求可选择交由 ChatGPT 处理。","Apple Foundation Models power on-device and cloud features, with optional ChatGPT access for some requests.","https://support.apple.com/en-us/121115"],
  ["生成内容使用需遵守 Apple 智能使用条款，第三方集成另有条款。","Use of generated content is governed by Apple Intelligence Usage Terms and any applicable third-party terms.","https://support.apple.com/en-us/148587"]
 ],
 "huggingface-inference-endpoints": [
  ["专属 Endpoints 需先设有效付款方式。另一个产品 Inference Providers 的免费额度不能用于专属端点。","Dedicated Endpoints require a valid payment method. Inference Providers credits apply to a separate product.","https://huggingface.co/docs/inference-endpoints/main/guides/access"],
  ["按实例硬件和副本运行时间计费，按月结算。企业方案可询价。","Hourly hardware and replica usage are billed monthly; enterprise quotes are available.","https://huggingface.co/docs/inference-endpoints/main/guides/access"],
  ["可用区域随云厂商、硬件及配额而异，部署时选择。","Deployment regions depend on provider, hardware and quota.","https://huggingface.co/docs/huggingface_hub/main/guides/inference_endpoints"],
  ["支持信用卡结算、企业合同开票及适用的云市场账单。","Billing options include card, enterprise invoicing and eligible cloud marketplaces.","https://huggingface.co/docs/hub/billing"],
  ["支持部署兼容的 Transformers、Diffusers 等 Hub 模型，可用自定义容器。","Deploy compatible Transformers or Diffusers models from the Hub, or use a custom container.","https://huggingface.co/docs/huggingface_hub/main/guides/inference_endpoints"],
  ["可创建专属生产端点，模型商用权利应逐项查 Hub 模型卡许可证。","Dedicated endpoints support production workloads; check each model card for its license.","https://huggingface.co/docs/huggingface_hub/main/guides/inference_endpoints"]
 ],
 "databricks-foundation-model-apis": [
  null,
  ["支持按 Token 即用即付与按容量预置吞吐量。","Pay-per-token and provisioned throughput are available.","https://docs.databricks.com/aws/en/machine-learning/foundation-model-apis/"],
  ["工作区云区域和模型共同决定可用范围。","Availability depends on workspace cloud region and model.","https://docs.databricks.com/aws/en/unity-gateway/model-region-availability"],
  null,
  ["支持模型随工作区云与区域变化，官方列表按模型和支持模式区分。","The supported model catalog varies by cloud and region and identifies serving modes.","https://docs.databricks.com/aws/en/unity-gateway/model-region-availability"]
 ],
 "snowflake-cortex-ai": [
  ["Snowflake 提供试用，Cortex 是否可用取决于试用账户及所在区域。","Snowflake offers a trial; Cortex availability depends on the trial account and region.","https://signup.snowflake.com/"],
  ["按功能适用的计算额度与 Token、页数或其他用量指标计费。","Charges use Snowflake credits and the applicable usage metric, such as tokens or pages.","https://docs.snowflake.com/en/user-guide/snowflake-cortex/llm-functions"],
  ["官方按函数与模型列出区域，并说明跨区域推理。","Snowflake lists availability by function and model and documents cross-region inference.","https://docs.snowflake.com/en/user-guide/snowflake-cortex/llm-functions"],
  ["Snowflake 账户账单按购买方式结算，帮助中心可查付款记录。","Snowflake payment depends on how the account was purchased; billing history is available to account admins.","https://docs.snowflake.com/en/user-guide/billing-payment-history"],
  ["Cortex 文档按模型列地区、上下文和能力，包含 Claude、Llama 等系列。","Cortex lists model regions, context lengths and capabilities, including Claude and Llama models.","https://docs.snowflake.com/en/user-guide/snowflake-cortex/llm-functions"]
 ],
 "cohere-model-api": [
  ["提供限速的评估 API Key，适用于试用。","Rate-limited trial API keys are available for evaluation.","https://docs.cohere.com/docs/rate-limits"],
  ["生产 API 按模型及 Token、搜索或重排序用量计费。","Production pricing depends on the model and token, search or reranking usage."],
  ["Cohere 为 Model Vault 单列可用区域；直接 API 与云渠道的范围应分别核对。","Cohere publishes Model Vault regions; direct API and cloud-provider availability should be checked separately.","https://docs.cohere.com/v2/docs/model-vault/regions"],
  null,
  ["Command、Embed 与 Rerank 分别覆盖生成、向量嵌入及重排序。","Command, Embed and Rerank cover generation, embedding and reranking."],
  ["试用 Key 用于评估；正式应用需使用生产 Key 并遵守条款。","Trial keys are for evaluation; production applications require a production key and applicable terms.","https://docs.cohere.com/docs/going-live"]
 ],
 "stability-ai-developer-platform": [
  null,
  ["不同生成、编辑或放大端点消耗不同数量的 Credits，官网逐项列出。","Generation, editing and upscaling endpoints consume different numbers of credits, as listed officially."],
  null,
  ["开发者平台使用独立 API Credits，其他 Stability 产品的点数不能通用。","The developer platform uses separate API credits; credits from other Stability products do not transfer.","https://kb.stability.ai/knowledge-base/credit-usage-across-our-products"],
  ["Stable Image Ultra、Core 与 Stable Diffusion 系列按端点提供。","Stable Image Ultra, Core and Stable Diffusion models are available through specific endpoints."]
 ],
 "baidu-qianfan": [
  ["千帆对部分在线预置服务提供免费额度或活动体验，控制台显示可用余额和有效期。","Some hosted online inference services include free allowance or trial credits; the console shows balance and expiry.","https://cloud.baidu.com/doc/qianfan-docs/s/Jm8r1826a"],
  ["ERNIE 5.1 在线推理、输入不超过 32K 时，每千 Token 输入 ¥0.004、输出 ¥0.018。其他模型按官方表。","ERNIE 5.1 online inference at up to 32K input costs CNY 0.004 input and 0.018 output per 1K tokens.","https://cloud.baidu.com/doc/qianfan-docs/s/Jm8r1826a"],
  ["中国站使用百度智能云账号；接入点与具体区域查千帆控制台和文档。","The mainland service uses a Baidu AI Cloud account; check the console and docs for available endpoints and regions.","https://cloud.baidu.com/product/wenxinworkshop"],
  ["通过百度智能云账户结算。充值及对公付款以账户财务中心为准。","Billing is through a Baidu AI Cloud account; available top-up and corporate payment options are listed in the finance center.","https://cloud.baidu.com/doc/finance/index.html"],
  ["千帆价目表列出 ERNIE 5.1 等文心模型，其他可用模型按控制台模型广场展示。","The price list names ERNIE 5.1 and other ERNIE models; the model catalog shows current offerings.","https://cloud.baidu.com/doc/qianfan-docs/s/Jm8r1826a"],
  ["企业可订购云服务开发应用。生产使用须遵守线上订购协议与所选模型条款。","Businesses can purchase cloud services to build apps, subject to the order agreement and selected model terms.","https://cloud.baidu.com/iam/agreement-v2.html"]
 ],
 "tencent-hunyuan": [
  ["完成旧平台迁移的用户可申领 3 个月有效的体验额度，具体条件以官方迁移公告为准。","Users completing the old-platform migration can claim trial credits valid for three months, subject to migration terms.","https://cloud.tencent.com/announce/detail/2287"],
  ["腾讯云已公告旧大模型平台向 TokenHub 迁移，新购及在线推理按 TokenHub 价目与计量。","Tencent Cloud announced the move to TokenHub; new purchases and online inference follow its pricing and usage rules.","https://cloud.tencent.com/announce/detail/2287"],
  ["中国站 TokenHub 与腾讯云国际站使用各自的服务文档及开通流程。","Mainland TokenHub and Tencent Cloud International have separate documentation and activation flows.","https://cloud.tencent.com/document/product/1823/131382"],
  ["腾讯云账户可在线充值，具体方式以账户类型与充值页为准。","Tencent Cloud supports online top-ups; methods depend on the account type and checkout.","https://cloud.tencent.com/document/product/555/7425"],
  ["混元文本、图像和多模态模型按 TokenHub 模型目录及开通状态提供。","Hunyuan text, image and multimodal models depend on the TokenHub catalog and activation status.","https://cloud.tencent.com/product/tokenhub"],
  ["云服务使用受腾讯云服务协议和模型适用条款约束。","Cloud use is governed by the Tencent Cloud service agreement and applicable model terms.","https://cloud.tencent.com/document/product/301/1967"]
 ],
 "moonshot-kimi-api": [
  null,
  ["按模型、输入输出和缓存命中分别标价，采用 API 用量计费。","API rates are itemized by model, input/output and cache usage where applicable."],
  null,
  null,
  ["Kimi 模型的版本及能力以开放平台价目与模型文档为准。","The API pricing and model documentation list available Kimi models."]
 ],
 "zhipu-bigmodel": [
  ["可在价目表识别标为免费的模型；活动赠额、有效期和限速以控制台权益为准。","Models labeled free appear on the price page; promotional credits, expiry and rate limits are account-specific."],
  ["国内 BigModel 公开模型输入、输出及缓存计价。单价和套餐按型号查价目。","Mainland BigModel publishes price schedules by model, input/output and cache usage where applicable."],
  ["国内入口为 BigModel 平台。地区、认证及资格以相应账号入口为准。","BigModel is the mainland platform; account, identity and region requirements are shown at signup.","https://open.bigmodel.cn/"],
  null,
  ["智谱平台提供 GLM 文本、视觉和语音等模型，按模型品类单独列价。","The platform offers GLM text, vision and voice models with separate pricing."],
  null
 ],
 "minimax-api": [
  null,
  ["提供按量调用和 Token Plan，文本、语音与视频使用各自的计费方式。","Usage-based billing and Token Plans are available; text, speech and video have separate rates.","https://platform.minimax.io/subscribe/token-plan?tab=api-enterprise"]
 ],
 "cerebras-inference": [
  ["官网列有开发者试用入口及免费层，受型号和限速约束。","The developer offering includes a limited free tier subject to models and rate limits.","https://www.cerebras.ai/pricing"],
  ["自助付费按 Token 计费，专用企业容量可询价。","Self-service usage is billed per token; dedicated enterprise deployments are quoted.","https://www.cerebras.ai/pricing"],
  null,
  null,
  ["公开价目列有 GPT-OSS；其他可用型号以服务目录及套餐为准。","The public pricing lists GPT-OSS; other models depend on the service catalog and plan.","https://www.cerebras.ai/pricing"]
 ],
 "sambanova-cloud": [
  ["官网有 Free 层，但目前页面写明首次调用须加付款方式并购买 Credits。","The listed Free tier currently directs users to add a payment method and buy credits before first requests.","https://cloud.sambanova.ai/plans"],
  ["有按 Token 用量付费和更大用量的订阅方案。","Usage-based token pricing and subscriptions for larger workloads are available.","https://cloud.sambanova.ai/plans"],
  null,
  ["在云平台绑定付款方式后购买 Credits。","Credits can be purchased after a payment method is added.","https://cloud.sambanova.ai/plans"]
 ],
 "ai21-studio": [
  null,
  ["企业部署及云采购请询价，模型和云渠道分别定价。","Request a quote for enterprise deployment; models and cloud channels have separate pricing.","https://www.ai21.com/contact-sales/"],
  ["产品支持托管、云市场及企业部署，地区取决于渠道和部署选项。","Hosted, marketplace and enterprise deployments are available; region depends on the channel and deployment.","https://www.ai21.com/deployment/"],
  null,
  ["Jamba 系列提供长上下文。部署支持以产品页为准。","The Jamba family supports long context; deployment options are listed by AI21.","https://www.ai21.com/jamba/"],
  ["企业应用须符合 AI21 模型条款及负责任使用政策。","Enterprise use is subject to AI21 model terms and responsible-use requirements.","https://www.ai21.com/terms-policies/terms-of-use/"]
 ],
 "jina-embeddings": [
  null,
  ["官方 API 文档提供 Token 余额及调用方式，按端点使用相应的 Token 额度。","The API documentation explains token balances and endpoint usage.","https://api.jina.ai/docs"],
  null,
  null,
  ["Reader、Embeddings 和 Reranker 分别处理网页读取、向量编码及结果重排序。","Reader, Embeddings and Reranker handle web extraction, embedding and reranking respectively.","https://jina.ai/"],
  ["Jina Embeddings v3 的模型卡列出专门许可。商业部署可向 Jina 询价，托管 API 的条款单独核对。","Consult the Jina Embeddings v3 model card and contact Jina for commercial deployment; hosted API terms are separate.","https://huggingface.co/jinaai/jina-embeddings-v3"]
 ],
 "voyage-ai": [
  ["多款嵌入模型的前 2 亿 Token 免费，其他模型阈值在官方表内单列。","Several embedding models include the first 200 million tokens free; other thresholds vary by model.","https://docs.voyageai.com/docs/pricing"],
  ["按模型与实际 Token 用量收费，绑定到所用 API Key 所属账户。","Usage charges vary by model and tokens and are billed to the account linked to the API key.","https://docs.voyageai.com/docs/pricing"],
  null,
  null,
  ["包含 voyage-4、voyage-context-4、voyage-code-3、重排序和多模态型号。","The catalog includes voyage-4, voyage-context-4, voyage-code-3, rerankers and multimodal models.","https://docs.voyageai.com/docs/pricing"]
 ],
 "pinecone": [
  ["Starter 方案免费，规模与流量等各有上限。","Starter is free with capacity and usage limits."],
  ["公开列有免费与按用量或企业合同结算的计划。","Public pricing covers free, usage-based and enterprise plans."],
  null,
  null,
  ["Pinecone Inference 另提供嵌入与重排序，数据库可使用自己的向量。","Pinecone Inference offers embedding and reranking; the database also accepts externally generated vectors.","https://www.pinecone.io/blog/pinecone-inference/"]
 ],
 "weaviate": [
  ["托管数据库及 Query Agent 有免费层。数据库免费档无需信用卡、无固定到期时间。","The managed database and Query Agent have free tiers. The free database tier needs no card and has no fixed expiry.","https://weaviate.io/blog/weaviate-free-tier"],
  ["Cloud 按集群规格和用量计费，也有企业方案。","Cloud pricing depends on cluster specs and usage; enterprise plans are available."],
  null,
  ["Weaviate Cloud 提供账户账单，以及适用的 AWS Marketplace 采购入口。","Weaviate Cloud offers account billing and an eligible AWS Marketplace purchase route.","https://docs.weaviate.io/deploy/installation-guides/aws-marketplace"],
  ["向量数据库支持连接外部嵌入模型，也可导入自行生成的向量。","The vector database can connect to external embedding models or store vectors you generate.","https://docs.weaviate.io/cloud"],
  ["开源自托管与托管云使用不同协议；云服务适用自助服务条款。","Self-hosted open source and managed Cloud are governed separately; Cloud uses self-service terms.","https://weaviate.io/service/weaviate-cloud-agreement"]
 ],
 "qdrant": [
  ["Qdrant Cloud 提供免费集群用于起步，规格和可选区域有限。","Qdrant Cloud offers a limited free cluster.","https://qdrant.tech/documentation/cloud/getting-started/"],
  ["托管云按集群资源计费，支持升级；自托管另行配置。","Managed Cloud is resource-priced and can be upgraded; self-hosting is a separate deployment option."],
  ["云集群可选提供商与区域因套餐而异，在新建集群页核对。","Cloud provider and region options vary by plan; check when creating a cluster.","https://qdrant.tech/documentation/cloud/create-cluster/"],
  null,
  ["核心产品是向量库，向量可由业务选用的模型生成再存储。","The core product is a vector database that can store vectors generated by your choice of model.","https://qdrant.tech/documentation/cloud/getting-started/"],
  ["开源服务端采用 Apache 2.0；托管云另按服务协议使用。","The open-source server uses Apache 2.0; managed Cloud has its own service agreement.","https://github.com/qdrant/qdrant/blob/master/LICENSE"]
 ],
 "zilliz-cloud": [
  ["Cloud 有免费层，企业试用另列启动额度和资格。","Cloud offers a free tier, with separate terms for enterprise trial credits."],
  ["按集群类型、资源和用量结算，免费、按量和专用选项不同。","Plans include free, usage-based and dedicated options with distinct resource charges."],
  ["官方列出供应商、地区及集群规格的支持矩阵。","The official region matrix details provider and cluster availability.","https://docs.zilliz.com/docs/cloud-providers-and-regions"],
  ["支持信用卡或适用的云市场账单。","Credit card or supported cloud marketplace billing is available.","https://zilliz.com/pricing"],
  ["托管 Milvus 向量数据库，可接入不同嵌入模型生成的向量。","Managed Milvus can index vectors generated by different embedding models.","https://zilliz.com/"]
 ],
 "vercel-ai-gateway": [
  ["团队有免费的模型调用额度，额度和模型限额按官方说明。","Teams receive limited free model credits with documented rate limits."],
  ["购买 AI Gateway Credits 后按供应商标价计费，成本因模型而异。","Buy AI Gateway credits and pay provider list rates, which vary by model."],
  null,
  ["用 Vercel 账户购买 AI Gateway Credits 计费。","AI Gateway bills through Vercel account credits."],
  ["模型目录可按模型厂商或推理服务商查看，具体型号和费率分别展示。","The model catalog shows models and rates by lab or inference provider.","https://vercel.com/ai-gateway/models/labs"],
  ["使用 AI Gateway 的第三方模型还要遵守对应供应商条款。","Third-party models accessed through AI Gateway are subject to their providers’ terms.","https://vercel.com/legal/ai-product-terms"]
 ],
 "kagi-assistant": [
  ["Kagi 试用可能包含有限 Assistant 交互，资格和数量见计划页。","Kagi trials may include limited Assistant interactions; see the current plan details.","https://help.kagi.com/kagi/plans/plan-types.html"],
  ["Assistant 权益随会员档位而定，支持的型号和用量各不相同。","Assistant access, models and limits depend on the subscription tier.","https://help.kagi.com/kagi/plans/plan-types.html"],
  null,
  ["官方支付页按银行卡及其他渠道列出购买方式，各账户可用选项以结账页为准。","Kagi lists cards and other methods; available options depend on the account checkout.","https://help.kagi.com/kagi/plans/payment-methods.html"],
  ["可用模型随套餐和 Assistant 配置而定。帮助中心列出切换方式。","Models vary by plan and Assistant configuration; the help center explains how to switch.","https://help.kagi.com/kagi/ai/assistant.html"]
 ],
 "glean": [
  ["官网提供产品演示和企业咨询，试点额度由销售协商。","Glean offers a demo and enterprise consultation; pilot entitlements are arranged with sales.","https://www.glean.com/"],
  ["常规企业采购以订单或销售报价为准；官方还公布 FlexCredit 条款。","Enterprise pricing is handled through quotes or order forms; Glean also publishes FlexCredit terms.","https://www.glean.com/legal"],
  ["支持满足 Glean 服务要求的 Google Cloud 区域，部署时可考虑数据驻留。","Glean supports GCP regions that meet its service requirements; choose based on data residency needs.","https://docs.glean.com/get-started/build/gcp/supported-gcp-regions"],
  ["企业采购按合同和订单结算，付款周期与币种以报价为准。","Business purchases are governed by the contract and order, including currency and payment schedule.","https://www.glean.com/legal"],
  ["Model Hub 包含 OpenAI、Anthropic、Google 和 Amazon 等供应商，按部署和配置提供。","Model Hub includes providers such as OpenAI, Anthropic, Google and Amazon, depending on deployment.","https://docs.glean.com/administration/llms"],
  ["支持企业内部使用，访问范围、许可与限制以主协议和订单为准。","Internal enterprise use is governed by the agreement and order, including access and license limits.","https://www.glean.com/legal"]
 ],
 "you-com": [
  null,
  ["个人及团队的订阅发布在官方计划页，企业版另行报价。","Personal and team plans are listed publicly; enterprise offerings are quoted separately."],
  null,
  null,
  null,
  ["团队和企业服务的内部使用及授权范围按订购协议执行。","Internal use and license scope for business services are governed by the purchase agreement.","https://home.you.com/hubfs/Legal/You.com%20MSA%20Online%20%28August%202024%29.pdf"]
 ],
 "grammarly": [
  ["Free 支持基础校对和语气查看，计划表列有 100 次 AI 提示。","Free includes basic corrections, tone feedback and 100 AI prompts.","https://www.grammarly.com/plans"],
  ["Grammarly 页面区分 Free、Pro 和 Enterprise，按订阅周期及席位计价。","The plans page distinguishes Free, Pro and Enterprise; billing depends on period and seats.","https://www.grammarly.com/plans"],
  ["核心写作功能覆盖网站、桌面、浏览器和手机端。生成式功能还取决于组织管理员、账户及客户端设置。","Core writing features span web, desktop, extensions and mobile; generative AI can depend on administrator, account and client settings.","https://support.grammarly.com/hc/en-us/articles/15509056440461-I-can-t-use-Grammarly-s-generative-AI-features"],
  ["官网支持信用卡或借记卡及 PayPal；发卡行需批准交易。","The website accepts eligible credit/debit cards and PayPal, subject to issuer approval.","https://support.grammarly.com/hc/en-us/articles/115000090072-Accepted-payment-methods"],
  ["Grammarly 公开其写作反馈和生成式 AI 的使用原则。具体底层模型版本仍待核实。","Grammarly publishes its approach to writing feedback and generative AI; exact underlying model versions remain unverified.","https://www.grammarly.com/ai/responsible-ai"],
  ["个人、团队和企业按适用套餐与服务条款使用；签约方为 Superhuman Platform Inc.。","Individuals, teams and enterprises use Grammarly under the applicable plan and terms; the contracting entity is Superhuman Platform Inc.","https://www.grammarly.com/terms"]
 ],
 "jasper": [
  ["官方提供限期试用，是否需要付款资料及试用结束时间以注册页为准。","A limited trial is available; signup confirms payment details and trial duration.","https://help.jasper.ai/hc/en-us/articles/18618674196891-Free-Trial"],
  ["Pro 订阅公开标价，Business 按团队需求报价。","Pro is publicly priced; Business is quoted to team requirements."]
 ],
 "writer": [
  ["Starter 计划列有 14 天免费试用。","Starter includes a 14-day trial.","https://writer.com/plans/"],
  ["Starter 按套餐计费，企业方案由销售报价。","Starter is plan-priced; enterprise offers are quoted.","https://writer.com/plans/"],
  null,
  null,
  ["WRITER 公布 Palmyra 模型系列，包括 Palmyra X6。","WRITER publishes its Palmyra family, including Palmyra X6.","https://writer.com/models/"]
 ],
 "photoroom": [
  ["Free Space 可用基础功能，生成和导出有限。","Free Spaces offer basic features with limited generation and exports.","https://help.photoroom.com/en/articles/6976012-what-are-photoroom-s-plans"],
  ["公开 Free、Pro、Max、Ultra 和企业方案，AI 与导出量随计划变化。","Free, Pro, Max, Ultra and enterprise are available, with plan-specific AI and export quotas."],
  null,
  ["网页支持信用卡、借记卡和部分账号／币种的 PayPal；API 计划须信用卡。","Web plans accept cards and eligible PayPal accounts/currencies; API plans require a credit card.","https://help.photoroom.com/en/articles/4163340-what-payment-methods-can-i-use"],
  null,
  ["官方帮助说明 Free Space 不可商用；商用先核对付费空间和素材条件。","Photoroom states that Free Spaces prohibit commercial use; check paid-plan and asset terms.","https://help.photoroom.com/en/articles/6976012-what-are-photoroom-s-plans"]
 ],
 "deepl": [
  ["网页翻译可免费使用，文档和 Pro 高级能力另有额度。","Free web translation is available with separate limits for documents and advanced features.","https://www.deepl.com/translator"],
  ["Translator Pro、Write Pro 和 API 按各自方案结算。","Translator Pro, Write Pro and the API have separate plans."],
  ["付费订阅只在帮助中心列出的国家和地区提供。","Paid plans are offered in the countries and regions listed by DeepL.","https://support.deepl.com/hc/en-us/articles/360020016339-Countries-and-regions-where-DeepL-paid-plans-are-available"],
  ["按套餐支持卡付款和部分转账选项。官方说明不支持 PayPal。","Cards and some bank-transfer options vary by plan. DeepL does not accept PayPal.","https://support.deepl.com/hc/en-us/articles/360020600420-Payment-methods"],
  null,
  ["商用和团队订阅按 Pro 许可及目的地地区合同条款执行。","Commercial and team use is governed by the applicable DeepL Pro license.","https://www.deepl.com/en/pro-license_embedded?region=us"]
 ],
 "veed": [
  ["有免费编辑档，可用的导出质量、水印和 AI 功能限额见价目。","A free editing tier is available; see plan limits for quality, watermarks and AI."],
  ["按创作者、专业及企业计划计价，席位和 AI 额度不同。","Creator, professional and enterprise plans have distinct seat and AI allowances."],
  null,
  ["可从网站开通订阅，帮助中心说明结账和账单管理流程。","Subscribe through VEED; its help center documents checkout and billing management.","https://support.veed.io/en/articles/11433566-how-to-subscribe-and-manage-your-subscription"],
  null,
  ["视频和素材的权利依适用服务条款及第三方素材许可而定。","Video and asset rights depend on the terms of use and third-party licenses.","https://www.veed.io/terms-of-use"]
 ],
 "captions": [
  ["官网列有 Free 档，模板和自动字幕等功能受限。","The pricing page lists a Free tier with feature limits."],
  ["付费档按订阅和 AI 用量分级；具体权益看对应平台套餐。","Subscription tiers differ by feature and AI usage; check entitlements on the relevant platform."]
 ],
};

export const PUBLISHER_FACTS = {
 "ibm-watsonx-ai": {legal:"International Business Machines Corporation",scope:"group_parent",year:"1911",listing:"listed_parent",source:"https://www.ibm.com/investor/help/general-faqs"},
 "nvidia-nim": {legal:"NVIDIA Corporation",scope:"group_parent",year:"1993",listing:"listed_parent",source:"https://www.nvidia.com/en-in/about-nvidia/corporate-timeline/",listingSource:"https://investor.nvidia.com/investor-resources/faqs/default.aspx"},
 "oracle-oci-generative-ai": {legal:"Oracle Corporation",scope:"group_parent",year:"1977",listing:"listed_parent",source:"https://www.oracle.com/corporate/",listingSource:"https://investor.oracle.com/faq/default.aspx"},
 "salesforce-agentforce": {legal:"Salesforce, Inc.",scope:"group_parent",year:"1999",listing:"listed_parent",source:"https://investor.salesforce.com/resources/investor-faqs/default.aspx"},
 "sap-joule": {legal:"SAP SE",scope:"group_parent",year:"1972",listing:"listed_parent",source:"https://www.sap.com/about/company/history.html",listingSource:"https://www.sap.com/investors/en/stock/basic-data.html"},
 "meta-ai": {legal:"Meta Platforms, Inc.",scope:"group_parent",year:"2004",listing:"listed_parent",source:"https://www.meta.com/about/company-info/",listingSource:"https://investor.atmeta.com/resources/default.aspx"},
 "apple-intelligence": {legal:"Apple Inc.",scope:"group_parent",year:"1976",listing:"listed_parent",source:"https://investor.apple.com/faq/default.aspx"},
 "photoroom": {legal:"PHOTOROOM SAS",scope:"service_operator",year:"2019",source:"https://www.photoroom.com/about",legalSource:"https://www.photoroom.com/legal",creator:{zh:"马蒂厄·鲁伊夫 · 埃利奥特·安德烈斯",en:"Matthieu Rouif · Eliot Andres",source:"https://www.photoroom.com/about"}},
 "deepl": {legal:"DeepL SE",scope:"service_operator",year:"2017",source:"https://www.deepl.com/en/about-us",legalSource:"https://www.deepl.com/en/publisher",creator:{zh:"亚罗斯瓦夫·库蒂沃夫斯基",en:"Jaroslaw Kutylowski",source:"https://www.deepl.com/en/about-us"}},
 "baidu-qianfan": {legal:"Baidu, Inc.",scope:"group_parent",year:"2000",listing:"listed_parent",source:"https://ir.baidu.com/shareholder-services/investor-faqs/"},
 "tencent-hunyuan": {legal:"Tencent Holdings Limited",scope:"group_parent",year:"1998",listing:"listed_parent",source:"https://www.tencent.net.cn/zh-cn/who-we-are/",creator:{zh:"马化腾（联合创始人之一）",en:"Pony Ma (co-founder)",source:"https://www.tencent.net.cn/zh-cn/team/ma-huateng-pony-ma/"}},
 "zhipu-bigmodel": {legal:"北京智谱华章科技股份有限公司",scope:"service_operator",year:"2019",listing:"listed_company",source:"https://www.zhipuai.cn/investor_relations/",listingSource:"https://www1.hkexnews.hk/listedco/listconews/sehk/2026/0331/2026033101550_c.pdf"},
 "glean": {legal:"Glean Technologies, Inc.",scope:"service_operator",year:"2019",source:"https://www.glean.com/about/glean-story",legalSource:"https://www.glean.com/legal",creator:{zh:"阿尔温德·贾因（联合创始人之一）",en:"Arvind Jain (co-founder)",source:"https://www.glean.com/authors/arvind-jain"}},
 "grammarly": {legal:"Superhuman Platform Inc.",scope:"service_operator",year:"2009",source:"https://www.grammarly.com/about",legalSource:"https://www.grammarly.com/terms"},
 "huggingface-inference-endpoints": {legal:"Hugging Face, Inc.",scope:"service_operator",source:"https://huggingface.co/terms-of-service"},
} as const;
