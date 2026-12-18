import {publicPageMetadata} from "@/lib/seo/page-metadata";
import {pageGeoFact} from "@/lib/seo/site-facts";
import ToolsHubV11 from "@/components/tools/ToolsHubV11";
import ToolsIndexJsonLd from "@/components/seo/ToolsIndexJsonLd";

const toolsFact=pageGeoFact("tools","zh");
export const metadata=publicPageMetadata("zh","/tools",toolsFact.title,toolsFact.description);

export default async function ToolsHubPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const search=await searchParams;
  return <><ToolsIndexJsonLd/><ToolsHubV11 key={JSON.stringify(search)} initialSearch={search}/></>;
}
