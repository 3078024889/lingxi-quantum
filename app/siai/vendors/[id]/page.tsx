import Link from 'next/link';
import {notFound} from 'next/navigation';
import {getSiaiCatalog} from '@/app/siai/catalog-data';
import {rankSiaiDirectoryRows} from '@/app/siai/capital-ranking';
import {DirectoryFrame, directoryPath, profileValue, SourceFact} from '@/components/siai/DirectoryReference';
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
 const groups=[
  { title:zh?'法律注册与创始人':'Registration and founders',facts:[
   [zh?'法定注册名称':'Legal entity',lead.legal,lead.legalSource],
   [zh?'成立时间':'Founded',lead.year,lead.yearSource],
   [zh?'创始人或项目作者':'Founders or creators',zh?lead.creator?.zh:lead.creator?.en,lead.creator?.source],
  ]},
  { title:zh?'资本与公司背景':'Capital and company background',facts:[
   [zh?'上市情况':'Listing',lead.ipoFiling?(zh?'已提交上市申请':'IPO filed'):lead.listing==='listed_company'?(zh?'公司已上市':'Publicly listed'):lead.listing==='listed_parent'?(zh?'所属集团已上市':'Listed parent'):null,lead.listingSource],
   [zh?'资本资料':'Capital evidence',lead.capital?[new Intl.NumberFormat(locale,{style:'currency',currency:lead.capital.currency}).format(lead.capital.amount),lead.capital.entity,lead.capital.date].join(' · '):null,lead.capital?.source],
  ]},
  { title:zh?'产品与使用条款':'Product terms',facts:[
   [zh?'价格与套餐':'Pricing and plans',profileValue(lead,locale,'price'),lead.priceSource],
   [zh?'商用授权':'Commercial terms',profileValue(lead,locale,'commercial'),lead.commercialSource],
  ]},
 ];
 return <DirectoryFrame title={title} locale={locale} description={zh?'查看同一厂商旗下的产品、价格与官方资料。':'Browse the vendor’s products, pricing and source records.'}>
  <div className="siai-v3-panel siai-directory-bar">
   <div className="siai-v3-identity"><ProductMark id={lead.id} size={48}/><div><h2>{lead.company}</h2><p>{all.length} {zh?'项关联产品':'related products'}</p></div></div>
   {lead.companySource&&<a className="siai-v3-button" href={lead.companySource} target="_blank" rel="noreferrer">{zh?'公司官方资料':'Official company source'} ↗</a>}
  </div>
  <section><h2>{zh?'旗下产品':'Related products'}</h2>
   <div className="siai-directory-cards siai-directory-two">{all.map(row=><article className="siai-v3-panel" key={row.id}>
    <div className="siai-v3-identity"><ProductMark id={row.id}/><h3>{row.name}</h3></div>
    <p>{profileValue(row,locale,'strength')}</p>
    <Link href={directoryPath(row.id,locale)}>{zh?'查看产品详情':'View product details'} →</Link>
   </article>)}</div>
  </section>
  <section><h2>{zh?'厂商背景与官方证据':'Company background and evidence'}</h2>
   <div className="siai-directory-cards">{groups.map(group=><article key={group.title} className="siai-v3-panel">
    <h3>{group.title}</h3>
    <dl className="siai-directory-facts">{group.facts.map(([label,value,source])=><div key={label}><dt>{label}</dt><dd><SourceFact locale={locale} value={value??''} source={source}/></dd></div>)}</dl>
   </article>)}</div>
  </section>
  <p className="siai-v3-note">{zh?'公司档案按厂商归并；各产品保留独立的价格、权益和排名记录。':'The vendor profile groups related products. Each product has its own pricing, allowances and ranking.'}</p>
 </DirectoryFrame>;
}
