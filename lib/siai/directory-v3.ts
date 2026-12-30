import type {SiaiHomeRow} from '@/components/SiaiRankingHome';
import type {SeoLocale} from '@/lib/seo/global-seo';

export const rankingSections = [
  ['', '今日热搜', 'Top searches', '有效搜索会话'],
  ['rising', '人气飙升', 'Rising', '本期与上期增长'],
  ['tasks', '任务能力', 'Task fit', '匹配依据与限制'],
  ['value', '免费与性价比', 'Plans & value', '同币种与同计费单位'],
  ['choices', '用户选择', 'User choices', '分开查看三类操作'],
  ['discover', '新锐发现', 'Discover', '最近资料与上架证据'],
] as const;

export const directorySectionNames = {
  rising: ['人气飙升', 'Rising products'],
  tasks: ['任务能力 · 按需求选 AI', 'Find AI for your task'],
  value: ['免费与性价比 · 按预算选 AI', 'Compare AI plans by budget'],
  choices: ['用户选择', 'User choices'],
  discover: ['新锐发现', 'Discover AI products'],
  demand: ['全球需求发现中心', 'AI demand discovery'],
  subscribe: ['资料订阅与免费嵌入', 'Subscribe and embed'],
  methodology: ['排名规则与分享', 'Ranking methodology and sharing'],
} as const;

export type DocumentedPlan = readonly [name:string, cycle:'monthly'|'annual', currency:'USD', cents:number, unit:'account'|'seat'|'license', market:'US', quota?:string];

const documentedPlans: Record<string, readonly DocumentedPlan[]> = {
  chatgpt: [['ChatGPT Plus', 'monthly', 'USD', 2000, 'account', 'US']],
  claude: [['Claude Pro', 'monthly', 'USD', 2000, 'account', 'US'], ['Claude Pro', 'annual', 'USD', 20000, 'account', 'US']],
  gemini: [['Google AI Pro', 'monthly', 'USD', 1999, 'account', 'US']],
  'github-copilot': [
    ['Copilot Pro', 'monthly', 'USD', 1000, 'seat', 'US'],
    ['Copilot Pro+', 'monthly', 'USD', 3900, 'seat', 'US'],
  ],
};

const fireflyPriceSource = 'https://www.adobe.com/products/firefly/plans.html?loc=en_US';
const fireflyPlans: readonly DocumentedPlan[] = [
  ['Firefly Standard','monthly','USD',999,'account','US','2,000'],
  ['Firefly Pro','monthly','USD',1999,'account','US','4,000'],
  ['Firefly Pro Plus','monthly','USD',4999,'account','US','10,000'],
  ['Firefly Premium','monthly','USD',19999,'license','US','50,000'],
];

const microsoftPriceSource = 'https://www.microsoft.com/en-us/copilot/pricing/individuals';
const microsoftPlans: readonly DocumentedPlan[] = [
  ['Microsoft 365 Personal','monthly','USD',999,'account','US'],
  ['Microsoft 365 Family','monthly','USD',1299,'account','US'],
  ['Microsoft 365 Premium','monthly','USD',1999,'account','US'],
  ['Microsoft 365 Pro','monthly','USD',9999,'account','US'],
];

export function numericPlans(row: SiaiHomeRow): readonly DocumentedPlan[] {
  if (row.id === 'adobe-firefly') return fireflyPlans;
  if (row.id === 'microsoft-copilot') return microsoftPlans;
  if (row.recordStatus === 'source_preview') return [];
  if (!row.priceSource || !row.checkedAt) return [];
  return (documentedPlans[row.id] ?? []).filter(([, cycle, , cents]) => {
    const amount = '$' + cents / 100;
    const marker = cycle === 'monthly' ? '/月' : '/年';
    return row.price.includes(amount + marker) || row.price.includes(amount + '/人' + marker);
  });
}

export function documentedPlanSource(row: SiaiHomeRow) {
  if (row.id === 'adobe-firefly') return {href:fireflyPriceSource,checkedAt:'2026-12-30'};
  if (row.id === 'microsoft-copilot') return {href:microsoftPriceSource,checkedAt:'2026-12-30'};
  return {href:row.priceSource,checkedAt:row.checkedAt};
}

export function planPriceLabel(plan: DocumentedPlan, locale: SeoLocale) {
  const [, cycle, currency, cents, unit] = plan;
  const amount = new Intl.NumberFormat(locale, {style:'currency',currency,currencyDisplay:'symbol',maximumFractionDigits:2,minimumFractionDigits:cents % 100 ? 2 : 0}).format(cents / 100);
  const period = locale === 'zh' ? (cycle === 'monthly' ? '月' : '年') : (cycle === 'monthly' ? 'mo' : 'yr');
  const perUnit = unit === 'account' ? '' : locale === 'zh' ? (unit === 'seat' ? '/人' : '/许可') : '/'+unit;
  return amount + perUnit + '/' + period;
}

export const priceLabel = (currency: string, cents: number, locale: SeoLocale) =>
  new Intl.NumberFormat(locale, {style:'currency',currency,currencyDisplay:'code'}).format(cents / 100);

export function vendorKey(row: Pick<SiaiHomeRow, 'id' | 'company'>) {
  if (['chatgpt','codex','openai-codex','openai-python','whisper'].includes(row.id) || row.company.toLowerCase() === 'openai') return 'openai';
  if (row.id === 'gemini') return 'google-alphabet';
  if (row.id === 'github-copilot') return 'github';
  if (row.id === 'microsoft-copilot') return 'microsoft';
  const key = row.company.normalize('NFKC').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return key || 'product-' + row.id;
}
