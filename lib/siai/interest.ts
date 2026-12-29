import 'server-only';
import {unstable_cache} from 'next/cache';
import {createAdminClient} from '@/lib/supabase/admin';
import {headers} from 'next/headers';
import {seoSiteForRequest} from '@/lib/seo/siai-domain-policy';

import type {InterestWindow, InterestRow, InterestSnapshot} from './interest-ranking';
export {SIAI_WINDOWS,publishedMetric,searchPositions} from './interest-ranking';
export type {InterestWindow,InterestSnapshot} from './interest-ranking';

export async function interestSite() {
  const h = await headers();
  return new URL(seoSiteForRequest(h.get('host'), h.get('x-forwarded-host'), h.get('x-lingxi-public-host'))).hostname;
}

const load = unstable_cache(async (site: string, hours: InterestWindow) => {
  if (process.env.SIAI_INTEREST_ENABLED !== '1') return null;
  try {
    const {data, error} = await createAdminClient().rpc('siai_interest_windows', {p_site: site, p_hours: hours});
    if (!error && data && Array.isArray(data.rows) && typeof data.asOf === 'string') {
      return data as {asOf: string; rows: InterestRow[]};
    }
  } catch {
    // The public directory remains available while the metrics store is unavailable.
  }
  return null;
}, ['siai-directory-interest-v3'], {revalidate: 300});

export async function siaiInterest(hours: InterestWindow = 24):Promise<InterestSnapshot> {
  const site = await interestSite();
  const snapshot = await load(site, hours);
  return {site, hours, asOf: snapshot?.asOf ?? null, rows: snapshot?.rows ?? []};
}
