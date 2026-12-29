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

const documentedPlans = {
  chatgpt: [['ChatGPT Plus', 'monthly', 'USD', 2000, 'account']],
  claude: [['Claude Pro', 'monthly', 'USD', 2000, 'account'], ['Claude Pro', 'annual', 'USD', 20000, 'account']],
  gemini: [['Google AI Pro', 'monthly', 'USD', 1999, 'account']],
} as const;
type Plan = readonly [string, 'monthly' | 'annual', 'USD', number, 'account'];

export function numericPlans(row: SiaiHomeRow) {
  if (!row.priceSource || !row.checkedAt || row.recordStatus === 'source_preview') return [];
  return ((documentedPlans as Partial<Record<string, readonly Plan[]>>)[row.id] ?? [])
    .filter(([, cycle, , cents]) => row.price.includes('$' + cents / 100 + (cycle === 'monthly' ? '/月' : '/年')));
}

export const priceLabel = (currency: string, cents: number, locale: SeoLocale) =>
  new Intl.NumberFormat(locale, {style:'currency',currency,currencyDisplay:'code'}).format(cents / 100);

export function vendorKey(row: Pick<SiaiHomeRow, 'id' | 'company'>) {
  if (['chatgpt','codex','openai-python','whisper'].includes(row.id) || row.company.toLowerCase() === 'openai') return 'openai';
  if (row.id === 'gemini') return 'google-alphabet';
  if (row.id === 'github-copilot') return 'github';
  if (row.id === 'microsoft-copilot') return 'microsoft';
  const key = row.company.normalize('NFKC').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return key || 'product-' + row.id;
}
