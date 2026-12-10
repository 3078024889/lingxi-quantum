import {createClient} from "@/lib/supabase/server";

function publishedListings(columns:"id"|"id,title,description"){
 return createClient().from("sasi_market_listings").select(columns)
  .eq("status","published").eq("scan_status","clean")
  .abortSignal(AbortSignal.timeout(5000));
}

export async function publishedMarketplacePage(id:string){
 const {data,error}=await publishedListings("id,title,description").eq("id",id).maybeSingle();
 if(error)throw error;
 return data as {id:string;title:string;description:string}|null;
}

export async function publishedMarketplacePages(){
 const {data,error}=await publishedListings("id").order("published_at",{ascending:false}).limit(1000);
 if(error)throw error;
 return (data??[]) as {id:string}[];
}
