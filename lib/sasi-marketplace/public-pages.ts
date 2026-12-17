import {cache} from "react";
import {createClient} from "@/lib/supabase/server";

export const PUBLIC_LISTING_COLUMNS="id,seller_id,title,description,category,price_cny_minor,price_usd_minor,status,scan_status,published_at,created_at" as const;

function publishedListings<Columns extends "id"|"id,title,description,price_cny_minor,price_usd_minor"|typeof PUBLIC_LISTING_COLUMNS>(columns:Columns){
 return createClient().from("sasi_market_listings").select(columns)
  .eq("status","published").eq("scan_status","clean")
  .abortSignal(AbortSignal.timeout(5000));
}

export const publishedMarketplacePage=cache(async (id:string)=>{
 const {data,error}=await publishedListings("id,title,description,price_cny_minor,price_usd_minor").eq("id",id).maybeSingle();
 if(error)throw error;
 return data;
});

export async function publishedMarketplacePages(){
 const {data,error}=await publishedListings("id").order("published_at",{ascending:false}).limit(1000);
 if(error)throw error;
 return data??[];
}

export async function publicMarketplaceListings(){
 const {data,error}=await publishedListings(PUBLIC_LISTING_COLUMNS).order("published_at",{ascending:false}).limit(36);
 if(error)throw error;
 return (data??[]).map(item=>({...item,description:item.description.slice(0,800)}));
}
