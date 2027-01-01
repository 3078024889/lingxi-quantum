/** Product-scoped observations from official pages. Null means further research is needed. */
export type PublishedFact = readonly [zh:string,en:string,source?:string];
export const PRODUCT_FACTS: Readonly<Record<string,readonly [
 free:PublishedFact|null,price?:PublishedFact|null,region?:PublishedFact|null,
 payment?:PublishedFact|null,models?:PublishedFact|null,commercial?:PublishedFact|null
]>>={
 "amazon-bedrock": [
  ["AWS 新账户可能获得 AWS 通用额度，Bedrock 抵扣资格取决于活动与账户计划。","New AWS accounts may qualify for AWS credits; Bedrock eligibility depends on the account plan and offer.","https://aws.amazon.com/free/"],
  ["Palmyra X5 API 示例：输入 US$3、输出 US$15／百万 Token。模型、区域及批量推理分别计费。", "Palmyra X5 API example: US$3 input and US$15 output per million tokens. Rates depend on model, region and inference mode.", "https://aws.amazon.com/bedrock/pricing/"],
  ["支持区域按模型、版本及推理方式分别列出。","Supported regions vary by model, version and inference mode.","https://docs.aws.amazon.com/bedrock/latest/userguide/models-region-compatibility.html"],
  ["通过 AWS 账单结算，AWS 提供符合条件发票的访客付款入口。","Billed through AWS Billing, which offers guest checkout for eligible invoices.","https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/guest-checkout.html"],
  ["官方区域矩阵按 Amazon Nova、Anthropic Claude 等模型列出支持情况。","The regional matrix lists models such as Amazon Nova and Anthropic Claude.","https://docs.aws.amazon.com/bedrock/latest/userguide/models-region-compatibility.html"],
  ["商用受 AWS 服务条款和所选模型的供应商条款约束，第三方模型可能另有许可条件。","Commercial use is subject to AWS service terms and the selected model provider's terms.","https://aws.amazon.com/service-terms/"]
 ],
 "ibm-watsonx-ai": [
  ["IBM Cloud 提供 Lite 方案，用量受模型和套餐上限限制。","IBM Cloud offers a Lite plan, with model and plan limits.","https://www.ibm.com/products/watsonx-ai/pricing"],
  ["Mistral Large 2512 API：输入 US$0.636、输出 US$1.908／百万 Token。IBM 按模型公布参考价，地区和税费另计。", "Mistral Large 2512 API: US$0.636 input and US$1.908 output per million tokens. IBM lists indicative model rates; locale and taxes may vary.", "https://www.ibm.com/products/watsonx-ai/pricing"],
  ["IBM Cloud 按区域提供，达拉斯、法兰克福等数据中心可用功能以官方区域表为准。","See the IBM Cloud regional matrix for Dallas, Frankfurt and other locations; features vary by region.","https://www.ibm.com/docs/en/watsonx/saas?topic=services-regional-availability-features"],
  ["即用即付 IBM Cloud 账户开通需要信用卡。组织管理员可以在账户的计费页升级套餐。","A pay-as-you-go IBM Cloud account requires a credit card; organization admins can upgrade from billing settings.","https://www.ibm.com/docs/en/watsonx/saas?topic=cloud-setting-up-account"],
  ["支持 IBM Granite 及其他模型，具体型号依部署区域和套餐。","Supported models include IBM Granite and others; exact availability depends on region and plan.","https://www.ibm.com/docs/en/watsonx/saas?topic=solutions-supported-foundation-models"],
  ["IBM、第三方和开源基础模型适用不同条款，部署前应查 IBM 的逐模型许可说明。","IBM, third-party and open models have different terms. Consult IBM's model-by-model license guidance before deployment.","https://www.ibm.com/docs/en/watsonx/saas?topic=solutions-terms-use"]
 ],
 "nvidia-nim": [
  ["NVIDIA Developer 提供开发和测试入口。正式生产部署适用单独授权。","NVIDIA Developer provides access for development and testing; production deployment has separate licensing.","https://docs.api.nvidia.com/nim/docs/product"],
  ["生产授权 NVIDIA AI Enterprise：US$4,500／GPU／年；部分云市场 US$1／GPU／小时，云实例另计。", "NVIDIA AI Enterprise production license: US$4,500/GPU/year; eligible cloud marketplaces offer US$1/GPU/hour plus instance charges.", "https://docs.nvidia.com/ai-enterprise/planning-resource/licensing-guide/pricing/"],
  ["可选 NVIDIA 托管推理，也可在自己的 GPU 或隔离环境部署支持的微服务。","Use NVIDIA-hosted inference or deploy eligible NIMs on your own GPUs or air-gapped infrastructure.","https://docs.nvidia.com/nemo/retriever/26.5.0/extraction/deployment-options/"],
  ["公开容器及企业生产方案按版本许可获取；NIM Certified 通过 NVIDIA AI Enterprise 授权。","Container and production entitlements vary by edition; NIM Certified is licensed through NVIDIA AI Enterprise.","https://docs.nvidia.com/nim/large-language-models/about-nim-llm/nim-offerings"],
  ["NIM 提供面向 LLM 和视觉语言模型的推理容器，可部署支持的 Llama 等模型。","NIM provides inference containers for supported LLMs and vision-language models, including Llama.","https://docs.nvidia.com/nim/large-language-models/latest/day-0/index.html"],
  ["开发测试权限与生产权限分开，生产版查 AI Enterprise 和底层模型许可。","Development and production rights are separate; review AI Enterprise and underlying model licenses.","https://docs.api.nvidia.com/nim/docs/product"]
 ],
 "oracle-oci-generative-ai": [
  ["Oracle Cloud 提供符合条件账户的限期试用额度。能否抵扣 OCI 生成式 AI 查账户交易条款。","Oracle Cloud offers trial credits to eligible accounts; check the offer for Generative AI eligibility.","https://docs.oracle.com/get-started/subscriptions-cloud/get-trial-or-subscription.html"],
  ["OCI 价目表按模型、Token 或专用集群资源列价。","OCI lists usage rates by model, tokens or dedicated cluster resources."],
  ["Oracle 公布各模型的服务端点和可用区域。","Oracle lists model endpoints and supported regions.","https://docs.oracle.com/en-us/iaas/Content/generative-ai/model-endpoint-regions.htm"],
  ["OCI 支持在账户管理中以信用卡升级按用量付费，也提供企业 Universal Credits 合同。","OCI supports upgrading to pay-as-you-go with a credit card; enterprise Universal Credits contracts are also available.","https://docs.oracle.com/en/cloud/get-started/subscriptions-cloud/ocpib/infrastructure-and-platform-services-iaas-paas-billing-guide.pdf"],
  ["OCI 分别列出受支持的 Meta Llama、Cohere 等预训练模型及其规格。","OCI documents supported pretrained models such as Meta Llama and Cohere, with specifications.","https://docs.oracle.com/en-us/iaas/Content/generative-ai/pretrained-models.htm"],
  ["Oracle 服务说明规定生成式 AI 的使用条件，不允许导出基础模型或微调模型的权重。","Oracle's service description governs usage and bars exporting weights for foundational or fine-tuned models.","https://www.oracle.com/contracts/docs/paas_iaas_universal_credits_3940775.pdf#page=258"]
 ],
 "salesforce-agentforce": [
  ["企业版及以上的 Salesforce 客户可通过 Foundations 获得 10 万 Flex Credits 免费额度，具体权益以订单为准。","Salesforce Enterprise Edition or above can get 100,000 free Flex Credits through Foundations, subject to the order terms.","https://help.salesforce.com/s/articleView?id=004811240&language=en_US&type=1"],
  ["官网标价 Flex Credits 为 US$500／10 万积分，也提供 US$2／次对话和按用户计费。","Salesforce lists US$500 per 100,000 Flex Credits, US$2 per conversation and per-user options.","https://www.salesforce.com/agentforce/pricing/"],
  ["Salesforce 公布的 AWS 实例覆盖美国、加拿大、德国、英国、瑞士、法国、意大利、瑞典、印度、日本、韩国、澳大利亚、印度尼西亚、新加坡、阿联酋和巴西。这里列的是实例所在地。","Salesforce lists AWS instances in the US, Canada, Germany, the UK, Switzerland, France, Italy, Sweden, India, Japan, South Korea, Australia, Indonesia, Singapore, the UAE and Brazil. These are hosting locations.","https://help.salesforce.com/s/articleView?id=000396615&language=en_US&type=1"],
  ["企业可通过 Salesforce 订单采购，发票问题由 Salesforce 账单团队处理。","Enterprise orders are handled by Salesforce; invoice questions go to its billing team.","https://help.salesforce.com/s/articleView?id=005036397&language=en_US&type=1"],
  ["代理经 Einstein Trust Layer 调用模型；部署应核对官方模型目录及适用 Salesforce 功能。","Agents use models through the Einstein Trust Layer; consult Salesforce's model catalog for the features you need.","https://help.salesforce.com/s/articleView?id=sf.copilot_trust.htm&language=en_US&type=5"],
  ["企业部署受 Salesforce AI 可接受使用政策约束。政策列有限制用途，以及部分代理场景的人工介入要求。","Enterprise deployment follows Salesforce's AI Acceptable Use Policy, including restricted uses and human oversight in some agent scenarios.","https://www.salesforce.com/en-us/wp-content/uploads/sites/4/documents/legal/Agreements/policies/ai-acceptable-use-policy.pdf#page=3"]
 ],
 "sap-joule": [
  ["符合条件的 SAP 云订阅包含 Joule Base，无额外费用。","Joule Base is included at no extra charge with eligible SAP cloud subscriptions.","https://www.sap.com/products/artificial-intelligence/pricing.html"],
  ["合资格 SAP 云订阅内 Joule 基础版额外费用为 US$0；Premium 按 AI Units 结算，企业查报价。", "Eligible SAP cloud subscriptions include Base AI at US$0 extra. Premium is billed in AI Units; enterprise pricing depends on the quote.", "https://www.sap.com/products/artificial-intelligence/pricing.html"],
  ["可用区域随 Joule 产品和 SAP 云服务而变，Joule Work 的地区和功能范围以版本文档为准。","Availability varies by Joule product and SAP cloud service; the Joule Work feature scope document lists its regions.","https://help.sap.com/doc/a5633aa2de7d40e595546ecc1efb13e0/CLOUD/en-US/Joule_Work_FSD.pdf"],
  ["可在 SAP Store 或通过 SAP 客户经理启用权益、采购 AI Units。","Obtain entitlements and AI Units through SAP Store or your SAP account executive.","https://www.sap.com/products/artificial-intelligence/pricing.html"],
  ["SAP AI Core 的 Generative AI Hub 提供模型目录及编排。Joule 产品中的具体选项按产品文档和租户配置确认。","SAP AI Core's Generative AI Hub provides a model catalog and orchestration. Confirm which options apply to your Joule product and tenant.","https://help.sap.com/docs/ai-launchpad/sap-ai-launchpad/generative-ai-hub?locale=en-US"],
  ["Joule Work 的使用权益按 SAP 订单、云软件通用条款及功能范围文件执行。","Joule Work entitlements are governed by the SAP order, general cloud software terms and feature scope documentation.","https://help.sap.com/doc/a5633aa2de7d40e595546ecc1efb13e0/CLOUD/en-US/Joule_Work_FSD.pdf"]
 ],
 "meta-ai": [
  ["Meta 将消费版 Meta AI 列为免费使用。功能因应用和地区而异。","Meta lists its consumer assistant as free to use; features vary by app and region.","https://ai.meta.com/meta-ai/assistant/"],
  ["US$0：消费版助手免费；企业或开发者服务单独计费。", "US$0 for the consumer assistant; business and developer services have separate billing.", "https://ai.meta.com/meta-ai/assistant/"],
  ["Meta 已公开在欧洲推出 Meta AI 应用功能；视频等能力因市场和使用入口而异。","Meta has rolled out Meta AI app features in Europe. Features such as video vary by market and entry point.","https://about.fb.com/news/2025/11/bringing-vibes-to-europe-a-new-way-to-create-share-and-play-in-the-meta-ai-app/"],
  ["消费版助手无需付费。","The consumer assistant requires no payment.","https://ai.meta.com/meta-ai/assistant/"],
  ["官网列出 Muse Spark，支持文本、图片和语音理解。","Meta identifies Muse Spark as the model for text, image and voice understanding.","https://ai.meta.com/meta-ai/assistant/"],
  ["Meta AI 助手适用 Meta AI 条款。生成内容按现状提供，消费端条款未明确授予通用商用许可。广告创意和开发者 API 应分别查其专项条款。","The consumer assistant follows Meta AI terms. Output is provided as is and the consumer terms do not expressly grant a general commercial license. Ad creatives and the developer API have separate terms.","https://www.facebook.com/legal/ai-terms"]
 ],
 "meta-muse": [
  ["可免费下载，免费用量有限。","Free download with a limited free allowance.","https://ai.meta.com/muse/download/"],
  ["免费用量用完后，可查看订阅或额外用量选项。","After the free allowance, Muse offers subscription or additional usage options.","https://faq.whatsapp.com/1135041965850388/"],
  ["提供桌面和手机应用，支持条件以官方入口为准。","Desktop and mobile apps are available. Check the official page for eligibility and availability.","https://ai.meta.com/muse/download/"],
  ["可通过账户查看升级入口，具体付款选项以结账页为准。","Check the upgrade option in the account for the available checkout methods.","https://faq.whatsapp.com/1135041965850388/"],
  ["Muse Spark。","Muse Spark.","https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/"],
  ["Muse 条款在登录后可查看。用于企业或商用场景前，请核对账户适用的条款。","The Muse terms require sign-in. Review the applicable terms for your account before business or commercial use.","https://muse.ai/terms"]
 ],
 "openai-codex": [
  ["部分 ChatGPT 方案含 Codex 用量，登录后可查看额度。","Codex usage is included in eligible ChatGPT plans. Sign in to see limits.","https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan"],
  ["适用 ChatGPT 方案含 Codex；Plus 为 US$20／月，使用额度随计划。", "Eligible ChatGPT plans include Codex. Plus is US$20/month, with plan-dependent usage limits.", "https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus"],
  ["提供桌面应用、编辑器扩展、命令行与云端。","Available through desktop, editor extension, CLI and cloud.","https://openai.com/codex/"],
  ["使用 ChatGPT 订阅。个人方案可在网页用信用卡或借记卡结账，应用内可经 Apple App Store 或 Google Play 订阅。","Uses a ChatGPT subscription. Personal plans accept credit or debit cards on the web, and can be billed through the Apple App Store or Google Play in the app.","https://help.openai.com/en/articles/10421635-multicurrency-billing"],
  ["可用编程模型以 Codex 的模型选择器为准。","See the Codex model picker for available coding models.","https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan"],
  ["按登录账户和工作区的 OpenAI 条款使用。","Use is governed by the OpenAI terms for the account and workspace.","https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan"]
 ],
 "apple-intelligence": [
  ["内置于符合条件的 Apple 设备，部分云端功能有每日用量限制。","Built into eligible Apple devices; some cloud-assisted features have daily usage limits.","https://support.apple.com/zh-cn/121115"],
  ["US$0：符合条件的 Apple 设备随系统更新免费提供；第三方模型及硬件另计。", "US$0 as a software update for eligible Apple devices. Hardware and third-party services have separate pricing.", "https://www.apple.com/newsroom/2024/10/apple-intelligence-is-available-today-on-iphone-ipad-and-mac/"],
  ["受设备、系统、语言和账户地区限制。Apple 中国支持页列明中国大陆启用条件。","Availability depends on device, OS, language and account region; Apple documents restrictions for mainland China.","https://support.apple.com/zh-cn/121115"],
  ["Apple Intelligence 随符合要求的设备和系统提供。通过 Siri 接入的 ChatGPT 可选关联订阅，按第三方账户结算。","Apple Intelligence is included on eligible hardware and software. Siri's optional ChatGPT account link may use a separate subscription.","https://support.apple.com/en-us/121115"],
  ["Apple Foundation Models 驱动端侧和云端功能，部分请求可选择交由 ChatGPT 处理。","Apple Foundation Models power on-device and cloud features, with optional ChatGPT access for some requests.","https://support.apple.com/en-us/121115"],
  ["生成内容使用需遵守 Apple 智能使用条款，第三方集成另有条款。","Use of generated content is governed by Apple Intelligence Usage Terms and any applicable third-party terms.","https://support.apple.com/en-us/148587"]
 ],
 "huggingface-inference-endpoints": [
  ["专属 Endpoints 需先设有效付款方式。另一个产品 Inference Providers 的免费额度不能用于专属端点。","Dedicated Endpoints require a valid payment method. Inference Providers credits apply to a separate product.","https://huggingface.co/docs/inference-endpoints/main/guides/access"],
  ["AWS Intel Sapphire Rapids x1：US$0.033／实例小时（1 vCPU、2 GB）；按实例规格和副本运行时间结算。", "AWS Intel Sapphire Rapids x1 costs US$0.033 per instance-hour (1 vCPU, 2 GB). Billing depends on instance size and replica uptime.", "https://huggingface.co/docs/inference-endpoints/pricing"],
  ["可用区域随云厂商、硬件及配额而异，部署时选择。","Deployment regions depend on provider, hardware and quota.","https://huggingface.co/docs/huggingface_hub/main/guides/inference_endpoints"],
  ["支持信用卡结算、企业合同开票及适用的云市场账单。","Billing options include card, enterprise invoicing and eligible cloud marketplaces.","https://huggingface.co/docs/hub/billing"],
  ["支持部署兼容的 Transformers、Diffusers 等 Hub 模型，可用自定义容器。","Deploy compatible Transformers or Diffusers models from the Hub, or use a custom container.","https://huggingface.co/docs/huggingface_hub/main/guides/inference_endpoints"],
  ["可创建专属生产端点，模型商用权利应逐项查 Hub 模型卡许可证。","Dedicated endpoints support production workloads; check each model card for its license.","https://huggingface.co/docs/huggingface_hub/main/guides/inference_endpoints"]
 ],
 "databricks-foundation-model-apis": [
  ["Databricks Free Edition 可在配额内试用支持的模型服务端点，官方明确限定非商业用途。","Databricks Free Edition includes supported model serving endpoints subject to quotas and is limited to non-commercial use.","https://docs.databricks.com/gcp/en/getting-started/free-edition-limitations"],
  ["即用即付 Kimi K3.1 Pro：输入 28.571、输出 142.857、缓存读取 2.857 DBU／百万 Token。DBU 单价按区域和账户。", "Kimi K3.1 Pro pay per token: 28.571 input, 142.857 output and 2.857 cached-read DBUs per million tokens. DBU prices depend on region and account.", "https://www.databricks.com/product/pricing/foundation-model-serving"],
  ["工作区云区域和模型共同决定可用范围。","Availability depends on workspace cloud region and model.","https://docs.databricks.com/aws/en/unity-gateway/model-region-availability"],
  ["按量调用进入工作区的 Databricks 账单；预置吞吐量作为另一计费方式。","Pay-per-token calls are billed through Databricks; provisioned throughput has a separate billing model.","https://docs.databricks.com/aws/en/machine-learning/foundation-model-apis/"],
  ["支持模型随工作区云与区域变化，官方列表按模型和支持模式区分。","The supported model catalog varies by cloud and region and identifies serving modes.","https://docs.databricks.com/aws/en/unity-gateway/model-region-availability"],
  ["模型适用条款各异。Google 模型专属条款限制使用模型或输出开发竞品。","Model terms vary. Google's model-specific terms restrict building competing products from the model or its outputs.","https://docs.databricks.com/aws/en/assets/files/databricks-google-model-terms-6db0ab595a18c7aa7ad03933decaf450.pdf"]
 ],
 "snowflake-cortex-ai": [
  ["Snowflake 提供试用，Cortex 是否可用取决于试用账户及所在区域。","Snowflake offers a trial; Cortex availability depends on the trial account and region.","https://signup.snowflake.com/"],
  ["AI 敏感数据分类示例：每百万输入 0.15、输出 1.2 AI Credits（GPT-5 mini）；积分金额随合同和地区。", "AI Sensitive Data Classification with GPT-5 mini: 0.15 input and 1.2 output AI Credits per million tokens. Credit value varies by contract and region.", "https://www.snowflake.com/legal/creditconsumptiontable-2/#page=23"],
  ["官方按函数与模型列出区域，并说明跨区域推理。","Snowflake lists availability by function and model and documents cross-region inference.","https://docs.snowflake.com/en/user-guide/snowflake-cortex/llm-functions"],
  ["Snowflake 账户账单按购买方式结算，帮助中心可查付款记录。","Snowflake payment depends on how the account was purchased; billing history is available to account admins.","https://docs.snowflake.com/en/user-guide/billing-payment-history"],
  ["Cortex 文档按模型列地区、上下文和能力，包含 Claude、Llama 等系列。","Cortex lists model regions, context lengths and capabilities, including Claude and Llama models.","https://docs.snowflake.com/en/user-guide/snowflake-cortex/llm-functions"],
  ["Cortex AI 受 Snowflake AI 条款约束，接入第三方开源模型时还需查看对应许可和可接受使用政策。","Cortex AI follows Snowflake's AI terms; third-party open models may also carry model-specific license and acceptable-use terms.","https://docs.snowflake.com/en/en/guides-overview-ai-features"]
 ],
 "cohere-model-api": [
  ["提供限速的评估 API Key，适用于试用。","Rate-limited trial API keys are available for evaluation.","https://docs.cohere.com/docs/rate-limits"],
  ["Cohere 直连 Parse 5.1 为 US$1／千页。生成、向量嵌入和重排序分别按模型及用量计费。","Direct Cohere Parse 5.1 costs US$1 per 1,000 pages. Generation, embeddings, and reranking have separate rates.","https://docs.cohere.com/v2/changelog#december-16-2026"],
  ["Cohere 为 Model Vault 单列可用区域；直接 API 与云渠道的范围应分别核对。","Cohere publishes Model Vault regions; direct API and cloud-provider availability should be checked separately.","https://docs.cohere.com/v2/docs/model-vault/regions"],
  ["从 Dashboard 的 API Keys 页面升级生产 Key 并管理用量账单；企业部署可询价。","Upgrade to a production key in the dashboard and manage usage billing there; contact sales for enterprise deployment.","https://docs.cohere.com/docs/cohere-faqs"],
  ["Command、Embed 与 Rerank 分别覆盖生成、向量嵌入及重排序。","Command, Embed and Rerank cover generation, embedding and reranking."],
  ["试用 Key 用于评估；正式应用需使用生产 Key 并遵守条款。","Trial keys are for evaluation; production applications require a production key and applicable terms.","https://docs.cohere.com/docs/going-live"]
 ],
 "stability-ai-developer-platform": [
  ["官方 API 首页显示新账户获赠 25 积分，注册无须信用卡。","The API homepage advertises 25 credits for new accounts, with no card required to register.","https://platform.stability.ai/"],
  ["API 每积分 US$0.01。Stable Audio 3.0 每次成功生成使用 8 积分，每启用一个 Signature Model 另加 2 积分。图像请求按具体端点计费。","API credits cost US$0.01 each. Stable Audio 3.0 uses eight per successful generation, plus two for each Signature Model used. Images are billed by endpoint.","https://docs.stability.ai/pricing"],
  ["英国、欧盟和瑞士用户与 Stability AI Ltd 签约；其他地区与 Stability AI US Services Corporation 签约。API 账号仍须满足当地条件。","UK, EU and Swiss users contract with Stability AI Ltd; users elsewhere contract with Stability AI US Services Corporation. API eligibility remains subject to local rules.","https://stability.ai/terms-of-service"],
  ["开发者平台使用独立 API Credits，其他 Stability 产品的点数不能通用。","The developer platform uses separate API credits; credits from other Stability products do not transfer.","https://kb.stability.ai/knowledge-base/credit-usage-across-our-products"],
  ["Stable Image Ultra、Core 与 Stable Diffusion 系列按端点提供。","Stable Image Ultra, Core and Stable Diffusion models are available through specific endpoints."],
  ["API 条款明确，法律允许时，用户与 Stability 之间的生成内容权利归用户。使用输出仍受可接受使用政策、第三方素材及模型条款约束。","Under the API terms, as between Stability and the user, the user owns the output to the extent permitted by law. Acceptable-use and third-party rights still apply.","https://stability.ai/terms-of-service"]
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
  ["TokenHub 个人版 CNY ¥1／20 积分。混元各模型输入、输出和缓存抵扣按型号；按量价另列。", "TokenHub personal plans sell 20 credits for CNY 1. Hunyuan usage depends on model, input, output and cache. Pay-as-you-go is separate.", "https://cloud.tencent.com/document/product/1823/133811"],
  ["中国站 TokenHub 与腾讯云国际站使用各自的服务文档及开通流程。","Mainland TokenHub and Tencent Cloud International have separate documentation and activation flows.","https://cloud.tencent.com/document/product/1823/131382"],
  ["腾讯云账户可在线充值，具体方式以账户类型与充值页为准。","Tencent Cloud supports online top-ups; methods depend on the account type and checkout.","https://cloud.tencent.com/document/product/555/7425"],
  ["混元文本、图像和多模态模型按 TokenHub 模型目录及开通状态提供。","Hunyuan text, image and multimodal models depend on the TokenHub catalog and activation status.","https://cloud.tencent.com/product/tokenhub"],
  ["云服务使用受腾讯云服务协议和模型适用条款约束。","Cloud use is governed by the Tencent Cloud service agreement and applicable model terms.","https://cloud.tencent.com/document/product/301/1967"]
 ],
 "moonshot-kimi-api": [
  ["国内注册并通过认证的新用户可获 ¥15 试用券。官方说明该券不能用于 Kimi K3。","New China-platform accounts that finish verification receive a CNY 15 trial voucher. The voucher excludes Kimi K3.","https://www.kimi.com/help/kimi-api/api-free-trial"],
  ["按模型、输入输出和缓存命中分别标价，采用 API 用量计费。","API rates are itemized by model, input/output and cache usage where applicable."],
  ["此条目针对国内开放平台。开发者须按个人或企业流程完成认证；企业认证使用对公打款核验。","This entry covers the China platform. Developers complete individual or corporate verification; businesses verify a company-account transfer.","https://www.kimi.com/help/kimi-api/api-account-and-auth"],
  ["国内平台支持微信支付和支付宝扫码充值。试用券用完后从账户充值余额扣费。","The China platform accepts WeChat Pay and Alipay QR top-ups. API use draws down the prepaid balance after trial credits are exhausted.","https://www.kimi.com/help/kimi-api/api-billing-and-finance"],
  ["Kimi 模型的版本及能力以开放平台价目与模型文档为准。","The API pricing and model documentation list available Kimi models."],
  ["国内平台发布用户服务协议，涵盖知识产权及使用规范。特定模块和付费服务适用相应专项协议，商用接入时应一并核对。","The China platform publishes terms covering intellectual property and acceptable use. Feature-specific and paid-service terms also apply where relevant.","https://platform.kimi.com/docs/agreement/userservice"]
 ],
 "zhipu-bigmodel": [
  ["可在价目表识别标为免费的模型；活动赠额、有效期和限速以控制台权益为准。","Models labeled free appear on the price page; promotional credits, expiry and rate limits are account-specific."],
  ["国内 BigModel 公开模型输入、输出及缓存计价。单价和套餐按型号查价目。","Mainland BigModel publishes price schedules by model, input/output and cache usage where applicable."],
  ["国内入口为 BigModel 平台。地区、认证及资格以相应账号入口为准。","BigModel is the mainland platform; account, identity and region requirements are shown at signup.","https://open.bigmodel.cn/"],
  ["公开计费说明列出账户现金余额和第三方支付购买。具体渠道以订单结算页为准。","Billing documentation lists account cash balances and third-party checkout. Check the order page for the available payment method.","https://docs.bigmodel.cn/cn/guide/platform/equity-explain"],
  ["智谱平台提供 GLM 文本、视觉和语音等模型，按模型品类单独列价。","The platform offers GLM text, vision and voice models with separate pricing."],
  ["阿里云市场上的智谱 API 企业采购受云市场服务商协议、专用条款及订购单约束。","The Alibaba Cloud Marketplace listing for Zhipu's enterprise API follows the vendor agreement, service terms and order.","https://market.aliyun.com/product/protocol.htm?code=cmgjllm00073507"]
 ],
 "minimax-api": [
  ["国际价表列出 MiniMax H3 的前 5 张图免费；文本和语音按各自价表计费。","The international price table includes the first five H3 images at no charge; text and speech have separate rates.","https://platform.minimax.io/subscribe/token-plan?tab=api-enterprise"],
  ["MiniMax-M3（输入不超过 512k）：每百万 Token 输入 US$0.30、输出 US$1.20、缓存读取 US$0.06。", "MiniMax-M3 (up to 512k input): US$0.30 input, US$1.20 output and US$0.06 cache reads per million tokens.", "https://platform.minimax.io/docs/pricing/overview"],
  ["该条目指 MiniMax 国际开放平台；其付费协议适用于通过国际平台采购的服务。","This entry covers the international MiniMax platform; its paid-services terms apply to purchases on that platform.","https://platform.minimax.io/protocol/paid-agreement"],
  ["API 支持账户充值按量扣费、购买资源包；Token Plan 可按订阅结算。","API customers can fund a prepaid balance or buy resource packages; Token Plans are available by subscription.","https://platform.minimax.io/protocol/paid-agreement"],
  ["官方套餐列出 MiniMax-M3、M2.7 和 speech-2.8-hd，图片等型号以 API 文档为准。","Official plans list MiniMax-M3, M2.7 and speech-2.8-hd; see the API docs for image and other models.","https://platform.minimax.io/subscribe/token-plan?tab=api-enterprise"],
  ["调用国际 API 适用 MiniMax 服务条款及所购套餐权益，付费方案另有专项协议。","International API use is subject to MiniMax's terms and the purchased plan; paid services have a separate agreement.","https://platform.minimax.io/protocol/terms-of-service"]
 ],
 "cerebras-inference": [
  ["开发者添加有效付款方式后可领取一次性 US$5 推广额度，激活后 30 天过期。额度用完后需另购。","Developers can claim a one-time US$5 credit after adding a valid payment method. It expires 30 days after activation; further use requires a separate purchase.","https://www.cerebras.ai/pricing"],
  ["自助付费按 Token 计费，专用企业容量可询价。","Self-service usage is billed per token; dedicated enterprise deployments are quoted.","https://www.cerebras.ai/pricing"],
  ["有共享推理、专用端点及本地部署三种方式；选购时按所选部署确认处理地区。","Cerebras offers shared inference, dedicated endpoints and on-premises deployments; confirm residency for the chosen configuration.","https://www.cerebras.ai/glossary/what-is-cerebras-inference-and-how-does-it-compare-with-gpu-based-inference"],
  ["自助 API 可在计费页用信用卡充值；企业专用容量须联系销售。","Self-serve API usage supports credit-card deposits from Billing; dedicated enterprise capacity is available through sales.","https://www.cerebras.ai/blog/cerebras-inference-now-available-via-pay-per-token"],
  ["公开价目列有 GPT-OSS；其他可用型号以服务目录及套餐为准。","The public pricing lists GPT-OSS; other models depend on the service catalog and plan.","https://www.cerebras.ai/pricing"],
  ["云 API 受 Cerebras Cloud 条款约束。生产容量、支持和服务条件可在企业订单中核对。","The API is governed by Cerebras Cloud terms; confirm production capacity and support in the enterprise order.","https://cloud.cerebras.ai/terms"]
 ],
 "sambanova-cloud": [
  ["官网有 Free 层，但目前页面写明首次调用须加付款方式并购买 Credits。","The listed Free tier currently directs users to add a payment method and buy credits before first requests.","https://cloud.sambanova.ai/plans"],
  ["GLM-5.3：输入 US$2.80、输出 US$8.80、缓存输入 US$0.14／百万 Token。", "GLM-5.3 costs US$2.80 input, US$8.80 output and US$0.14 cached input per million tokens.", "https://cloud.sambanova.ai/plans/pricing"],
  ["提供 SambaCloud 托管 API；企业可另行选择专用部署或本地 SambaStack。","SambaCloud offers a hosted API; dedicated and on-premises SambaStack deployments are sold separately.","https://sambanova.ai/solutions/ai-natives-enterprises"],
  ["在云平台绑定付款方式后购买 Credits。","Credits can be purchased after a payment method is added.","https://cloud.sambanova.ai/plans"],
  ["官方文档列出开放模型，包括 DeepSeek-R1；API 可列出账户当前可用型号。","The catalog includes open models such as DeepSeek-R1; the API lists available models for the account.","https://sambanova.ai/blog/introducing-the-sambanova-sdk"],
  ["自助云服务适用 SambaCloud 服务协议；本地部署及模型使用许可按相应条款执行。","Self-serve cloud use is governed by the SambaCloud agreement; deployment and model licensing have separate terms.","https://sambanova.ai/cloud-end-user-license-agreement"]
 ],
 "ai21-studio": [
  ["AI21 条款允许按活动提供限期评估产品，具体可用试用以账号或销售确认为准。","AI21's terms allow time-limited evaluations when offered; confirm trial access with your account or sales.","https://lp.ai21.com/hubfs/resources/AI21-Models-Terms-of-Service.pdf#page=4"],
  ["企业部署及云采购请询价，模型和云渠道分别定价。","Request a quote for enterprise deployment; models and cloud channels have separate pricing.","https://www.ai21.com/contact-sales/"],
  ["产品支持托管、云市场及企业部署，地区取决于渠道和部署选项。","Hosted, marketplace and enterprise deployments are available; region depends on the channel and deployment.","https://www.ai21.com/deployment/"],
  ["企业购买由订单及适用费用条款确定；云市场渠道按其订单结算。","Business purchases follow the order and applicable fee terms; marketplace purchases follow their channel order.","https://lp.ai21.com/hubfs/resources/AI21-Models-Terms-of-Service.pdf"],
  ["Jamba 系列提供长上下文。部署支持以产品页为准。","The Jamba family supports long context; deployment options are listed by AI21.","https://www.ai21.com/jamba/"],
  ["企业应用须符合 AI21 模型条款及负责任使用政策。","Enterprise use is subject to AI21 model terms and responsible-use requirements.","https://www.ai21.com/terms-policies/terms-of-use/"]
 ],
 "jina-embeddings": [
  ["官方商业授权文档列有 100 万 Token 的模型评估额度。","Jina's commercial license documentation lists one million tokens for model evaluation.","https://jina.ai/COMMERCIAL-LICENSE-TERMS.pdf"],
  ["Jina API 标准包 US$50／10 亿 Token，折合 US$0.05／百万 Token；嵌入端点计输入量。", "The standard Jina API pack costs US$50 per billion tokens (US$0.05 per million). Embeddings count input tokens.", "https://jina.ai/api-dashboard/pricing/"],
  ["Jina 自助结算币种按账单地区确定，可能为美元、欧元或当地币种。此规则适用于付款，直接 API 服务范围须另行向厂商确认。","Self-serve billing currency depends on billing location, including USD, EUR or other currencies. Confirm direct API availability separately with Jina.","https://jina.ai/reranker/"],
  ["自助计费通过 API Key & Billing 管理，可启用信用卡自动充值；企业采购可联系销售询问发票及采购单。","Self-serve billing and card auto top-ups are managed under API Key & Billing. Contact sales for invoicing and purchase orders.","https://jina.ai/reader/"],
  ["Reader、Embeddings 和 Reranker 分别处理网页读取、向量编码及结果重排序。","Reader, Embeddings and Reranker handle web extraction, embedding and reranking respectively.","https://jina.ai/"],
  ["Jina Embeddings v3 的模型卡列出专门许可。商业部署可向 Jina 询价，托管 API 的条款单独核对。","Consult the Jina Embeddings v3 model card and contact Jina for commercial deployment; hosted API terms are separate.","https://huggingface.co/jinaai/jina-embeddings-v3"]
 ],
 "voyage-ai": [
  ["多款嵌入模型的前 2 亿 Token 免费，其他模型阈值在官方表内单列。","Several embedding models include the first 200 million tokens free; other thresholds vary by model.","https://docs.voyageai.com/docs/pricing"],
  ["voyage-3.5-lite US$0.02／百万 Token；voyage-3.5 US$0.06／百万 Token。按 API Key 所属账户计费。", "voyage-3.5-lite is US$0.02 and voyage-3.5 is US$0.06 per million tokens. Usage is billed to the API key account.", "https://docs.voyageai.com/docs/pricing"],
  ["AWS Marketplace 提供 Voyage 模型部署渠道，可在对应商品页核对可选地区；直接 API 与 AWS 部署分别核对。","Voyage models are offered through AWS Marketplace; verify the selected AWS listing and the direct API separately.","https://docs.voyageai.com/docs/aws-marketplace-voyage"],
  ["API 账单支持预付额度，需先绑定付款方式，充值余额抵扣月度用量。","API billing supports prepaid credits. A payment method on file is required, and credits offset the monthly bill.","https://docs.voyageai.com/docs/faq"],
  ["包含 voyage-4、voyage-context-4、voyage-code-3、重排序和多模态型号。","The catalog includes voyage-4, voyage-context-4, voyage-code-3, rerankers and multimodal models.","https://docs.voyageai.com/docs/pricing"],
  ["服务条款可在账户后台 Organization 的 Terms of Service 查阅；AWS 渠道按其商品条款执行。","Review the account's Terms of Service under Organization; AWS purchases follow the applicable listing terms.","https://docs.voyageai.com/docs/faq"]
 ],
 "pinecone": [
  ["Starter 方案免费，规模与流量等各有上限。","Starter is free with capacity and usage limits."],
  ["Builder US$20／月；Standard 最低 US$50／月，超额按用量计费。", "Builder is US$20/month; Standard has a US$50/month minimum, with additional usage billed by consumption.", "https://www.pinecone.io/pricing/"],
  ["索引在创建时选择云提供商和地区；既有索引不能直接切换所在地区。","Choose a cloud and region when creating an index; existing indexes cannot be moved in place.","https://docs.pinecone.io/reference/api/2025-10/control-plane/configure_index"],
  ["Standard 和 Enterprise 可从 AWS Marketplace 采购并合并到 AWS 账单。","Standard and Enterprise plans can be purchased through AWS Marketplace and consolidated into the AWS bill.","https://www.pinecone.io/blog/pinecone-aws-marketplace/"],
  ["Pinecone Inference 另提供嵌入与重排序，数据库可使用自己的向量。","Pinecone Inference offers embedding and reranking; the database also accepts externally generated vectors.","https://www.pinecone.io/blog/pinecone-inference/"],
  ["企业云服务受订阅主协议约束。推理等 AI 功能另有附加条款，要求独立评估模型输出。","Enterprise cloud use follows the subscription agreement. AI services have additional terms, including independent evaluation of model output.","https://www.pinecone.io/legal/Pinecone_AI_Services_Addendum.pdf#page=1"]
 ],
 "weaviate": [
  ["托管数据库及 Query Agent 有免费层。数据库免费档无需信用卡、无固定到期时间。","The managed database and Query Agent have free tiers. The free database tier needs no card and has no fixed expiry.","https://weaviate.io/blog/weaviate-free-tier"],
  ["托管 Flex 从 US$45／月起，按量计费；另有 US$0 免费数据库。", "Managed Flex starts at US$45/month with usage billing; a free US$0 database is also available.", "https://weaviate.io/pricing"],
  ["Weaviate Shared Cloud 可部署在 AWS 或 Google Cloud 的指定地区，创建数据库时可查看实际可选地区。","Weaviate Shared Cloud runs in selected AWS or Google Cloud regions listed when you create a database.","https://docs.weaviate.io/cloud/manage-clusters/create"],
  ["Weaviate Cloud 提供账户账单，以及适用的 AWS Marketplace 采购入口。","Weaviate Cloud offers account billing and an eligible AWS Marketplace purchase route.","https://docs.weaviate.io/deploy/installation-guides/aws-marketplace"],
  ["向量数据库支持连接外部嵌入模型，也可导入自行生成的向量。","The vector database can connect to external embedding models or store vectors you generate.","https://docs.weaviate.io/cloud"],
  ["开源自托管与托管云使用不同协议；云服务适用自助服务条款。","Self-hosted open source and managed Cloud are governed separately; Cloud uses self-service terms.","https://weaviate.io/service/weaviate-cloud-agreement"]
 ],
 "qdrant": [
  ["Qdrant Cloud 提供免费集群用于起步，规格和可选区域有限。","Qdrant Cloud offers a limited free cluster.","https://qdrant.tech/documentation/cloud/getting-started/"],
  ["Qdrant Cloud 免费集群 US$0，含 1 GB RAM；托管付费集群按资源配置计费。", "Qdrant Cloud has a US$0 cluster with 1 GB RAM. Paid managed clusters are priced by resources.", "https://try.qdrant.tech/no-pricing-minimums"],
  ["云集群可选提供商与区域因套餐而异，在新建集群页核对。","Cloud provider and region options vary by plan; check when creating a cluster.","https://qdrant.tech/documentation/cloud/create-cluster/"],
  ["Qdrant Cloud 账单和付款方式由组织账号管理；自托管版另按其软件许可使用。","Manage Qdrant Cloud payments and invoices from the organization account; self-hosted software has separate licensing.","https://qdrant.tech/documentation/cloud/pricing-payments/"],
  ["核心产品是向量库，向量可由业务选用的模型生成再存储。","The core product is a vector database that can store vectors generated by your choice of model.","https://qdrant.tech/documentation/cloud/getting-started/"],
  ["开源服务端采用 Apache 2.0；托管云另按服务协议使用。","The open-source server uses Apache 2.0; managed Cloud has its own service agreement.","https://github.com/qdrant/qdrant/blob/master/LICENSE"]
 ],
 "zilliz-cloud": [
  ["Cloud 有免费层，企业试用另列启动额度和资格。","Cloud offers a free tier, with separate terms for enterprise trial credits."],
  ["Serverless 写入 US$4／百万写入 vCU；读取、存储和附加项分别计费。", "Serverless writes are US$4 per million write vCUs. Reads, storage and add-ons are billed separately.", "https://docs.zilliz.com/docs/serverless-cluster-cost"],
  ["官方列出供应商、地区及集群规格的支持矩阵。","The official region matrix details provider and cluster availability.","https://docs.zilliz.com/docs/cloud-providers-and-regions"],
  ["支持信用卡或适用的云市场账单。","Credit card or supported cloud marketplace billing is available.","https://zilliz.com/pricing"],
  ["托管 Milvus 向量数据库，可接入不同嵌入模型生成的向量。","Managed Milvus can index vectors generated by different embedding models.","https://zilliz.com/"],
  ["托管 Zilliz Cloud 受云服务协议约束，生产和高级功能权限随部署方案而变。","Hosted Zilliz Cloud is subject to its cloud agreement and plan-specific production entitlements.","https://docs.zilliz.com/docs/select-zilliz-cloud-service-plans"]
 ],
 "vercel-ai-gateway": [
  ["团队有免费的模型调用额度，额度和模型限额按官方说明。","Teams receive limited free model credits with documented rate limits."],
  ["购买 AI Gateway Credits 后按供应商标价计费，成本因模型而异。","Buy AI Gateway credits and pay provider list rates, which vary by model."],
  ["默认全球路由。支持的模型和供应商可指定在美国或欧盟推理，不可用时请求失败。","Global routing is the default. With eligible models and providers, requests can be pinned to the US or EU and fail if that region is unavailable.","https://vercel.com/changelog/regional-inference-now-available-on-ai-gateway"],
  ["用 Vercel 账户购买 AI Gateway Credits 计费。","AI Gateway bills through Vercel account credits."],
  ["模型目录可按模型厂商或推理服务商查看，具体型号和费率分别展示。","The model catalog shows models and rates by lab or inference provider.","https://vercel.com/ai-gateway/models/labs"],
  ["使用 AI Gateway 的第三方模型还要遵守对应供应商条款。","Third-party models accessed through AI Gateway are subject to their providers’ terms.","https://vercel.com/legal/ai-product-terms"]
 ],
 "kagi-assistant": [
  ["Kagi 试用可能包含有限 Assistant 交互，资格和数量见计划页。","Kagi trials may include limited Assistant interactions; see the current plan details.","https://help.kagi.com/kagi/plans/plan-types.html"],
  ["Kagi Ultimate US$25／月（未税），含高级模型。Professional 和 Ultimate 的助手用量不同。", "Kagi Ultimate is US$25/month before tax with premium models. Assistant usage varies by plan.", "https://help.kagi.com/kagi/plans/plan-types.html"],
  ["官方助手适用于 Kagi 会员，入口包含网页及浏览器工具。账号能否订阅需核对所在市场的结算条件。","Kagi makes the Assistant available to members through its website and browser shortcuts. Check local subscription eligibility at checkout.","https://help.kagi.com/kagi/ai/assistant.html"],
  ["官方支付页按银行卡及其他渠道列出购买方式，各账户可用选项以结账页为准。","Kagi lists cards and other methods; available options depend on the account checkout.","https://help.kagi.com/kagi/plans/payment-methods.html"],
  ["可用模型随套餐和 Assistant 配置而定。帮助中心列出切换方式。","Models vary by plan and Assistant configuration; the help center explains how to switch.","https://help.kagi.com/kagi/ai/assistant.html"],
  ["助手随 Kagi 会员提供，AI 使用量和相关使用规则适用官方公平使用政策。商业系统可单独核对 API 许可。","The Assistant is offered to Kagi members and follows its AI fair-use policy. Review the API terms separately for commercial integrations.","https://help.kagi.com/kagi/ai/assistant.html"]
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
  ["开发者通过 MCP 可免账号测试 Web Search API，每日 100 次；个人助手免费计划的权益另看订阅表。","The developer Web Search API allows 100 free daily queries through MCP without an account. Assistant plan limits are separate.","https://you.com/pricing"],
  ["Web Search API Standard US$5／千次调用；搜索、抽取和推理各自计费。", "Web Search API Standard is US$5 per 1,000 calls. Search, extraction and inference have separate rates.", "https://you.com/pricing/web-search-apis"],
  ["团队与企业协议列有美国禁运地区和出口管制限制；个人产品按其适用条款。","The business agreement restricts U.S.-embargoed destinations and regulated exports; separate terms apply to consumer products.","https://home.you.com/hubfs/Legal/You.com%20MSA%20Online%20%28August%202024%29.pdf#page=10"],
  ["开发者 API 按调用量结算，支持自动充值。团队订单依合同约定，可按协议采用卡付款或扣款方式。","Developer APIs offer usage billing and auto top-ups. Business purchases follow the order, with card or direct-debit options referenced in the agreement.","https://home.you.com/hubfs/Legal/You.com%20MSA%20Online%20%28August%202024%29.pdf#page=5"],
  ["Pro 及以上可调用官方目录列出的多家模型，包括 Mistral；组织隐私设置会影响可用清单。","Pro and higher plans offer the models in the official catalog, including Mistral; organization privacy settings may limit selection.","https://support.you.com/kb/s/article/Available-LLMs"],
  ["团队和企业服务的内部使用及授权范围按订购协议执行。","Internal use and license scope for business services are governed by the purchase agreement.","https://home.you.com/hubfs/Legal/You.com%20MSA%20Online%20%28August%202024%29.pdf"]
 ],
 "grammarly": [
  ["Free 支持基础校对和语气查看，计划表列有 100 次 AI 提示。","Free includes basic corrections, tone feedback and 100 AI prompts.","https://www.grammarly.com/plans"],
  ["Pro US$30／席位／月，或 US$144／席位／年。", "Pro is US$30/member/month or US$144/member/year.", "https://support.grammarly.com/hc/en-us/articles/115000090011-How-much-does-Grammarly-Pro-cost"],
  ["核心写作功能覆盖网站、桌面、浏览器和手机端。生成式功能还取决于组织管理员、账户及客户端设置。","Core writing features span web, desktop, extensions and mobile; generative AI can depend on administrator, account and client settings.","https://support.grammarly.com/hc/en-us/articles/15509056440461-I-can-t-use-Grammarly-s-generative-AI-features"],
  ["官网支持信用卡或借记卡及 PayPal；发卡行需批准交易。","The website accepts eligible credit/debit cards and PayPal, subject to issuer approval.","https://support.grammarly.com/hc/en-us/articles/115000090072-Accepted-payment-methods"],
  ["Grammarly 公开其写作反馈和生成式 AI 的使用原则。具体底层模型版本仍待核实。","Grammarly publishes its approach to writing feedback and generative AI; exact underlying model versions remain unverified.","https://www.grammarly.com/ai/responsible-ai"],
  ["个人、团队和企业按适用套餐与服务条款使用；签约方为 Superhuman Platform Inc.。","Individuals, teams and enterprises use Grammarly under the applicable plan and terms; the contracting entity is Superhuman Platform Inc.","https://www.grammarly.com/terms"]
 ],
 "jasper": [
  ["官方提供限期试用，是否需要付款资料及试用结束时间以注册页为准。","A limited trial is available; signup confirms payment details and trial duration.","https://help.jasper.ai/hc/en-us/articles/18618674196891-Free-Trial"],
  ["Jasper Pro 月付 US$69；年付折合 US$59／月。Business 询价。", "Jasper Pro is US$69 monthly or US$59/month billed annually. Business is quoted.", "https://www.jasper.ai/pricing"],
  ["Jasper 条款要求遵守当地法律和美国出口管制，禁止提供给依法受限的地区。条款另列欧盟及英国用户的数据权利。","Jasper's terms apply local law and U.S. export controls and prohibit access from legally restricted jurisdictions. Separate data rights apply to EU and UK users.","https://www.jasper.ai/legal/terms"],
  ["付费服务条款列有信用卡及借记卡，订阅和用量费用按对应套餐结算。","Paid terms list credit and debit cards; subscription and usage charges follow the applicable plan.","https://www.jasper.ai/legal/terms"],
  ["Jasper AI Engine 调用多种模型并按任务编排，官方开发者文档说明模型路由机制。","Jasper AI Engine orchestrates multiple models by task; its developer documentation describes the routing approach.","https://developers.jasper.ai/docs/the-jasper-ai-engine"],
  ["企业营销用途受订阅条款、内容权利及使用限制约束。","Commercial marketing use is governed by subscription terms, content rights and usage limits.","https://www.jasper.ai/legal/terms"]
 ],
 "writer": [
  ["Starter 计划列有 14 天免费试用。","Starter includes a 14-day trial.","https://writer.com/plans/"],
  ["Starter 按套餐计费，企业方案由销售报价。","Starter is plan-priced; enterprise offers are quoted.","https://writer.com/plans/"],
  ["可按官方子处理方表核对处理位置与供应商。企业数据驻留需要向销售确认适用部署。","WRITER lists subprocessor locations and providers. Confirm enterprise data residency for the contracted deployment.","https://writer.com/legal/subprocessors/"],
  ["自助方案支持主流信用卡和借记卡，官网当前列明不支持 PayPal、ACH 或线下发票。","Self-serve plans accept major credit and debit cards. The plans page lists PayPal, ACH and offline invoicing as unsupported.","https://writer.com/plans/"],
  ["WRITER 公布 Palmyra 模型系列，包括 Palmyra X6。","WRITER publishes its Palmyra family, including Palmyra X6.","https://writer.com/models/"],
  ["企业工作流按 WRITER 平台服务协议和所购席位、功能范围使用。","Business workflows are governed by the WRITER Platform Services Agreement and purchased entitlements.","https://new.writer.com/legal/platform-services/"]
 ],
 "photoroom": [
  ["Free Space 可用基础功能，生成和导出有限。","Free Spaces offer basic features with limited generation and exports.","https://help.photoroom.com/en/articles/6976012-what-are-photoroom-s-plans"],
  ["官方列出订阅年付折合 US$7.50／月起。各套餐的 AI 积分和导出额度不同。", "The publisher lists plans from US$7.50/month billed annually. AI credits and export allowances vary by plan.", "https://www.photoroom.com/growing-brands"],
  ["可通过浏览器使用 Web App，也可从当地 iOS 或 Android 商店核对应用可用性和套餐。","Use the Web App in a browser, or check availability and local plans in the iOS or Android store.","https://help.photoroom.com/en/articles/8123226-download-the-photoroom-app"],
  ["网页支持信用卡、借记卡和部分账号／币种的 PayPal；API 计划须信用卡。","Web plans accept cards and eligible PayPal accounts/currencies; API plans require a credit card.","https://help.photoroom.com/en/articles/4163340-what-payment-methods-can-i-use"],
  ["AI Backgrounds 提供可切换的背景生成模型，官方帮助列出按方案可用的模型选项。","AI Backgrounds offers selectable generation models; the help center lists plan-dependent options.","https://help.photoroom.com/en/articles/11685301-ai-models-for-ai-backgrounds"],
  ["官方帮助说明 Free Space 不可商用；商用先核对付费空间和素材条件。","Photoroom states that Free Spaces prohibit commercial use; check paid-plan and asset terms.","https://help.photoroom.com/en/articles/6976012-what-are-photoroom-s-plans"]
 ],
 "deepl": [
  ["网页翻译可免费使用，文档和 Pro 高级能力另有额度。","Free web translation is available with separate limits for documents and advanced features.","https://www.deepl.com/translator"],
  ["DeepL API Free 为 US$0，每月 50 万字符；API Pro 按月基础费加成功翻译字符量计费。", "DeepL API Free is US$0 for up to 500,000 characters per month. API Pro bills a base subscription plus successful translation characters.", "https://support.deepl.com/hc/en-us/articles/360020685720-Usage-count-and-billing-in-DeepL-API"],
  ["付费订阅只在帮助中心列出的国家和地区提供。","Paid plans are offered in the countries and regions listed by DeepL.","https://support.deepl.com/hc/en-us/articles/360020016339-Countries-and-regions-where-DeepL-paid-plans-are-available"],
  ["按套餐支持卡付款和部分转账选项。官方说明不支持 PayPal。","Cards and some bank-transfer options vary by plan. DeepL does not accept PayPal.","https://support.deepl.com/hc/en-us/articles/360020600420-Payment-methods"],
  ["DeepL Translator 提供针对翻译的自研语言模型，支持范围随语言和套餐变化。","DeepL Translator offers its own language models for translation; options vary by language and plan.","https://support.deepl.com/hc/en-us/articles/14241705319580-About-DeepL-s-language-model"],
  ["商用和团队订阅按 Pro 许可及目的地地区合同条款执行。","Commercial and team use is governed by the applicable DeepL Pro license.","https://www.deepl.com/en/pro-license_embedded?region=us"]
 ],
 "veed": [
  ["有免费编辑档，可用的导出质量、水印和 AI 功能限额见价目。","A free editing tier is available; see plan limits for quality, watermarks and AI."],
  ["VEED 官方指南列为 Lite 年付折合 US$9／月，Pro 年付折合 US$24／月；核对实际结账价格。", "VEED’s official guide lists Lite from US$9/month and Pro from US$24/month when billed annually. Check the actual checkout price.", "https://www.veed.io/learn/how-to-use-hailuo"],
  ["免费档的生成积分随地区而变；官方说明部分南亚、东南亚市场无法使用 Studio 数字人。","Free generative credits depend on region. VEED lists restrictions on Studio avatars in several South and Southeast Asian markets.","https://support.veed.io/en/articles/12303063-how-to-use-veeds-gen-ai-studio"],
  ["可从网站开通订阅，帮助中心说明结账和账单管理流程。","Subscribe through VEED; its help center documents checkout and billing management.","https://support.veed.io/en/articles/11433566-how-to-subscribe-and-manage-your-subscription"],
  ["AI Playground 的视频模型目录包括 Veo 3.1、Kling 和 Seedance。","The AI Playground video catalog lists Veo 3.1, Kling and Seedance.","https://www.veed.io/ai-models/video"],
  ["视频和素材的权利依适用服务条款及第三方素材许可而定。","Video and asset rights depend on the terms of use and third-party licenses.","https://www.veed.io/terms-of-use"]
 ],
 "captions": [
  ["官网列有 Free 档，模板和自动字幕等功能受限。","The pricing page lists a Free tier with feature limits."],
  ["美国 iOS Max US$29.99／月；免费试用可获得起步积分，导出需要订阅。", "US iOS Max costs US$29.99/month. Starter trial credits are available; exports require a subscription.", "https://captions.ai/pricing"],
  ["官方提供 iOS、Android 和桌面入口；功能与价格按设备和应用商店地区核对。","Official downloads are available for iOS, Android and desktop. Features and prices vary by platform and store.","https://captions.ai/download"],
  ["移动订阅可在 App Store 或 Google Play 的管理入口处理；官方价表单列 iOS 套餐。","Mobile subscriptions can be managed through the App Store or Google Play; the public pricing table describes iOS plans.","https://captions.ai/pricing"],
  ["数字人视频采用 Captions 的 Mirage Avatar X。","Captions uses its Mirage Avatar X model for AI avatar videos.","https://captions.ai/features/generate-ai-avatars"],
  ["官方说明数字人和付费文生视频可用于商业内容，上传素材仍需取得相应权利。","Captions allows avatars and subscription-generated text-to-video content for commercial projects; clear the rights to uploaded assets.","https://captions.ai/tools/prompt-to-video"]
 ],
};

export const PUBLISHER_FACTS = {
 "voyage-ai":{legal:"Voyage AI Innovations, Inc.",scope:"service_operator",source:"https://investors.mongodb.com/static-files/7c29e663-c32a-424e-847f-15806da8bce8#page=177"},
 "amazon-bedrock":{legal:"Amazon.com, Inc.",scope:"group_parent",source:"https://ir.aboutamazon.com/"},
 "snowflake-cortex-ai":{legal:"Snowflake Inc.",scope:"group_parent",source:"https://www.snowflake.com/en/legal/"},
 "databricks-foundation-model-apis":{legal:"Databricks, Inc.",scope:"service_operator",source:"https://www.databricks.com/company/about-us",year:"2013",legalSource:"https://www.databricks.com/legal/terms-of-use"},
 "cohere-model-api":{legal:"Cohere Inc.",scope:"service_operator",source:"https://cohere.com/about",year:"2019",legalSource:"https://cohere.com/terms-of-use"},
 "stability-ai-developer-platform":{legal:"Stability AI Ltd / Stability AI US Services Corporation",scope:"service_operator",source:"https://stability.ai/terms-of-service"},
 "cerebras-inference":{legal:"Cerebras Systems Inc.",scope:"service_operator",source:"https://investors.cerebras.ai/"},
 "sambanova-cloud":{legal:"SambaNova Systems, Inc.",scope:"service_operator",source:"https://sambanova.ai/hubfs/23950262/SambaNova-Dataflow-as-a-Service_ProductSheet_07.14.22_EN.pdf",year:"2017",legalSource:"https://sambanova.ai/cloud-end-user-license-agreement"},
 "ai21-studio":{legal:"AI21 Labs Ltd.",scope:"service_operator",source:"https://www.ai21.com/blog/announcing-ai21-studio-and-jurassic-1/",year:"2017",legalSource:"https://lei.bloomberg.com/leis/view/98450004B4667DCBF847",creator:{zh:"奥里·戈申 · 约阿夫·肖哈姆 · 阿姆农·沙舒阿",en:"Ori Goshen · Yoav Shoham · Amnon Shashua",source:"https://www.ai21.com/about/"}},
 "jina-embeddings":{legal:"Elastic N.V.",scope:"group_parent",year:"2020",source:"https://jina.ai/en-US/about-us/",legalSource:"https://ir.elastic.co/News--Events/news/news-details/2025/Elastic-Completes-Acquisition-of-Jina-AI-a-Leader-in-Frontier-Models-for-Multimodal-and-Multilingual-Search/default.aspx",creator:{zh:"肖涵",en:"Han Xiao",source:"https://jina.ai/en-US/about-us/"}},
 "pinecone":{legal:"Pinecone Systems, Inc.",scope:"service_operator",source:"https://www.pinecone.io/company/",year:"2019",legalSource:"https://www.pinecone.io/legal/master-subscription-agreement/",creator:{zh:"埃多·利伯蒂",en:"Edo Liberty",source:"https://www.pinecone.io/company/"}},
 "weaviate":{legal:"Weaviate B.V.",scope:"service_operator",source:"https://weaviate.io/company/about-us",legalSource:"https://weaviate.io/privacy"},
 "qdrant":{legal:"Qdrant Solutions GmbH",scope:"service_operator",source:"https://www.registercheck.de/companies/qdrant-solutions-gmbh",year:"2021",legalSource:"https://qdrant.tech/legal/impressum/"},
 "zilliz-cloud":{legal:"Zilliz Inc.",scope:"service_operator",source:"https://resource.zilliz.com/hubfs/Webinars/Vector%20Databases%20101%20-%20slides.pdf#page=3",year:"2017",legalSource:"https://zilliz.com/de/terms-and-conditions"},
 "vercel-ai-gateway":{legal:"Vercel Inc.",scope:"service_operator",source:"https://vercel.com/blog/series-f",year:"2015",legalSource:"https://vercel.com/legal/terms"},
 "kagi-assistant":{legal:"Kagi Inc.",scope:"service_operator",source:"https://help.kagi.com/common/company/history.html",year:"2018",creator:{zh:"弗拉基米尔·普雷洛瓦茨",en:"Vladimir Prelovac",source:"https://help.kagi.com/common/company/history.html"}},
 "you-com":{legal:"SuSea, Inc.",scope:"service_operator",source:"https://you.com/terms"},
 "jasper":{legal:"Jasper AI, Inc.",scope:"service_operator",source:"https://www.jasper.ai/press",year:"2021",legalSource:"https://www.jasper.ai/legal/terms"},
 "writer":{legal:"Writer, Inc.",scope:"service_operator",source:"https://writer.com/company/about/",year:"2020",legalSource:"https://writer.com/legal/platform-services/",creator:{zh:"梅·哈比卜 · 瓦西姆·阿尔谢赫",en:"May Habib · Waseem AlShikh",source:"https://writer.com/company/about/"}},
 "veed":{legal:"Veed Limited",scope:"service_operator",source:"https://find-and-update.company-information.service.gov.uk/company/11264311",legalSource:"https://www.veed.io/terms-of-sale"},
 "moonshot-kimi-api":{legal:"北京月之暗面科技股份有限公司",scope:"service_operator",source:"https://platform.kimi.com/docs/agreement/userservice"},
 "minimax-api":{legal:"MiniMax Group Inc.",scope:"group_parent",source:"https://stockanalysis.com/quote/hkg/0100/"},
 "ibm-watsonx-ai": {legal:"International Business Machines Corporation",scope:"group_parent",year:"1911",listing:"listed_parent",source:"https://www.ibm.com/investor/help/general-faqs"},
 "nvidia-nim": {legal:"NVIDIA Corporation",scope:"group_parent",year:"1993",listing:"listed_parent",source:"https://www.nvidia.com/en-in/about-nvidia/corporate-timeline/",listingSource:"https://investor.nvidia.com/investor-resources/faqs/default.aspx"},
 "oracle-oci-generative-ai": {legal:"Oracle Corporation",scope:"group_parent",year:"1977",listing:"listed_parent",source:"https://www.oracle.com/corporate/",listingSource:"https://investor.oracle.com/faq/default.aspx"},
 "salesforce-agentforce": {legal:"Salesforce, Inc.",scope:"group_parent",year:"1999",listing:"listed_parent",source:"https://investor.salesforce.com/resources/investor-faqs/default.aspx"},
 "sap-joule": {legal:"SAP SE",scope:"group_parent",year:"1972",listing:"listed_parent",source:"https://www.sap.com/about/company/history.html",listingSource:"https://www.sap.com/investors/en/stock/basic-data.html"},
 "meta-ai": {legal:"Meta Platforms, Inc.",scope:"group_parent",year:"2004",listing:"listed_parent",source:"https://www.meta.com/about/company-info/",listingSource:"https://investor.atmeta.com/resources/default.aspx"},
 "meta-muse": {legal:"Meta Platforms, Inc.",scope:"group_parent",year:"2004",listing:"listed_parent",source:"https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/",legalSource:"https://www.meta.com/about/company-info/",listingSource:"https://investor.atmeta.com/resources/default.aspx"},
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
