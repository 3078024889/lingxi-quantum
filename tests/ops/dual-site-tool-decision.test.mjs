import assert from 'node:assert/strict';
import test from 'node:test';
import { decideRelease } from '../../scripts/audit/dual-site-tool-decision.mjs';

const candidate = 'a'.repeat(40);
const tools = ['pdf-to-text'];
const states = { candidate, toolSlugs: tools, observations: [], evidence: [] };
const required = ['candidate-build', 'word97-sign-export', 'originals-allowance', 'rollback',
  'tool:pdf-to-text', 'tool:originals/fusion', 'tool:originals/time-machine',
  'tool:originals/archaeology', 'tool:originals/inspector', 'tool:originals/universal-fit'];
const evidence = ['cn', 'com'].flatMap(site => required.map(check => ({
  site, candidate, check, status: 'passed', reference: `test run ${site}/${check}`,
  networks: ['workstation', 'remote-runner'], accounts: ['qa-a', 'qa-b'],
})));

test('a public 200 and an older release do not pass a tool workflow', () => {
  const result = decideRelease({ ...states,
    observations: [{ site: 'com', route: '/tools/pdf-to-text', status: 200 }],
    evidence: [{ ...evidence[4], candidate: 'b'.repeat(40) }],
  });
  assert.equal(result.decision, 'hold');
  assert.equal(result.results[1].publicRoutes[0].status, 200);
  assert.equal(result.results[1].counts.missing, 6);
});

test('complete exact-candidate evidence is required at both sites', () => {
  assert.equal(decideRelease({ ...states, evidence }).decision, 'ready-for-reviewed-cutover');
  const partial = evidence.filter(row => row.site !== 'com' || row.check !== 'tool:pdf-to-text');
  assert.equal(decideRelease({ ...states, evidence: partial }).decision, 'hold');
  const failed = evidence.map(row => row.site === 'com' && row.check === 'rollback' ? { ...row, status: 'failed' } : row);
  assert.equal(decideRelease({ ...states, evidence: failed }).decision, 'hold');
});

test('one network or one account cannot satisfy dual-network allowance', () => {
  const original = evidence.find(row => row.check === 'originals-allowance');
  for (const bad of [{ networks: ['shared', 'shared'] }, { accounts: ['same', 'same'] }]) {
    assert.throws(() => decideRelease({ ...states, evidence: [{ ...original, ...bad }] }), /Distinct network and account/);
  }
  assert.throws(() => decideRelease({ ...states, evidence: [evidence[0], evidence[0]] }), /Duplicate evidence/);
});
