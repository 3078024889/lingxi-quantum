import type {MetadataRoute} from "next";
import {seoSiteForBuild} from "@/lib/seo/siai-domain-policy";

// robots.txt is build-static: each domain build supplies its own allowlisted origin.
// Avoid request-time headers() so the edge or standalone server can serve it as a static asset.
export const dynamic = "force-static";

const PRIVATE_PATHS=["/api/","/admin","/tools/admin","/tools/burn-after-read/","/share/"];
// Search engines (domestic + international) and AI *citation/search* crawlers
// are explicitly allowed so both sites can be found and quoted. AI *training*
// crawlers keep the existing policy: they are not listed here, and the .com
// Cloudflare managed robots layer (platform config, not code) still blocks
// them there; see the SEO/GEO implementation report.
const SEARCH_AND_CITATION_BOTS=[
  "Baiduspider","Sogou web spider","360Spider","YisouSpider",
  "Googlebot","Bingbot","DuckDuckBot","YandexBot",
  "OAI-SearchBot","ChatGPT-User","PerplexityBot","Perplexity-User",
  "Claude-SearchBot","Claude-User","Applebot","Meta-ExternalAgent",
];

export default function robots():MetadataRoute.Robots{
  const site=seoSiteForBuild(process.env.NEXT_PUBLIC_SITE_URL);
  return {
    rules:[
      {
        userAgent:"*",
        allow:"/",
        disallow:PRIVATE_PATHS
      },
      {
        userAgent:SEARCH_AND_CITATION_BOTS,
        allow:"/",
        disallow:PRIVATE_PATHS
      }
    ],
    sitemap:site+"/sitemap.xml",
    host:site
  };
}
