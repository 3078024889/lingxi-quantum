import type {Nutrients} from './meal-calculation';

// 烹饪方式 × 油量：把"做法"变成可计算的参数，而不是藏在英文条目名里。
// 原理：不同做法的主要热量差来自吸油/加油量；蒸、煮、烤（无油）≈食材本身，
// 炒/煎/炸/凉拌按油量档位往每100g里加油（油 9 kcal/g、脂肪 1g/g）。
// 菜品库的估算值已按"正常油量"建模，用户改档位时只补差值，避免重复计油。
export const COOKING_METHODS = [
 {id:'steam', zh:'蒸', en:'Steamed', oilPer100:{low:0,normal:0,high:0}},
 {id:'boil', zh:'煮', en:'Boiled', oilPer100:{low:0,normal:0,high:0}},
 {id:'stew', zh:'炖/焖', en:'Stewed', oilPer100:{low:1,normal:2,high:4}},
 {id:'stirfry', zh:'炒', en:'Stir-fried', oilPer100:{low:2,normal:5,high:9}},
 {id:'panfry', zh:'煎', en:'Pan-fried', oilPer100:{low:3,normal:6,high:10}},
 {id:'deepfry', zh:'炸', en:'Deep-fried', oilPer100:{low:7,normal:11,high:16}},
 {id:'grill', zh:'烤', en:'Grilled/Roasted', oilPer100:{low:0,normal:2,high:4}},
 {id:'cold', zh:'凉拌', en:'Cold-dressed', oilPer100:{low:1,normal:3,high:6}},
 {id:'raw', zh:'生食', en:'Raw', oilPer100:{low:0,normal:0,high:0}},
] as const;
export type CookingMethod = typeof COOKING_METHODS[number]['id'];
export type OilLevel = 'low'|'normal'|'high';
export const OIL_LEVELS:{id:OilLevel;zh:string;en:string}[]=[
 {id:'low',zh:'少油',en:'Less oil'},
 {id:'normal',zh:'正常油量',en:'Regular oil'},
 {id:'high',zh:'多油',en:'More oil'},
];
const methodOf=(id?:string)=>COOKING_METHODS.find(m=>m.id===id);

/**
 * 按做法+油量修正每100g营养。
 * baselineMethod/baselineOil 表示 per100 本身已包含的做法（如菜品估算=炒·正常），
 * 只补油量差；食材类条目 baseline 为生食，选炒/炸即全额加油。
 */
export function adjustForCooking(per100:Nutrients,method:CookingMethod,oil:OilLevel,
 baselineMethod:CookingMethod='raw',baselineOil:OilLevel='normal'):Nutrients{
 const target=methodOf(method)?.oilPer100[oil]??0;
 const base=methodOf(baselineMethod)?.oilPer100[baselineOil]??0;
 const deltaOil=target-base;
 if(!deltaOil||per100.kcal==null)return {...per100};
 return {...per100,
  kcal:Math.max(0,Math.round((per100.kcal+deltaOil*9)*10)/10),
  fat_g:per100.fat_g==null?null:Math.max(0,Math.round((per100.fat_g+deltaOil)*10)/10)};
}

// 生/熟状态标签：中文用户搜"米饭"要的是熟饭，生米必须明确标注且排后面。
export type FoodState='生'|'熟'|'干'|'成品';
export function detectFoodState(nameZh:string,nameEn:string):FoodState|undefined{
 const zh=nameZh||'',en=(nameEn||'').toLowerCase();
 if(/生|raw\b|uncooked/.test(zh)||/\braw\b|uncooked|dry\b/.test(en))return /干|dry/.test(zh+en)?'干':'生';
 if(/熟|cooked|boiled|steamed|roasted|grilled|fried|baked|prepared/.test(zh+en))return '熟';
 return undefined;
}
export const stateLabel=(s?:FoodState,lang='zh')=>!s?'':lang==='zh'?s:{'生':'Raw','熟':'Cooked','干':'Dry','成品':'Prepared'}[s];
