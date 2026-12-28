import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const sites = { cn: 'https://lingxifield.cn', com: 'https://lingxifield.com' };
const originalSlugs = ['fusion', 'time-machine', 'archaeology', 'inspector', 'universal-fit'];
const operationalChecks = ['candidate-build', 'word97-sign-export', 'originals-allowance', 'rollback'];
const releaseId = /^[a-f0-9]{40}$/;

// These grades distinguish observations from completed customer workflows.
// Route availability can never substitute for an accepted file export.
export function decideRelease({ candidate, toolSlugs, observations, evidence }) {
  if (!releaseId.test(candidate)) throw new Error('A full candidate commit is required.');
  if (!Array.isArray(toolSlugs) || !toolSlugs.length) throw new Error('A tool catalog is required.');
  const checks = new Map();
  for (const item of evidence) {
    if (item.candidate !== candidate || !Object.hasOwn(sites, item.site)) continue;
    const key = `${item.site}/${item.check}`;
    if (checks.has(key)) throw new Error(`Duplicate evidence: ${key}`);
    if (!['passed', 'failed', 'blocked'].includes(item.status) || !item.reference?.trim()) {
      throw new Error(`Invalid evidence: ${key}`);
    }
    if (item.check === 'originals-allowance' && item.status === 'passed') {
      if (new Set(item.networks?.filter(Boolean)).size < 2 || new Set(item.accounts?.filter(Boolean)).size < 2) {
        throw new Error(`Distinct network and account evidence required: ${key}`);
      }
    }
    checks.set(key, item);
  }

  const requiredToolIds = [...new Set([...toolSlugs, ...originalSlugs.map(slug => `originals/${slug}`)])];
  const results = Object.keys(sites).map(site => {
    const publicRoutes = observations.filter(item => item.site === site);
    const lookup = check => {
      const item = checks.get(`${site}/${check}`);
      return { check, status: item?.status ?? 'missing', reference: item?.reference ?? null };
    };
    const operational = operationalChecks.map(lookup);
    const workflows = requiredToolIds.map(slug => lookup(`tool:${slug}`));
    const counts = Object.fromEntries(['passed', 'failed', 'blocked', 'missing'].map(status => [
      status, workflows.filter(row => row.status === status).length,
    ]));
    return { site, operational, counts, workflows, publicRoutes };
  });
  const ready = results.every(site => site.operational.every(row => row.status === 'passed')
    && site.counts.passed === requiredToolIds.length);
  return { candidate, decision: ready ? 'ready-for-reviewed-cutover' : 'hold', results };
}

async function observePublicRoute(site, route, request = fetch) {
  const url = new URL(route, sites[site]);
  const started = performance.now();
  const timestamp = new Date().toISOString();
  try {
    const response = await request(url, { redirect: 'manual', signal: AbortSignal.timeout(12_000) });
    await response.body?.cancel();
    if (response.status >= 300 && response.status < 400) {
      return { site, route, status: response.status, redirect: response.headers.get('location'),
        timestamp, durationMs: Math.round(performance.now() - started) };
    }
    return { site, route, status: response.status, timestamp, durationMs: Math.round(performance.now() - started) };
  } catch (error) {
    return { site, route, status: null, error: error.cause?.code ?? error.name,
      timestamp, durationMs: Math.round(performance.now() - started) };
  }
}

async function main() {
  const [candidate, reportPath, evidencePath] = process.argv.slice(2);
  if (!candidate || !reportPath || !releaseId.test(candidate)) {
    throw new Error('Usage: node scripts/audit/dual-site-tool-decision.mjs <commit> <report.json> [evidence.json]');
  }
  const fixtureMatrix = new URL('../../lib/tools/platform/fixture-matrix.json', import.meta.url);
  const { toolClassifications } = JSON.parse(await readFile(fixtureMatrix, 'utf8'));
  const evidence = evidencePath ? JSON.parse(await readFile(evidencePath, 'utf8')) : [];
  if (!Array.isArray(evidence)) throw new Error('Evidence must be an array.');
  const observations = (await Promise.all(Object.keys(sites).map(async site => {
    const routes = ['/api/health', '/tools', '/tools/e-sign-pdf', '/tools/pdf-crop', '/tools/pdf-remove-metadata',
      '/tools/pdf-to-text', '/tools/image-to-pdf', ...originalSlugs.map(slug =>
        `/tools/originals/${slug}${site === 'com' ? '?lang=en' : ''}`)];
    const entries = [];
    for (let index = 0; index < routes.length; index += 3) {
      entries.push(...await Promise.all(routes.slice(index, index + 3).map(route => observePublicRoute(site, route))));
    }
    return entries;
  }))).flat();
  const report = decideRelease({ candidate, toolSlugs: Object.keys(toolClassifications), observations, evidence });
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, { flag: 'wx' });
  console.log(JSON.stringify({ decision: report.decision, sites: report.results.map(({ site, counts, publicRoutes }) => ({
    site, counts, public200: publicRoutes.filter(route => route.status === 200).length,
    exceptions: publicRoutes.filter(route => route.status !== 200).map(({ route, status, error }) => ({ route, status, error })),
  })) }, null, 2));
  if (report.decision === 'hold') process.exitCode = 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
