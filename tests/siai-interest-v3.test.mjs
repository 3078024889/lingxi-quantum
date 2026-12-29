import assert from 'node:assert/strict';
import test from 'node:test';
import {publishedMetric,searchPositions} from '../lib/siai/interest-ranking.ts';

const row=(kind,product,current_count,previous_count)=>({kind,product,current_count,previous_count});
const snapshot={site:'lingxifield.cn',hours:24,asOf:'2026-12-29T10:00:00Z',rows:[
 row('search',null,30,29),row('search','older',7,9),row('search','new',11,0),
 row('search','tied',7,8),row('search','muted',4,7),row('official',null,35,40),row('official','muted',6,8),
]};
test('search ranks across the whole cohort with ties and a publication floor',()=>{
 assert.deepEqual([...searchPositions(snapshot,['older','tied','muted','new'],'current').values()].map(x=>[x.id,x.rank]),[['new',1],['older',2],['tied',2]]);
 assert.equal(searchPositions(snapshot,['older','tied','muted','new'],'previous').size,0);
});
test('official choices do not count as searches and thresholds apply per metric',()=>{
 assert.equal(publishedMetric(snapshot,'search','muted','current'),null);
 assert.equal(publishedMetric(snapshot,'official','muted','current'),6);
 assert.equal(publishedMetric(snapshot,'official','muted','previous'),8);
 assert.equal(publishedMetric(snapshot,'detail','muted','current'),null);
});
