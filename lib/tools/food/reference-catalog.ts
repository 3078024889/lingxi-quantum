// Imported by the server search route only. Never send the complete catalog to a browser.
import records from '@/data/nutrition/reference-foods.json';
import taiwan from '@/data/nutrition/tfda-foods.json';
import aliases from '@/data/nutrition/common-food-aliases.json';
import {COMMON_FOOD_VOCABULARY} from './common-food-vocabulary';
import {GLOBAL_FOOD_IDENTITIES} from './global-food-identity';
import {resolveFoodEntity} from './entity-resolver';
import type {FoodChoice,Nutrients} from './meal-calculation';

type Reference={id:number;name:string;n:Nutrients;portions:{label:string;grams:number}[]};
const BASE=1000000000;
export const normalizeReferenceQuery=(s:string)=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[_\W]+/g,' ').trim();
const normalizeAlias=(s:string)=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/g,' ');
const terms=new Map<string,string>();
for(const a of aliases)for(const [lang,names] of Object.entries(a.aliases))for(const name of names){const n=normalizeAlias(name);terms.set(n,a.match);if(['fr','es','pt'].includes(lang))terms.set(n+'s',a.match);if(lang==='de')terms.set(n+'n',a.match);}
terms.set('heidelbeere','blueberries');terms.set('heidelbeeren','blueberries');
for(const f of COMMON_FOOD_VOCABULARY){terms.set(normalizeAlias(f.zh),f.label);}
for(const f of GLOBAL_FOOD_IDENTITIES)for(const a of f.aliases)if(!terms.has(normalizeAlias(a)))terms.set(normalizeAlias(a),f.names.en.split('/')[0].trim());
const index=(records as Reference[]).map(food=>({food,text:normalizeReferenceQuery(food.name)}));
const porkCuts = new Map<number,{zh:string;en:string;portionBasis?:'edible-ribs'}>([
 [168300,{zh:'烤猪背肋排',en:'Roasted pork back ribs',portionBasis:'edible-ribs'}],
 [169178,{zh:'烤猪腹肋排',en:'Roasted pork spare ribs',portionBasis:'edible-ribs'}],
 [167854,{zh:'炖猪腹肋排',en:'Braised pork spare ribs',portionBasis:'edible-ribs'}],
 [2705894,{zh:'猪肋排（做法未注明）',en:'Pork ribs (preparation unspecified)',portionBasis:'edible-ribs'}],
 [168293,{zh:'煎带骨猪排',en:'Pan-fried bone-in pork chop'}],
 [167892,{zh:'煎无骨猪排',en:'Pan-fried boneless pork chop'}],
 [172336,{zh:'菜籽油',en:'Canola oil'}],
 [169698,{zh:'玉米淀粉',en:'Cornstarch'}],
 [174523,{zh:'烧烤酱（通用参考）',en:'Barbecue sauce (generic reference)'}],
]);
const porkQueries = [
 {aliases:['baby back ribs','baby back rib','back ribs','backribs','pork back ribs','猪背肋排','烤猪背肋排','烤猪肋排','豬背肋排'],ids:[168300]},
 {aliases:['pork ribs','pork rib','猪排骨','排骨','猪肋排','猪肋骨','豬排骨','豬肋排','豬肋骨'],ids:[2705894,168300,169178,167854]},
 {aliases:['spare ribs','spareribs','pork spare ribs','pork spareribs','猪腹肋排','豬腹肋排'],ids:[169178,167854]},
 {aliases:['roasted pork spare ribs','烤猪腹肋排','烤豬腹肋排'],ids:[169178]},
 {aliases:['braised pork spare ribs','炖猪腹肋排','燉豬腹肋排'],ids:[167854]},
 {aliases:['fried pork ribs','deep fried pork ribs','fried spare ribs','deep fried spare ribs','fried baby back ribs','fried ribs','炸排骨','油炸排骨','炸猪排骨','炸猪肋排','炸猪肋骨','炸豬排骨','炸豬肋排','蒜香炸排骨','蒜香排骨','椒盐排骨','椒鹽排骨'],ids:[2705894,168300,169178,167854],referenceOnly:true},
 {aliases:['pork chop','pork chops','pan fried pork chop','猪排','豬排','煎猪排','煎豬排'],ids:[168293,167892]},
 {aliases:['fried pork chop','deep fried pork chop','炸猪排','炸豬排'],ids:[168293,167892],referenceOnly:true},
];
const preparationKey=(s:string)=>normalizeAlias(s).replace(/[-‐‑–—]+/g,' ').replace(/\s+/g,' ');
const pantryQueries = [
 {aliases:['canola oil','菜籽油','芥花油'],ids:[172336]},
 {aliases:['cornstarch','corn starch','玉米淀粉','玉米澱粉'],ids:[169698]},
 {aliases:['barbecue sauce','bbq sauce','烧烤酱','燒烤醬'],ids:[174523]},
];
export function searchSpecificReferences(raw:string):FoodChoice[]{
 const query=preparationKey(raw);
 const match=[...porkQueries,...pantryQueries].find(group=>group.aliases.includes(query));
 if(!match)return [];
 return match.ids.flatMap(id=>{
  const item=referenceFoodById(BASE+id);
  return item?[{...item,manualOnly:true,...('referenceOnly' in match&&match.referenceOnly?{preparationMatch:'reference-only' as const}:{})}]:[];
 });
}
export function referenceFoodById(id:number):FoodChoice|null{
 const regional=taiwan.find(f=>f.id===id);
 if(regional)return {food_id:id,name_zh:regional.name_zh,name_en:regional.name_en||regional.name_zh,source:'Taiwan FDA · Open Government Data License 1.0',source_url:'https://data.gov.tw/dataset/8543',per100:regional.n};
 const food=(records as Reference[]).find(f=>BASE+f.id===id);
 const cut=food&&porkCuts.get(food.id);
 return food?{food_id:id,name_zh:cut?.zh||food.name,name_en:cut?.en||food.name,displayNames:referenceNames(food.name),source:'USDA FoodData Central · CC0',source_url:`https://fdc.nal.usda.gov/food-details/${food.id}/nutrients`,per100:food.n,...(cut?.portionBasis?{portionBasis:cut.portionBasis}:{}),portions:cut?.portionBasis?[]:food.portions.slice(0,8)}:null;
}
export function referenceSearchTerm(raw:string){
 const exact=terms.get(normalizeAlias(raw));if(exact)return exact;
 const entity=resolveFoodEntity(raw);return entity.confidence===1?entity.canonical:raw;
}
export function searchReferenceFoods(raw:string,limit=16):FoodChoice[]{
 const specific=searchSpecificReferences(raw);
 if(specific.length)return specific.slice(0,limit);
 const identity=GLOBAL_FOOD_IDENTITIES.find(f=>[f.key,...f.aliases].some(a=>normalizeAlias(a)===normalizeAlias(raw)));
 const native=normalizeAlias(identity?.names.zh||raw);
 const regional=(taiwan as {id:number;name_zh:string;name_en:string;aliases:string[];n:Nutrients}[]).filter(f=>[f.name_zh,f.name_en,...f.aliases].some(a=>a&&normalizeAlias(a).includes(native))).sort((a,b)=>Number(b.name_zh===raw)-Number(a.name_zh===raw)).slice(0,limit).map(f=>({food_id:f.id,name_zh:f.name_zh,name_en:f.name_en||f.name_zh,source:'Taiwan FDA · Open Government Data License 1.0',source_url:'https://data.gov.tw/dataset/8543',manualOnly:true,per100:f.n}));
 const query=referenceSearchTerm(raw),normalized=normalizeReferenceQuery(query);
 if(!normalized||/[^\x00-\x7F]/.test(query))return regional;
 const tokens=normalized.split(' ').filter(Boolean).map(x=>x.endsWith('ies')?x.slice(0,-3)+'y':x.length>3&&x.endsWith('s')?x.slice(0,-1):x);
 const international=index.map(({food,text})=>{
  const words=text.split(' ').map(x=>x.endsWith('ies')?x.slice(0,-3)+'y':x.length>3&&x.endsWith('s')?x.slice(0,-1):x);
  if(!tokens.every(t=>words.includes(t)))return null;
  const score=(text===normalized?1000:0)+(text.startsWith(normalized)?100:0)+(text.includes('raw')?10:0)-text.length/100;
  return {food,score};
 }).filter((x):x is NonNullable<typeof x>=>x!==null).sort((a,b)=>b.score-a.score).slice(0,limit).map(({food})=>({
  food_id:BASE+food.id,name_zh:food.name,name_en:food.name,displayNames:referenceNames(food.name),source:'USDA FoodData Central · CC0',source_url:`https://fdc.nal.usda.gov/food-details/${food.id}/nutrients`,manualOnly:true,per100:food.n,portions:food.portions.slice(0,8)
 }));
 return [...regional,...international].slice(0,limit);
}
function referenceNames(description:string):Record<string,string>{
 const normalized=normalizeReferenceQuery(description);
 const entry=aliases.find(a=>normalized===normalizeReferenceQuery(a.match)||normalized.startsWith(normalizeReferenceQuery(a.match)+' '));
 if(!entry)return {};
 return Object.fromEntries(Object.entries(entry.aliases).map(([lang,values])=>[lang,`${values[0]} · ${description}`]));
}
