import {cookies,headers} from "next/headers";
import HomeV3 from "./HomeV3";
import {parseCurrency} from "@/lib/payments/currency-book";
import {publicMarketplaceListings} from "@/lib/sasi-marketplace/public-pages";
import type {SeoLocale} from "@/lib/seo/global-seo";
import "./home-v3.css";

export default async function HomeV3Server({locale}:{locale:SeoLocale}){
 const [requestHeaders,requestCookies,published]=await Promise.all([
  headers(),cookies(),publicMarketplaceListings().catch(()=>[])
 ]);
 const host=(requestHeaders.get("x-forwarded-host")??requestHeaders.get("host")??"").split(":")[0].toLowerCase();
 const siteCurrency=/(^|\.)lingxifield\.cn$/.test(host)?"CNY":"USD";
 const initialCurrency=parseCurrency(requestCookies.get("lx_currency")?.value)??siteCurrency;
 const copernicus=published.filter(item=>/copernicus|哥白尼/i.test(item.title));
 const listings=(copernicus.length?copernicus:published).slice(0,2).map(({id,title,price_cny_minor,price_usd_minor})=>
  ({id,title,price_cny_minor,price_usd_minor})
 );
 return <HomeV3 initialLocale={locale} initialCurrency={initialCurrency} listings={listings}/>;
}
