import {liveTools} from "@/lib/tools/registry";
import {ADVANCED_TOOLS,type AdvancedToolCategory} from "@/lib/tools/advanced-catalog";
import {GLOBAL_TOOL_CATALOG} from "@/lib/seo/global-seo";
import {toolTitle} from "@/lib/tools/card-i18n";
import {toolDisplayCategory,toolDisplayKind,type ToolDisplayCategory} from "@/lib/tools/display-taxonomy";

export type PublicToolDisplayCategory=Exclude<ToolDisplayCategory,"all">;
export type PublicToolGlyphKind="image"|"document"|"video"|"audio"|"privacy"|"utility"|"ai"|"qr";
export type PublicToolSurfaceItem={
 href:string;slug:string;titleZh:string;titleEn:string;descZh:string;descEn:string;
 kind:PublicToolGlyphKind;category:PublicToolDisplayCategory;localOnly:boolean;
 source:"registry"|"advanced"|"catalog";
};

const ADVANCED_KIND:Record<AdvancedToolCategory,PublicToolGlyphKind>={
 pdf:"document",sign:"document",image:"image",video:"video",audio:"audio",
 text:"utility",privacy:"privacy",daily:"utility",developer:"utility"
};

export function publicToolSurface():PublicToolSurfaceItem[]{
 const map=new Map<string,PublicToolSurfaceItem>();
 // PDF page tools share one workbench and one directory card (split-pdf);
 // the alternate SEO routes stay live but do not get their own cards.
 const hiddenPageTools=new Set(["pdf-merge-split","pdf-pages","pdf-workspace"]);
 for(const tool of liveTools()){
  if(hiddenPageTools.has(tool.slug))continue;
  const href=`/tools/${tool.slug}`,category=toolDisplayCategory(tool.slug);
  map.set(href,{href,slug:tool.slug,titleZh:toolTitle("zh",tool.slug,tool.titleZh),titleEn:toolTitle("en",tool.slug,tool.titleEn),
   descZh:tool.oneLinerZh,descEn:tool.oneLinerEn,kind:toolDisplayKind(category),category,localOnly:Boolean(tool.localOnly),source:"registry"});
 }
 // Keep the HEIC alternate route available to direct links, with one card in the directory.
 // One directory entry for merging: pdf-merge-split stays as an SEO page
 // rendering the same ultimate workbench, but is not a second card.
 const hiddenAlternates=new Set(["image-to-pdf-pro","pdf-merge-split",...hiddenPageTools]);

 if(map.has("/tools/heic-to-jpg"))hiddenAlternates.add("heic-local");
 for(const tool of ADVANCED_TOOLS){
  const slug=tool.href.replace(/^\/tools\//,"");
  if(hiddenAlternates.has(slug))continue;
  const category=toolDisplayCategory(slug);
  map.set(tool.href,{href:tool.href,slug,titleZh:toolTitle("zh",slug,tool.title),titleEn:toolTitle("en",slug,""),
   descZh:tool.description,descEn:"",kind:ADVANCED_KIND[tool.category]||toolDisplayKind(category),category,
   localOnly:Boolean(tool.localOnly),source:"advanced"});
 }
 for(const tool of GLOBAL_TOOL_CATALOG){
  const href=`/tools/${tool.slug}`; if(hiddenAlternates.has(tool.slug)||map.has(href))continue;
  const category=toolDisplayCategory(tool.slug);
  map.set(href,{href,slug:tool.slug,titleZh:toolTitle("zh",tool.slug,tool.zh),titleEn:toolTitle("en",tool.slug,tool.en),
   descZh:"",descEn:"",kind:toolDisplayKind(category),category,localOnly:tool.mode==="local",source:"catalog"});
 }
 // Preserve SEO catalog ordering while making every registered live tool discoverable.
 const catalogFirst=GLOBAL_TOOL_CATALOG.map(tool=>map.get(`/tools/${tool.slug}`)).filter((tool):tool is PublicToolSurfaceItem=>Boolean(tool));
 const ordered=new Set(catalogFirst.map(item=>item.href));
 return [...catalogFirst,...Array.from(map.values()).filter(item=>!ordered.has(item.href))];
}
