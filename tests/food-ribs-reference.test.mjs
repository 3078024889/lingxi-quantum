import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const root = new URL('../', import.meta.url);
const cache = new Map();
function load(url) {
  if (cache.has(url.href)) return cache.get(url.href);
  const source = readFileSync(url, 'utf8');
  if (url.pathname.endsWith('.json')) return JSON.parse(source);
  const exports = {};
  cache.set(url.href, exports);
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  });
  runInNewContext(outputText, { exports, require: name => {
    const relative = name.startsWith('@/');
    const path = relative ? name.slice(2) : name;
    return load(new URL(path.endsWith('.json') ? path : `${path}.ts`, relative ? root : url));
  } });
  return exports;
}

const { searchReferenceFoods, referenceFoodById } = load(new URL('lib/tools/food/reference-catalog.ts', root));
const { calculateReferences } = load(new URL('lib/tools/food/meal-calculation.ts', root));

test('English and Chinese aliases resolve to the same source and scale edible rib weight', () => {
  for (const query of ['baby back ribs', 'baby-back ribs', '猪背肋排']) {
    const [food] = searchReferenceFoods(query);
    assert.equal(food.food_id, 1000168300);
    assert.equal(food.portionBasis, 'edible-ribs');
    assert.match(food.source_url, /\/168300\/nutrients$/);
    assert.equal(food.portions.length, 0);
    const result = calculateReferences([{ food: referenceFoodById(food.food_id), grams: '200' }]);
    assert.equal(result.total.kcal, 584);
    assert.equal(result.total.protein_g, 46.02);
  }
});

test('deep-fried searches return clearly marked cooked references without inventing measurements', () => {
  for (const query of ['炸猪排骨', '炸豬肋排', 'deep-fried pork ribs', 'fried spare ribs', '椒盐扇骨', '椒鹽扇骨', 'salt-and-pepper pork ribs']) {
    const results = searchReferenceFoods(query);
    assert.equal(results.length, 4);
    for (const food of results) {
      assert.equal(food.preparationMatch, 'reference-only');
      assert.equal(food.portionBasis, 'edible-ribs');
      assert.match(food.source_url, /^https:\/\/fdc\.nal\.usda\.gov\//);
      assert.doesNotMatch(food.name_en, /\b(raw|fried)\b/i);
    }
  }
  assert.equal(searchReferenceFoods('炸猪排')[0].preparationMatch, 'reference-only');
  assert.equal(searchReferenceFoods('pan-fried pork chop')[0].food_id, 1000168293);
});

test('adding retained oil and coating increases the estimate by their verified component values', () => {
  const foods = [
    {food:searchReferenceFoods('baby back ribs')[0],grams:'200'},
    {food:searchReferenceFoods('菜籽油')[0],grams:'10'},
    {food:searchReferenceFoods('cornstarch')[0],grams:'10'},
  ];
  const result=calculateReferences(foods);
  assert.equal(result.total.grams,220);
  assert.ok(Math.abs(result.total.kcal-710.5)<1e-8);
  assert.match(result.items[1].source_url,/172336/);
  assert.match(result.items[2].source_url,/169698/);
});

test('common cooked foods resolve to their distinct USDA food and preparation records', () => {
  const cases = [
    ['炸雞翅', 173628, 324], ['烤鸡翅', 173630, 254], ['stewed chicken wings', 172393, 181],
    ['炸豆腐', 172451, 270], ['炸吳郭魚', 2706322, 237], ['grilled tilapia', 2706320, 142],
    ['煎荷包蛋', 173423, 196], ['hard-boiled egg', 173424, 155],
  ];
  for (const [query, id, kcal] of cases) {
    const [food] = searchReferenceFoods(query);
    assert.equal(food.source_url, `https://fdc.nal.usda.gov/food-details/${id}/nutrients`);
    assert.equal(food.per100.kcal, kcal);
    assert.equal(food.preparationMatch, undefined);
  }
  for (const food of searchReferenceFoods('fried chicken wings')) {
    assert.equal(food.portionBasis, 'edible-wings');
    assert.equal(food.portions.length, 0);
  }
  assert.equal(searchReferenceFoods('炸豆腐')[0].displayNames.zh, '炸豆腐');
});

test('fruit names match words and keep apples distinct from pineapple', () => {
  for (const query of ['apple','苹果','manzana']) {
    const foods=searchReferenceFoods(query);
    assert(foods.length>0);
    assert.match(foods[0].name_en,/\bapples?\b/i);
    assert(foods.every(food=>!/pineapple/i.test(food.name_en)));
  }
});

test('similar prepared dishes and individual recipe ingredients carry separate source labels', () => {
  const ramen=searchReferenceFoods('味噌拉面');
  assert.equal(ramen[0].food_id,1002709153);
  assert.equal(ramen[0].referenceContext,'similar-dish');
  assert(!ramen.some(food=>/dry/i.test(food.name_en)));
  const salad=searchReferenceFoods('ensalada griega');
  assert.equal(salad[0].food_id,1002709830);
  assert(salad.slice(1).every(food=>food.referenceContext==='ingredients'&&food.source_url.includes('fdc.nal.usda.gov')));
  const feta=salad.find(food=>food.food_id===1000173420);
  const tomato=salad.find(food=>food.food_id===1000170457);
  assert(feta&&tomato);
  assert.equal(calculateReferences([{food:feta,grams:'20'},{food:tomato,grams:'100'}]).total.kcal,71);
});
