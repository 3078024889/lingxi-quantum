import type {Metadata} from "next";
import {notFound} from "next/navigation";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import SasiMarketplaceProductDetail from "@/components/SasiMarketplaceProductDetail";
import {marketProductUuid} from "@/lib/sasi-marketplace/fees";
import {publishedMarketplacePage} from "@/lib/sasi-marketplace/public-pages";
import {absolutePrimary} from "@/lib/seo/site-domains";

type Props={params:Promise<{id:string}>};

export async function generateMetadata({params}:Props):Promise<Metadata>{
 const id=marketProductUuid("sasi-market:"+(await params).id);
 const product=id?await publishedMarketplacePage(id).catch(()=>null):null;
 if(!product)return {title:"SASI 软件商品详情｜灵犀场",robots:{index:false,follow:true},alternates:null};
 const title=product.title+"｜SASI 软件市场";
 const description=product.description.replace(/\s+/g," ").trim().slice(0,160)||"查看软件版本、授权范围和安全交付说明。";
 const url=absolutePrimary("/sasi/marketplace/"+product.id);
 return {title,description,alternates:{canonical:url},openGraph:{title,description,url}};
}

export default async function Page({params}:Props){
 const id=marketProductUuid("sasi-market:"+(await params).id);
 if(!id)notFound();
 // Keep a client retry available when the public catalog is temporarily unreachable.
 const listing=await publishedMarketplacePage(id).catch(()=>undefined);
 if(listing===null)notFound();
 const product=listing?{id:"sasi-market:"+id,name:listing.title,nameEn:listing.title,
  priceRmb:listing.price_cny_minor/100,priceUsd:listing.price_usd_minor/100,
  note:listing.description,noteEn:listing.description}:null;
 const schema=product?{"@context":"https://schema.org","@type":"Product",sku:id,
  name:product.name,description:product.note,url:absolutePrimary("/sasi/marketplace/"+id)}:null;
 return <><Nav/>{schema&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}}/>}
  <SasiMarketplaceProductDetail key={id} initialProduct={product}/><Footer/></>;
}
