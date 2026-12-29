import 'server-only';
import {getSiaiCatalog} from '@/app/siai/catalog-data';
import {rankSiaiDirectoryRows} from '@/app/siai/capital-ranking';
import {searchPositions,siaiInterest,SIAI_WINDOWS} from './interest';

export async function rankingView(value: string|undefined) {
 const hours=SIAI_WINDOWS.find(h=>String(h)===value)??24;
 const {curated,rows}=getSiaiCatalog();
 const snapshot=await siaiInterest(hours);
 const enriched=rankSiaiDirectoryRows(rows);
 const ids=enriched.map(row=>row.id);
 const current=searchPositions(snapshot,ids,'current'), previous=searchPositions(snapshot,ids,'previous');
 const directory=enriched.map(row=>{
  const here=current.get(row.id), before=previous.get(row.id);
  return {...row,searchRank:here?.rank??null,searchVolume:here?.count??null,
   searchChange:here&&before?before.rank-here.rank:null,searchVolumeSource:null};
 }).sort((a,b)=>(a.searchRank??Infinity)-(b.searchRank??Infinity)||a.name.localeCompare(b.name,'en')||a.id.localeCompare(b.id));
 return {curated,rows:directory,context:{hours,site:snapshot.site,asOf:snapshot.asOf}};
}
