type FeaturedListing={status:string;scan_status:string;published_at?:string|null;created_at:string};
export function selectFeaturedListings<T extends FeaturedListing>(listings:readonly T[]):T[]{
 return listings.filter(item=>item.status==="published"&&item.scan_status==="clean")
  .sort((a,b)=>Date.parse(b.published_at||b.created_at)-Date.parse(a.published_at||a.created_at)).slice(0,2);
}
