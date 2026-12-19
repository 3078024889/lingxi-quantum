import {SITE} from "@/lib/seo/global-seo";
import {PUBLIC_FEATURE_COPY} from '@/lib/public-feature-copy';
export default function SiteStructuredData(){
 const aliases=["LINGXIFIELD","灵犀场","灵犀场 LINGXIFIELD","全球 SIAI 排行榜"];
 const graph={"@context":"https://schema.org","@graph":[
  {"@type":"Organization","@id":`${SITE}/#organization`,name:"灵犀场 LINGXIFIELD",alternateName:aliases,url:SITE,logo:`${SITE}/images/lingxifield-logo.png`,email:"support@lingxifield.com",description:PUBLIC_FEATURE_COPY.zh.description}
 ]};
 return <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(graph).replace(/</g,"\\u003c")}}/>;
}
