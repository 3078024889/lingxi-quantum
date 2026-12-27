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
const namedReferences = new Map<number,{zh:string;en:string;portionBasis?:FoodChoice['portionBasis']}>([
 [168300,{zh:'烤猪背肋排',en:'Roasted pork back ribs',portionBasis:'edible-ribs'}],
 [169178,{zh:'烤猪腹肋排',en:'Roasted pork spare ribs',portionBasis:'edible-ribs'}],
 [167854,{zh:'炖猪腹肋排',en:'Braised pork spare ribs',portionBasis:'edible-ribs'}],
 [2705894,{zh:'猪肋排（做法未注明）',en:'Pork ribs (preparation unspecified)',portionBasis:'edible-ribs'}],
 [168293,{zh:'煎带骨猪排',en:'Pan-fried bone-in pork chop'}],
 [167892,{zh:'煎无骨猪排',en:'Pan-fried boneless pork chop'}],
 [172336,{zh:'菜籽油',en:'Canola oil'}],
 [169698,{zh:'玉米淀粉',en:'Cornstarch'}],
 [174523,{zh:'烧烤酱（通用参考）',en:'Barbecue sauce (generic reference)'}],
 [172391,{zh:'炸鸡翅肉（去皮）',en:'Fried chicken wing meat, skin removed',portionBasis:'edible-wings'}],
 [172393,{zh:'炖鸡翅肉（去皮）',en:'Stewed chicken wing meat, skin removed',portionBasis:'edible-wings'}],
 [173628,{zh:'裹面糊炸鸡翅（带皮）',en:'Batter-fried chicken wings, with skin',portionBasis:'edible-wings'}],
 [173629,{zh:'裹干粉炸鸡翅（带皮）',en:'Flour-coated fried chicken wings, with skin',portionBasis:'edible-wings'}],
 [173630,{zh:'烤鸡翅（带皮）',en:'Roasted chicken wings, with skin',portionBasis:'edible-wings'}],
 [172451,{zh:'炸豆腐',en:'Fried tofu'}],
 [2706322,{zh:'炸罗非鱼',en:'Fried tilapia'}],
 [2706320,{zh:'烤罗非鱼',en:'Grilled tilapia'}],
 [173423,{zh:'煎鸡蛋',en:'Fried whole egg'}],
 [173424,{zh:'水煮鸡蛋（全熟）',en:'Hard-boiled whole egg'}],
 [2709153,{zh:'拉面（通用参考）',en:'Ramen bowl (generic reference)'}],
 [2709158,{zh:'肉蛋拉面',en:'Ramen bowl with meat and egg'}],
 [2709156,{zh:'鱼肉拉面',en:'Ramen bowl with fish'}],
 [2709157,{zh:'蔬菜拉面',en:'Vegetarian ramen bowl'}],
 [170457,{zh:'生红番茄',en:'Raw red tomato'}],
 [168409,{zh:'生黄瓜（带皮）',en:'Raw cucumber with peel'}],
 [170427,{zh:'生青椒',en:'Raw green bell pepper'}],
 [790577,{zh:'生红洋葱',en:'Raw red onion'}],
 [173420,{zh:'菲达奶酪',en:'Feta cheese'}],
 [169094,{zh:'罐装熟橄榄',en:'Canned ripe olives'}],
 [2710186,{zh:'橄榄油',en:'Olive oil'}],
 [2709830,{zh:'希腊沙拉（不含酱汁）',en:'Greek salad, no dressing'}],
]);
const dishReferences: {aliases:string[];ids:number[];wholeDishId?:number;context:NonNullable<FoodChoice['referenceContext']>}[]=[
 {aliases:['miso ramen','sapporo miso ramen','味噌拉面','味噌拉麵','味噌ラーメン','札幌味噌拉面'],ids:[2709153,2709158,2709156,2709157],context:'similar-dish'},
 {aliases:['greek salad','horiatiki','horiatiki salata','希腊沙拉','希臘沙拉','ギリシャ風サラダ','salade grecque','ensalada griega'],ids:[2709830,170457,168409,170427,790577,173420,169094,2710186],wholeDishId:2709830,context:'ingredients'},
];
const preparedFoodQueries = [
 {aliases:['baby back ribs','baby back rib','back ribs','backribs','pork back ribs','猪背肋排','烤猪背肋排','烤猪肋排','豬背肋排'],ids:[168300]},
 {aliases:['pork ribs','pork rib','猪排骨','排骨','猪肋排','猪肋骨','豬排骨','豬肋排','豬肋骨'],ids:[2705894,168300,169178,167854]},
 {aliases:['spare ribs','spareribs','pork spare ribs','pork spareribs','猪腹肋排','豬腹肋排'],ids:[169178,167854]},
 {aliases:['roasted pork spare ribs','烤猪腹肋排','烤豬腹肋排'],ids:[169178]},
 {aliases:['braised pork spare ribs','炖猪腹肋排','燉豬腹肋排'],ids:[167854]},
 {aliases:['fried pork ribs','deep fried pork ribs','fried spare ribs','deep fried spare ribs','fried baby back ribs','fried ribs','炸排骨','油炸排骨','炸猪排骨','炸猪肋排','炸猪肋骨','炸豬排骨','炸豬肋排','蒜香炸排骨','蒜香排骨','椒盐排骨','椒鹽排骨','椒盐扇骨','椒鹽扇骨','salt and pepper pork ribs','salt and pepper spare ribs'],ids:[2705894,168300,169178,167854],referenceOnly:true},
 {aliases:['pork chop','pork chops','pan fried pork chop','猪排','豬排','煎猪排','煎豬排'],ids:[168293,167892]},
 {aliases:['fried pork chop','deep fried pork chop','炸猪排','炸豬排'],ids:[168293,167892],referenceOnly:true},
 {aliases:['fried chicken wing','fried chicken wings','deep fried chicken wings','炸鸡翅','炸雞翅','香酥鸡翅','香酥雞翅'],ids:[173628,173629,172391]},
 {aliases:['chicken wing','chicken wings','鸡翅','雞翅'],ids:[173630,173628,173629,172391,172393]},
 {aliases:['roasted chicken wings','baked chicken wings','烤鸡翅','烤雞翅'],ids:[173630]},
 {aliases:['stewed chicken wings','炖鸡翅','燉雞翅'],ids:[172393]},
 {aliases:['fried tofu','deep fried tofu','炸豆腐','油炸豆腐'],ids:[172451]},
 {aliases:['fried tilapia','炸罗非鱼','炸吳郭魚','炸台灣鯛'],ids:[2706322]},
 {aliases:['grilled tilapia','烤罗非鱼','烤吳郭魚','烤台灣鯛'],ids:[2706320]},
 {aliases:['fried egg','fried eggs','煎鸡蛋','煎雞蛋','煎荷包蛋'],ids:[173423]},
 {aliases:['hard boiled egg','hard boiled eggs','水煮鸡蛋','水煮雞蛋','水煮蛋'],ids:[173424]},
 {aliases:['ramen','ramen bowl','拉面','拉麵','ラーメン','라멘'],ids:[2709153,2709158,2709156,2709157]},
];
const preparationKey=(s:string)=>normalizeAlias(s).replace(/[-‐‑–—]+/g,' ').replace(/\s+/g,' ');
const pantryQueries = [
 {aliases:['canola oil','菜籽油','芥花油'],ids:[172336]},
 {aliases:['cornstarch','corn starch','玉米淀粉','玉米澱粉'],ids:[169698]},
 {aliases:['barbecue sauce','bbq sauce','烧烤酱','燒烤醬'],ids:[174523]},
];
export function searchSpecificReferences(raw:string):FoodChoice[]{
 const query=preparationKey(raw);
 const dish=dishReferences.find(group=>group.aliases.some(alias=>preparationKey(alias)===query));
 if(dish)return dish.ids.flatMap(id=>{
  const item=referenceFoodById(BASE+id);
  return item?[{...item,manualOnly:true,...(id===dish.wholeDishId?{}:{referenceContext:dish.context})}]:[];
 });
 const match=[...preparedFoodQueries,...pantryQueries].find(group=>group.aliases.includes(query));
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
 if(!food)return null;
 const named=namedReferences.get(food.id);
 const names=referenceNames(food.name);
 return {food_id:id,name_zh:named?.zh||food.name,name_en:named?.en||food.name,
  displayNames:named?{...names,zh:named.zh,en:named.en}:names,
  source:'USDA FoodData Central · CC0',source_url:`https://fdc.nal.usda.gov/food-details/${food.id}/nutrients`,per100:food.n,
  ...(named?.portionBasis?{portionBasis:named.portionBasis}:{}),portions:named?.portionBasis?[]:food.portions.slice(0,8)};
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
 const query=referenceSearchTerm(raw),normalized=normalizeReferenceQuery(query);
 const regional=(taiwan as {id:number;name_zh:string;name_en:string;aliases:string[];n:Nutrients}[]).map(food=>{
  const score=Math.max(...[food.name_zh,food.name_en,...food.aliases].filter(Boolean).map(alias=>{
   const local=normalizeAlias(alias),english=normalizeReferenceQuery(alias);
   if(local===native||normalized&&english===normalized)return 3;
   if(normalized&&` ${english} `.includes(` ${normalized} `))return 2;
   return /[^\x00-\x7F]/.test(native)&&local.startsWith(native)?1:0;
  }),0);
  return {food,score};
 }).filter(row=>row.score>0).sort((a,b)=>b.score-a.score).slice(0,limit).map(({food:f})=>({food_id:f.id,name_zh:f.name_zh,name_en:f.name_en||f.name_zh,source:'Taiwan FDA · Open Government Data License 1.0',source_url:'https://data.gov.tw/dataset/8543',manualOnly:true,per100:f.n}));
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
