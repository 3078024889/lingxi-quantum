import type {Metadata} from 'next';
import {SHARE_IMAGES,SHARE_IMAGE_URL} from '@/lib/share-image';
import {localePath,type SeoLocale} from './global-seo';
import {canonicalUrlForSite,dualSiteLanguageAlternates,homeLanguageAlternates,seoSiteForBuild} from './siai-domain-policy';
import {CHINA_SITE,PRIMARY_SITE} from './site-domains';

export const CHINA_HOME_DESCRIPTION='灵犀场中国站提供 PDF、图片、视频与文件处理工具。查看全球 SIAI 排行榜中的价格、免费额度、地区和付款信息，或到 SASI 市场浏览软件授权。';

export function homePageMetadata(locale:SeoLocale,title:string,description:string,site:string=PRIMARY_SITE):Metadata{
 const regional=locale==='zh'&&site===CHINA_SITE;
 const url=(regional?CHINA_SITE:PRIMARY_SITE)+localePath(locale,'/');
 const page=publicPageMetadata(locale,'/',regional?'灵犀场中国站｜在线实用工具、全球 SIAI 排行榜与 SASI 软件市场':title,regional?CHINA_HOME_DESCRIPTION:description);
 if(page.openGraph)page.openGraph.url=url;
 return {...page,alternates:{canonical:url,languages:homeLanguageAlternates()}};
}
export function publicPageMetadata(locale:SeoLocale,path:string,title:string,description:string,site:string=seoSiteForBuild(process.env.NEXT_PUBLIC_SITE_URL)):Metadata{
 // Self-canonical on the serving host: zh pages canonicalize to .cn on the
 // China build/request and to .com otherwise; other locales live on .com.
 const url=canonicalUrlForSite(site,locale,path);
 return {title:{absolute:/\bLINGXIFIELD\b/i.test(title)?title:`${title} | LINGXIFIELD`},description,
  alternates:{canonical:url,languages:dualSiteLanguageAlternates(path)},
  openGraph:{type:'website',url,title,description,siteName:'灵犀场 LINGXIFIELD',images:SHARE_IMAGES},
  twitter:{card:'summary_large_image',title,description,images:[SHARE_IMAGE_URL]},
  robots:{index:true,follow:true,'max-snippet':-1,'max-image-preview':'large','max-video-preview':-1},
 };
}
