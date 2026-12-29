export const SIAI_WINDOWS = [24, 168, 720] as const;
export type InterestWindow = typeof SIAI_WINDOWS[number];
export type InterestKind = 'search' | 'official' | 'detail' | 'compare';
export type InterestRow = {
  kind: InterestKind; product: string | null;
  current_count: number; previous_count: number;
};

export type InterestSnapshot = {site:string; hours:InterestWindow; asOf:string|null; rows:InterestRow[]};

export function publishedMetric(snapshot: InterestSnapshot, kind: InterestKind, product: string, period: 'current' | 'previous') {
  const key = period === 'current' ? 'current_count' : 'previous_count';
  const total = snapshot.rows.find(row => row.kind === kind && row.product === null)?.[key] ?? 0;
  const count = snapshot.rows.find(row => row.kind === kind && row.product === product)?.[key] ?? 0;
  return total >= 30 && count >= 5 ? count : null;
}

export function searchPositions(snapshot: InterestSnapshot, ids: string[], period: 'current' | 'previous') {
  const ranked = ids.flatMap(id => {
    const count = publishedMetric(snapshot, 'search', id, period);
    return count === null ? [] : [{id, count}];
  }).sort((a, b) => b.count - a.count || a.id.localeCompare(b.id)).slice(0, 100);
  let rank = 0;
  return new Map(ranked.map((entry, i) => {
    if (entry.count !== ranked[i - 1]?.count) rank = i + 1;
    return [entry.id, {...entry, rank}];
  }));
}
