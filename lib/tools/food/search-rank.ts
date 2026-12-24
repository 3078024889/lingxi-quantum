import {detectFoodState} from './cooking';

// 搜索重排：按"人想找什么"排序，而不是数据库返回顺序。
// 规则：中文精确匹配 > 菜品意图命中菜品 > 熟食 > 常用度 > 名称短；
// 生/干食材、酱料调料在没被点名时降权（搜"沙拉"不该先出沙拉酱，搜"寿司"不该先出海苔）。
type Rankable={name_zh?:string;name_en?:string;aliases?:string[];category?:string;
 popularity?:number;estimated?:boolean;state?:string;score?:number};
const norm=(s:string)=>s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,'');
// 搜这些词时用户要的是成品菜，不是配料
const DISH_INTENT=/沙拉|寿司|汉堡|披萨|面|饭|汤|粥|饺|包|饼|蛋糕|三明治|卷|salad|sushi|burger|pizza|soup|noodle|rice|dumpling|cake|sandwich/;
const CONDIMENT=/酱|油$|醋|粉$|调料|dressing|sauce|mayonnaise|ketchup|vinegar|seasoning/;
const INGREDIENT_ONLY=/海苔|紫菜|面粉|淀粉|酵母|seaweed|flour|starch|yeast/;

export function rankScore(item:Rankable,query:string):number{
 const q=norm(query);if(!q)return 0;
 const zh=norm(item.name_zh||''),en=norm(item.name_en||'');
 const aliases=(item.aliases||[]).map(norm);
 let s=0;
 if(zh===q)s+=1000;                       // 中文名精确命中（米饭→米饭）
 else if(aliases.includes(q))s+=900;       // 别名精确命中
 else if(en===q)s+=850;
 else if(zh.startsWith(q))s+=500;
 else if(zh.includes(q))s+=300;
 else if(aliases.some(a=>a.includes(q)||q.includes(a)))s+=200;
 else if(en.includes(q))s+=120;
 const state=item.state||detectFoodState(item.name_zh||'',item.name_en||'');
 if(state==='熟'||state==='成品')s+=80;    // 熟食优先
 if(state==='生'||state==='干')s-=120;     // 生米/干面条靠后并标注
 if(DISH_INTENT.test(q)){
  if(item.estimated||/菜|餐|复合|主食|小吃/.test(item.category||''))s+=150;
  if(CONDIMENT.test(zh+en)&&!CONDIMENT.test(q))s-=250;
  if(INGREDIENT_ONLY.test(zh+en)&&zh!==q)s-=250;
 }
 s+=(item.popularity||0);                  // 常用度加权（0-100）
 s-=Math.min(60,zh.length*2);              // 名字越短越像用户要的
 return s;
}
export function rankFoodResults<T extends Rankable>(items:T[],query:string,limit=30):T[]{
 const seenId=new Set<number>(),seenName=new Set<string>();
 return items
  .filter((x:any)=>{const id=Number(x.food_id);const key=norm(x.name_zh||x.name_en||'');
   if(seenId.has(id)||(key&&seenName.has(key)))return false;
   seenId.add(id);if(key)seenName.add(key);return true;})
  .map(x=>({x,s:rankScore(x,query)}))
  .sort((a,b)=>b.s-a.s)
  .slice(0,limit).map(({x})=>x);
}
