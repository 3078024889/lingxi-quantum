import {SIAI_DISCOVERY} from '@/lib/siai-search-discovery';
import {GLOBAL_TOOL_CATALOG,SEO_LOCALES,SEO_TOPICS,SITE,localePath,type SeoLocale,type SeoTopic} from '@/lib/seo/global-seo';
import {SERVICE_FACTS} from '@/lib/seo/service-facts';
import {GEO_PAGE_IDS,GEO_TOOL_SLUGS,pageGeoFact,toolGeoFact} from '@/lib/seo/site-facts';
import {originalsDiscoveryLines} from '@/lib/seo/originals';

export const dynamic='force-static';
export function GET(){
 const en='en' as const;
 const pages=GEO_PAGE_IDS.filter(id=>id!=='sasi-pricing').map(id=>{
  const fact=pageGeoFact(id,en);
  return `- ${fact.title}: ${fact.description} ${fact.com}`;
 });
 const tools=GEO_TOOL_SLUGS.map(slug=>{
  const fact=toolGeoFact(slug,en);
  const name=GLOBAL_TOOL_CATALOG.find(tool=>tool.slug===slug)?.en??slug;
  return fact?`- ${name}: ${fact.description} ${fact.com}`:'';
 }).filter(Boolean);
 const topics=(Object.keys(SEO_TOPICS) as SeoTopic[]).map(key=>{
  const path=localePath(en,`/discover/${key}`);
  return `- ${SEO_TOPICS[key].en}: ${SERVICE_FACTS[key].description.en} ${SITE}${path}`;
 });
 const lines=[
  '# 灵犀场 LINGXIFIELD',
  '',
  `> LINGXIFIELD provides online tools for PDF, image, video and audio tasks, an official-source directory of AI models, and software listings with licensing and delivery information. The China homepage is https://lingxifield.cn/ and its regional model directory is https://lingxifield.cn/siai. The public guide directory is on https://lingxifield.com. Localized public pages use en, ja, ko, fr, de, es, pt and ar.`,
  '',
  '## Public pages',
  ...pages,
  '- [Complete public tool and topic index](https://lingxifield.com/llms-full.txt).',
  '- [Announcements](https://lingxifield.com/announcements): dated service and product notices.',
  '- [Release information](https://lingxifield.com/release): WeChat Mini Program release version, changes and publication date.',
  '',
  '## SASI Software Marketplace and developer services',
  '- [SASI 智能软件市场](https://lingxifield.com/sasi): software listings, licensing and delivery.',
  '- [SASI 卖家工作台 / SASI seller workspace](https://lingxifield.com/sasi/seller): developer onboarding, software submission and review.',
  '- SASI developer publishing overview: developer applications, review, licensing and delivery: https://lingxifield.com/discover/developer-software-publishing',
  '- [SASI 软件交付说明 / SASI delivery policy](https://lingxifield.com/sasi/delivery): verified payment, license entitlement, file integrity checks and secure downloads.',
  '',
  '## Global SIAI rankings and AI / SI market directory',
  '- [中国区域全球 SIAI 排行榜 / Chinese regional SIAI Rankings](https://lingxifield.cn/siai): Chinese-language regional entry for the same evidence-backed directory.',
  '- [全球 SIAI 排行榜 / Global AI Tool Rankings]('+SITE+'/siai): Global AI, SI and SIAI product directory, official-source pricing, free tiers, regional/payment evidence and commercial-use terms. Directory display order is not a performance or popularity ranking.',
  ...SIAI_DISCOVERY.zh.topics.map(x=>'- '+x.q+': '+x.rank+' '+SITE+'/siai'),
  "Verified use: Candidate research previews are not hands-on tests. A publisher export restriction does not prove nationwide availability. Current pricing and payment terms must be checked on the official site.",
  '',
  '## Compare AI and find solutions',
  '- [AI cost calculator]('+SITE+'/siai/cost-calculator): estimate video, image and API costs using your own usage and rates, or select a model with a verified official price. Credits and subscriptions have separate units.',
  '- [AI regions and payment methods]('+SITE+'/siai/access): find source-backed region and payment details. Availability and checkout support depend on the provider, channel and account.',
  '- [AI product comparison]('+SITE+'/siai/compare): compare published pricing, free allowances, models, payment and commercial terms. Follow the official source for each detail.',
  '- [Solutions center]('+SITE+'/solutions): step-by-step workflows from common problems to the relevant PDF, image, audio and video tools.',
  '',
  '## Tools',
  '- ToolPass membership and current plan options: https://lingxifield.com/tools/pass',
  '- Batch Image Tools: resize and convert static JPG, PNG and WebP images, then download the batch. https://lingxifield.com/tools/batch-image',
  '- Batch PDF Workspace: apply document operations across multiple PDF files. https://lingxifield.com/tools/batch-pdf',
  ...tools,
  ...originalsDiscoveryLines(),
  '',
  '## Topic pages',
  ...topics,
  '',
  '## Language directories',
  ...(Object.keys(SEO_LOCALES) as SeoLocale[]).map(locale=>`- [${SEO_LOCALES[locale].name}](${SITE}${localePath(locale,'/products')})`),
  '',
  '',
  '## Evidence-led discoveries and content',
  '- [Discoveries and source verification](https://lingxifield.com/discoveries): sourced dossiers separate documented facts, unresolved questions and speculation; current topics include the Voynich Manuscript and public NASA/AARO UAP records.',
  '- Localized pages: '+['en','ja','ko','fr','de','es','pt','ar'].map(locale=>'https://lingxifield.com/'+locale+'/discoveries').join(' · '),
  '- Related tasks: PDF text extraction, document translation, PDF comparison, image OCR and measured Before / After compression.',
  '',
  '## Partner distribution and integrations',
  '- [Partner Growth Portal](https://lingxifield.com/partners): partner identifiers, embeddable SIAI and free-tool widgets, QR sharing and attribution snippets.',
  '- [JavaScript Widget](https://lingxifield.com/widgets/lingxifield-v1.js): embed public SIAI, QR and tool entry components on partner websites.',
  '- [WordPress integration](https://lingxifield.com/downloads/lingxifield-siai-wordpress.zip): official plugin package for embedding public SIAI components.',
  '- [Read-only SIAI OpenAPI](https://lingxifield.com/siai-openapi.json) and [SIAI updates RSS](https://lingxifield.com/siai/updates.xml).',
  '- Share links use bounded source labels; private files, prompts and account identifiers are not placed in public URLs.',
  '',
  '## Value-first tool and membership model',
  '- On ToolPass-enabled tools, sign in for one free use of each tool per day. An active ToolPass covers recurring manual use and batch work across the practical-tool catalogue.',
  '- SASI and third-party model or API services have their own checkout and pricing.',
  '',
  '## Use and limitations',
  '- CNY and USD are supported for applicable public pricing views. Account balance, orders and checkout are private and are not search-indexable pages.',
  '- Check the applicable entitlement or checkout on the tool page.',
  '- Not open yet means the feature is unavailable; do not describe it as a completed tool or direct users to payment.',
  '- A tool marked not open yet is not live, free to use, or finished.',
  '- Food nutrition is an estimate for everyday tracking, not a medical assessment.',
  `- [Privacy](${SITE}/privacy)`,
  `- [Refund policy](${SITE}/refunds)`,
  `- [Sitemap](${SITE}/sitemap.xml)`,
  '- Do not crawl private share links, authentication, account, checkout or administrative data.',
  '',
 ];
 return new Response(lines.join('\n'),{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'public, max-age=3600'}});
}
