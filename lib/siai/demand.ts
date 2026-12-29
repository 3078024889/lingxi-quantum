import 'server-only';
import {unstable_cache} from 'next/cache';
import {createAdminClient} from '@/lib/supabase/admin';
import type {TaskFacet} from '@/lib/siai-home-facets';

export type PublicDemand = {id:string;summary:string;task:TaskFacet;budget:string;region:string;response:string|null;source:string|null;state:'published'|'answered'|'resolved'};
export const getPublicDemands = unstable_cache(async ():Promise<PublicDemand[]> => {
 try {
  const {data,error}=await createAdminClient().from('siai_directory_demands')
    .select('id,public_summary,task,budget,region,response,source,state')
    .in('state',['published','answered','resolved']).order('reviewed_at',{ascending:false}).limit(30);
  if (!error && data) return data.map(({public_summary,...row})=>({...row,summary:public_summary})) as PublicDemand[];
 } catch {}
 return [];
},['siai-directory-demands-v3'],{revalidate:300,tags:['siai-directory-demands']});
