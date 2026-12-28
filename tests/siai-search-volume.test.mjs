import assert from 'node:assert/strict';
import test from 'node:test';
import { readSearchVolumeSnapshot, rankBySearchVolume } from '../lib/siai-search-volume.mjs';

const now = Date.parse('2026-12-28T12:00:00Z');
const source = {
  metric: 'search-count', provider: 'Fixture source', scope: 'Worldwide', source: 'https://example.com/methodology',
  start: '2026-11-28', end: '2026-12-27',
  products: [{ id: 'new-project', count: 41 }, { id: 'another-project', count: 41 }, { id: 'large-company', count: 8 }],
};
const read = (value = source) => readSearchVolumeSnapshot(JSON.stringify(value), now);
const rows = [
  { id: 'large-company', name: 'Large Company', capitalRank: 1 },
  { id: 'unmeasured', name: 'A Product' },
  { id: 'new-project', name: 'New Project' },
  { id: 'another-project', name: 'Another Project' },
];

test('new projects can outrank the incumbent, ties share a rank and missing data stays unranked', () => {
  assert.deepEqual(rankBySearchVolume(rows, read()).map(r => [r.id, r.searchRank, r.searchVolume]), [
    ['another-project', 1, 41], ['new-project', 1, 41], ['large-company', 3, 8], ['unmeasured', null, null],
  ]);
  assert.deepEqual(rankBySearchVolume(rows, null).map(r => [r.id, r.searchRank]), [
    ['unmeasured', null], ['another-project', null], ['large-company', null], ['new-project', null],
  ]);
});

test('rejects relative indices, stale or invalid windows, duplicate IDs and invalid counts', () => {
  for (const patch of [
    { metric: 'relative-index' }, { start: '2026-09-01', end: '2026-09-30' }, { start: '2026-11-31' },
    { source: 'javascript:void(0)' }, { products: [{ id: 'new-project', count: -1 }] },
    { products: [source.products[0], source.products[0]] },
  ]) assert.equal(read({ ...source, ...patch }), null);
});
