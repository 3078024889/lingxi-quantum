import Link from 'next/link';
import {rankingSections} from '@/lib/siai/directory-v3';
import type {SeoLocale} from '@/lib/seo/global-seo';

export function RankingNavigation({locale, active = ''}: {locale: SeoLocale; active?: string}) {
  const zh = locale === 'zh';
  return <nav className="siai-v3-tabs" aria-label={zh?'榜单维度':'Ranking categories'}>
    {rankingSections.map(([key, name, english, context]) =>
      <Link key={key} href={key ? '/siai/' + key + (zh?'':'?lang=en') : (zh?'/siai':'/'+locale+'/siai')}
        aria-current={key === active ? 'page' : undefined}>
        <strong>{zh?name:english}</strong>{zh&&<small>{context}</small>}
      </Link>
    )}
  </nav>;
}
