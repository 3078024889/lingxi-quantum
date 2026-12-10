import type {Metadata} from "next";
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

export default function Page(){return <><Nav/><SasiMarketplaceProductDetail/><Footer/></>}
