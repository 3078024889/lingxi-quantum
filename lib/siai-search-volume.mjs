const day = 86_400_000;

/** @typedef {{provider:string, scope:string, source:string, start:string, end:string}} VolumeSource */
/** @typedef {{counts:Map<string, number>, info:VolumeSource}} VolumeSnapshot */

/** @param {unknown} value */
function date(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? time : NaN;
}

/** @param {string|undefined} raw @returns {VolumeSnapshot|null} */
export function readSearchVolumeSnapshot(raw, now = Date.now()) {
  if (!raw) return null;
  try {
    const input = JSON.parse(raw);
    if (input.metric !== 'search-count' || typeof input.scope !== 'string' || !input.scope.trim()
      || typeof input.provider !== 'string' || !input.provider.trim() || !Array.isArray(input.products)) return null;
    const source = new URL(input.source);
    if (source.protocol !== 'https:' || source.username || source.password) return null;
    const start = date(input.start), end = date(input.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end - start !== 29 * day
      || end > now || now - end > 45 * day) return null;
    const counts = new Map();
    for (const item of input.products) {
      if (!/^[a-z0-9][a-z0-9-]{0,99}$/.test(item.id) || counts.has(item.id)
        || !Number.isSafeInteger(item.count) || item.count < 0) return null;
      counts.set(item.id, item.count);
    }
    if (!counts.size) return null;
    return { counts, info: { provider: input.provider, scope: input.scope, source: source.href,
      start: input.start, end: input.end } };
  } catch {
    return null;
  }
}

/**
 * @template {{id:string, name:string}} T
 * @param {readonly T[]} rows
 * @param {VolumeSnapshot|null} snapshot
 * @returns {Array<T & {searchVolume:number|null, searchRank:number|null}>}
 */
export function rankBySearchVolume(rows, snapshot) {
  const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
  const rowsWithCounts = rows.map(row => ({ ...row, searchVolume: snapshot?.counts.get(row.id) ?? null }));
  rowsWithCounts.sort((a, b) => (b.searchVolume ?? -1) - (a.searchVolume ?? -1)
    || collator.compare(a.name, b.name) || a.id.localeCompare(b.id));
  let lastCount = null;
  let rank = null;
  return rowsWithCounts.map((row, index) => {
    if (row.searchVolume === null) return { ...row, searchRank: null };
    if (row.searchVolume !== lastCount) rank = index + 1;
    lastCount = row.searchVolume;
    return { ...row, searchRank: rank };
  });
}
