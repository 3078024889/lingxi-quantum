import type {SiaiHomeRow} from "@/components/SiaiRankingHome";

type PublisherEvidence=Partial<Pick<SiaiHomeRow,
 "legal"|"legalScope"|"legalSource"|"year"|"yearSource"|"creator"|"company"|"companySource"
>>;

export const DIRECTORY_PUBLISHERS:Readonly<Partial<Record<string,PublisherEvidence>>> = {
 "jina-embeddings":{legal:"Jina AI GmbH",legalScope:"service_operator",legalSource:"https://jina.ai/legal/"},
 "minimax-api":{legal:"MiniMax Group Inc.",legalScope:"group_parent",legalSource:"https://www1.hkexnews.hk/listedco/listconews/sehk/2026/0826/2026082601955.pdf"},
 "github-copilot":{legal:"GitHub, Inc.",legalScope:"service_operator",legalSource:"https://docs.github.com/en/site-policy/github-terms/github-terms-of-service"},
 "microsoft-copilot":{legal:"Microsoft Corporation",legalScope:"service_operator",legalSource:"https://www.microsoft.com/en-us/servicesagreement"},
 "adobe-firefly":{legal:"Adobe Inc. / Adobe Systems Software Ireland Limited",legalScope:"service_operator",legalSource:"https://www.adobe.com/legal/terms.html"},
 "figma-make":{legal:"Figma, Inc.",legalScope:"service_operator",legalSource:"https://www.figma.com/legal/tos/"},
 "canva-magic-studio":{legal:"Canva US, Inc. / Canva Pty Ltd",legalScope:"service_operator",legalSource:"https://www.canva.com/trust/procurement/"},
 gamma:{legal:"Gamma Tech, Inc.",legalScope:"service_operator",legalSource:"https://gamma.app/terms"},
 pika:{legal:"Mellis, Inc.",legalScope:"service_operator",legalSource:"https://creation.pika.art/privacy-policy"},
 ideogram:{legal:"Ideogram AI Inc",legalScope:"service_operator",legalSource:"https://apps.apple.com/ie/app/ideogram-ai-image-generator/id6476790495",year:"2023",yearSource:"https://ideogram.ai/features/about/"},
 krea:{legal:"Krea.ai, Inc.",legalScope:"service_operator",legalSource:"https://www.krea.ai/terms"},
 "notion-ai":{legal:"Notion Labs, Inc.",legalScope:"service_operator",legalSource:"https://app.notion.com/terms"},
 descript:{legal:"Descript, Inc.",legalScope:"service_operator",legalSource:"https://www.descript.com/terms",
  creator:{zh:"安德鲁·梅森",en:"Andrew Mason",role:"founder",source:"https://www.descript.com/blog/author/andrew-mason"}},
 "devin-desktop":{legal:"Cognition AI, Inc.",legalScope:"service_operator",legalSource:"https://cognition.com/legal/platform-terms-of-service"},
 tabnine:{legal:"Tabnine Ltd.",legalScope:"service_operator",legalSource:"https://www.tabnine.com/terms-of-use/",
  year:"2013",yearSource:"https://www.tabnine.com/blog/author/dror/",
  creator:{zh:"德罗尔·魏斯",en:"Dror Weiss",role:"founder",source:"https://www.tabnine.com/blog/author/dror/"}},
 poe:{company:"Quora",companySource:"https://poe.com/pages/tos",legal:"Quora, Inc.",legalScope:"service_operator",legalSource:"https://poe.com/pages/tos"},
 groqcloud:{legal:"Groq LLC / Groq UK Limited / Groq Limited / Groq Public Sector, LLC",legalScope:"service_operator",legalSource:"https://console.groq.com/docs/legal/services-agreement",company:"Groq",companySource:"https://groq.com/newsroom/groq-raises-usd650m-to-scale-its-ai-inference-cloud-business",
  year:"2016",yearSource:"https://groq.com/newsroom/groq-raises-usd650m-to-scale-its-ai-inference-cloud-business"},
 captions:{company:"Mirage",companySource:"https://mirage.app/about-us",legal:"Captions, LLC (US)",legalScope:"service_operator",
  legalSource:"https://apps.apple.com/na/app/captions-ai-edits-your-video/id1541407007"},
};
