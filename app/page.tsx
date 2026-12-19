import HomeV3Server from "@/components/HomeV3Server";
import {CHINA_HOME_DESCRIPTION,homePageMetadata} from "@/lib/seo/page-metadata";
import {pageGeoFact} from "@/lib/seo/site-facts";
import type { Metadata } from "next";
import {headers} from "next/headers";
import {PUBLIC_FEATURE_COPY,PUBLIC_SEARCH_TITLES} from "@/lib/public-feature-copy";
import {seoSiteForRequest} from "@/lib/seo/siai-domain-policy";
import {CHINA_SITE,PRIMARY_SITE} from "@/lib/seo/site-domains";

export const dynamic="force-dynamic";
export const revalidate=0;

const homeFact=pageGeoFact("home","zh");
async function homeSite(){
 const request=await headers();
 return seoSiteForRequest(request.get("host"),request.get("x-forwarded-host"),request.get("x-lingxi-public-host"));
}

export async function generateMetadata():Promise<Metadata>{
 return homePageMetadata("zh",PUBLIC_SEARCH_TITLES.zh,PUBLIC_FEATURE_COPY.zh.description,await homeSite());
}

const HOME_STRUCTURED_DATA=[
 {
  "@context":"https://schema.org",
  "@type":"WebPage",
  "@id":homeFact.com+"#webpage",
  name:PUBLIC_SEARCH_TITLES.zh,
  url:homeFact.com,
  isPartOf:{"@id":homeFact.com+"#website"},
  description:PUBLIC_FEATURE_COPY.zh.description,
  inLanguage:"zh-CN",
  hasPart:[
   {"@type":"CollectionPage",name:"全球 SIAI 排行榜",url:homeFact.com+"siai"},
   {"@type":"WebPage",name:"SASI 智能软件市场",url:homeFact.com+"sasi"},
   {"@type":"CollectionPage",name:"九语言实用工具目录",url:homeFact.com+"tools"},
   {"@type":"CollectionPage",name:"工具问题与解决方案",url:homeFact.com+"solutions"},
   {"@type":"WebPage",name:"AI 成本计算器",url:homeFact.com+"siai/cost-calculator"},
   {"@type":"WebPage",name:"AI 地区与付款查询",url:homeFact.com+"siai/access"},
   {"@type":"WebPage",name:"开发者与合作伙伴",url:homeFact.com+"partners"},
   {"@type":"CollectionPage",name:"奇闻发现与资料核验",url:homeFact.com+"discoveries"},
   {"@type":"DataFeed",name:"全球 SIAI 更新订阅",url:homeFact.com+"siai/updates.xml"}
  ]
 },
 {
  "@context":"https://schema.org",
  "@type":"ItemList",
  "@id":homeFact.com+"#global-growth-entrances",
  name:"灵犀场全球服务入口",
  itemListElement:[
   {"@type":"ListItem",position:1,name:"100+ 在线实用工具",url:homeFact.com+"tools"},
   {"@type":"ListItem",position:2,name:"AI搜索资料与结构化信息",url:homeFact.com+"llms.txt"},
   {"@type":"ListItem",position:3,name:"全球SIAI排行榜与模型资料",url:homeFact.com+"siai"},
   {"@type":"ListItem",position:4,name:"SASI智能软件市场",url:homeFact.com+"sasi"},
   {"@type":"ListItem",position:5,name:"开发者与合作伙伴",url:homeFact.com+"partners"},
   {"@type":"ListItem",position:6,name:"奇闻发现与资料核验",url:homeFact.com+"discoveries"},
   {"@type":"ListItem",position:7,name:"真实工具问题与应用场景",url:homeFact.com+"tools"}
  ]
 },
 {
  "@context":"https://schema.org",
  "@type":"SoftwareApplication",
  name:"灵犀场 LINGXIFIELD",
  applicationCategory:"ProductivityApplication",
  operatingSystem:"Web",
  url:homeFact.com,
  description:PUBLIC_FEATURE_COPY.zh.description,
  featureList:[
   "全球 SIAI 排行榜：AI 公司、模型、功能、价格和免费额度对比",
   "SASI 智能软件市场与开发者发布",
   "MT5 EA与源码授权",
   "私有数字软件交付",
   "软件订单与授权管理",
   "100+在线实用工具，每日免费体验",
   "PDF、图片、视频音频、文件表格、开发者与隐私工具"
  ]
 }
];

export default async function Home(){
 const site=await homeSite();
 const china=site===CHINA_SITE;
 const homeUrl=site+"/";
 const description=china?CHINA_HOME_DESCRIPTION:PUBLIC_FEATURE_COPY.zh.description;
 const website={"@context":"https://schema.org","@type":"WebSite","@id":homeUrl+"#website",url:homeUrl,
  name:china?"灵犀场中国站":"灵犀场 LINGXIFIELD",alternateName:["灵犀场","LINGXIFIELD"],description,
  publisher:{"@id":PRIMARY_SITE+"/#organization"},inLanguage:china?"zh-CN":["zh-CN","en","ja","ko","fr","de","es","pt","ar"]};
 const pages=china?[{...HOME_STRUCTURED_DATA[0],"@id":homeUrl+"#webpage",url:homeUrl,name:website.name,description,isPartOf:{"@id":website["@id"]},
  hasPart:[{"@type":"CollectionPage",name:"全球 SIAI 排行榜",url:CHINA_SITE+"/siai"},...(HOME_STRUCTURED_DATA[0].hasPart??[]).slice(1)]}]:HOME_STRUCTURED_DATA;
 return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify([website,...pages])}}/><HomeV3Server locale="zh"/></>;
}
