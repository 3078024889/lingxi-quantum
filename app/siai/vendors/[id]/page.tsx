import Link from 'next/link';
import {notFound} from 'next/navigation';
import {getSiaiCatalog} from '@/app/siai/catalog-data';
import {rankSiaiDirectoryRows} from '@/app/siai/capital-ranking';
import {DirectoryFrame, directoryPath, SourceFact} from '@/components/siai/DirectoryReference';
import {ProductMark} from '@/components/siai/ProductMark';
import {vendorKey} from '@/lib/siai/directory-v3';
import {interestSite} from '@/lib/siai/interest';
import {siaiLandingShouldIndex} from '@/lib/siai-seo-policy';

type Props={params:Promise<{id:string}>;searchParams:Promise<{lang?:string}>};
const vendor=(id:string)=> {
 const all=rankSiaiDirectoryRows(getSiaiCatalog().rows.filter(row=>vendorKey(row)===id));
 return {all,lead:all.find(row=>row.id===({openai:'chatgpt','google-alphabet':'gemini'} as Record<string,string>)[id])??all.find(row=>row.companySource)??all[0]};
};
export async function generateMetadata({params,searchParams}:Props){
 const [{id},query,site]=await Promise.all([params,searchParams,interestSite()]);
 const {lead}=vendor(id);
 if(!lead)return {robots:{index:false,follow:false}};
 const canonical='https://'+site+'/siai/vendors/'+id;
 return {title:lead.company+(query.lang==='en'?' vendor profile':' 厂商档案')+'｜LINGXIFIELD',
  description:lead.company+' · '+lead.name,alternates:{canonical},robots:{index:siaiLandingShouldIndex()&&Boolean(lead.companySource)&&!query.lang,follow:true},openGraph:{url:canonical,title:lead.company}};
}
export default async function Page({params,searchParams}:Props){
 const [{id},query]=await Promise.all([params,searchParams]), locale=query.lang==='en'?'en':'zh', zh=locale==='zh';
 const {lead,all}=vendor(id);
 if(!lead)notFound();
 const title=(zh?'厂商档案 · ':'Vendor profile · ')+lead.company;
 const facts=[
  [zh?'法律注册名称':'Legal entity',lead.legal,lead.legalSource],
  [zh?'成立时间':'Founded',lead.year,lead.yearSource],
  [zh?'创始人或项目作者':'Founders or creators',zh?lead.creator?.zh:lead.creator?.en,lead.creator?.source],
  [zh?'上市情况':'Listing',lead.listing==='unconfirmed'?null:lead.listing,lead.listingSource],
  [zh?'资本资料':'Capital evidence',lead.capital?new Intl.NumberFormat(locale,{style:'currency',currency:lead.capital.currency}).format(lead.capital.amount)+' · '+lead.capital.date:null,lead.capital?.source],
 ];
 return <DirectoryFrame title={title} locale={locale} icon={id==='openai'?<ProductMark id="chatgpt" size={56}/>:undefined}>
  {lead.companySource&&<p><a className="siai-v3-button" href={lead.companySource} target="_blank" rel="noreferrer">{zh?'公司官方资料':'Official company source'} ↗</a></p>}
  <h2 className="text-xl font-bold">{zh?'关联产品':'Related products'}</h2>
  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{all.map(row=><article className="siai-v3-panel space-y-3" key={row.id}>
   <div className="siai-v3-identity"><ProductMark id={row.id}/><h3 className="font-bold"><Link href={directoryPath(row.id,locale)}>{row.name}</Link></h3></div>
   <p>{row.strength}</p><SourceFact locale={locale} value={row.price} source={row.priceSource}/>
  </article>)}</div>
  <h2 className="text-xl font-bold">{zh?'公司与证据':'Company facts and evidence'}</h2>
  <dl className="grid gap-3 md:grid-cols-2">{facts.map(([label,value,source])=><div key={label} className="siai-v3-panel"><dt className="font-bold">{label}</dt><dd><SourceFact locale={locale} value={value??''} source={source}/></dd></div>)}</dl>
 </DirectoryFrame>;
}
