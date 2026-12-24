#!/usr/bin/env node
// Reusable .com apex cutover: point lingxifield.com/* at a pre-deployed,
// smoke-tested candidate Worker, verify, and roll back automatically on failure.
// Only the apex wildcard route is touched. www and every specialized route
// (admin facade, announcements, ...) are snapshotted before and verified
// unchanged after. The previous apex Worker name is read live from the
// Cloudflare API, so this works for every release, not one pinned SHA.
//
// Required env: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID,
//               CANDIDATE_WORKER (already deployed, workers.dev reachable),
//               CANDIDATE_URL (https://<candidate>.<subdomain>.workers.dev)
// Optional env: APEX_PATTERN (default lingxifield.com/*), ZONE_NAME.
const account = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
const candidate = process.env.CANDIDATE_WORKER;
const candidateUrl = (process.env.CANDIDATE_URL || "").replace(/\/$/, "");
const zoneName = process.env.ZONE_NAME || "lingxifield.com";
const apexPattern = process.env.APEX_PATTERN || "lingxifield.com/*";
if (!account || !token || !candidate || !candidateUrl)
  throw Error("CUTOVER_ENV_NOT_CONFIGURED");

const cloudBase = "https://api.cloudflare.com/client/v4";
async function cf(path, init = {}) {
  const res = await fetch(cloudBase + path, {
    ...init,
    headers: {
      authorization: "Bearer " + token,
      "content-type": "application/json",
      ...(init.headers || {}),
    },
    signal: AbortSignal.timeout(28000),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success)
    throw Error(
      "CLOUDFLARE_REQUEST_FAILED:" + path + ":HTTP_" + res.status +
        ":errors_" + JSON.stringify((json?.errors || []).map((e) => e.code)),
    );
  return json.result;
}
async function status(url, opts = {}) {
  try {
    const res = await fetch(url, {
      ...opts,
      redirect: "manual",
      signal: AbortSignal.timeout(30000),
    });
    return { status: res.status, headers: res.headers };
  } catch {
    return { status: 0, headers: new Headers() };
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Smoke set: representative public routes must answer 200 three times in a
// row; private APIs must stay 401 (auth not accidentally opened).
async function probe(base, phase, attempts = 3) {
  const routes = ["/", "/siai", "/tools", "/tools/pass", "/sitemap.xml", "/api/health"];
  const maxTries = phase === "POSTCUTOVER" ? 12 : attempts + 4;
  for (const path of routes) {
    let consecutive = 0;
    for (let i = 0; i < maxTries; i++) {
      const url = base + path + (phase === "POSTCUTOVER" ? "?__lx_release_gate=" + i : "");
      const result = await status(url);
      console.log(`PROBE_${phase} path=${path} attempt=${i + 1} http=${result.status}`);
      consecutive = result.status === 200 ? consecutive + 1 : 0;
      if (consecutive >= attempts) break;
      await sleep(phase === "POSTCUTOVER" ? 4000 : 3000);
    }
    if (consecutive < attempts)
      throw Error(`PROBE_${phase}_UNSTABLE:${path}:${consecutive}/${attempts}`);
  }
  for (const path of ["/api/sasi/marketplace/seller", "/api/sasi/marketplace/my-orders"]) {
    const x = await status(base + path);
    console.log(`PROBE_${phase}_PRIVATE ${path} HTTP_${x.status}`);
    if (x.status !== 401) throw Error(`PROBE_${phase}_PRIVATE_AUTH_FAILURE:${path}`);
  }
}

await probe(candidateUrl, "CANDIDATE");

const zones = await cf("/zones?name=" + encodeURIComponent(zoneName));
const matches = zones.filter((z) => z.name === zoneName && z.status === "active");
if (matches.length !== 1) throw Error("CLOUDFLARE_ZONE_NOT_UNAMBIGUOUS");
const zone = matches[0].id;

const routesBefore = await cf(`/zones/${zone}/workers/routes`);
const apex = routesBefore.filter((x) => x.pattern === apexPattern);
if (apex.length !== 1) throw Error("APEX_WILDCARD_ROUTE_NOT_UNIQUE");
const previous = apex[0].script;
if (previous === candidate) {
  console.log("APEX_ALREADY_ON_CANDIDATE:" + candidate);
  process.exit(0);
}
const othersBefore = routesBefore
  .filter((x) => x.pattern !== apexPattern)
  .map((x) => `${x.pattern}->${x.script}`)
  .sort()
  .join("\n");
console.log(`CUTOVER previous=${previous} candidate=${candidate}`);

const routeEndpoint = `/zones/${zone}/workers/routes/${apex[0].id}`;
async function setApex(script) {
  const result = await cf(routeEndpoint, {
    method: "PUT",
    body: JSON.stringify({ pattern: apexPattern, script }),
  });
  if (result.script !== script) throw Error("ROUTE_WRITE_MISMATCH");
}

let changed = false;
try {
  await setApex(candidate);
  changed = true;
  console.log("APEX_ROUTE_UPDATED");
  await probe("https://" + zoneName, "POSTCUTOVER", 2);
  const routesAfter = await cf(`/zones/${zone}/workers/routes`);
  const othersAfter = routesAfter
    .filter((x) => x.pattern !== apexPattern)
    .map((x) => `${x.pattern}->${x.script}`)
    .sort()
    .join("\n");
  if (othersAfter !== othersBefore) throw Error("SPECIALIZED_ROUTES_CHANGED_STOP");
  if (routesAfter.filter((x) => x.pattern === apexPattern && x.script === candidate).length !== 1)
    throw Error("APEX_ROUTE_NOT_PERSISTENT");
  console.log("CUTOVER_SUCCESS previous=" + previous + " now=" + candidate);
  console.log("ROLLBACK_HINT re-run with CANDIDATE_WORKER=" + previous);
} catch (err) {
  if (changed) {
    console.error("CUTOVER_FAILED_ROLLING_BACK_TO:" + previous);
    await setApex(previous);
    await probe("https://" + zoneName, "ROLLBACK", 2).catch((e) =>
      console.error("ROLLBACK_PROBE_WARNING:" + e.message),
    );
    console.error("ROLLBACK_DONE apex=" + previous);
  }
  throw err;
}
