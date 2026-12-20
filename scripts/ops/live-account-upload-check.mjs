import assert from 'node:assert/strict';

const origins = ['https://lingxifield.cn', 'https://lingxifield.com'];
if (process.env.LINGXIFIELD_PROBE_INTERNATIONAL_BACKUP === 'true') {
  origins.push('https://lingxifield-international.vercel.app');
}
const path = '/api/tools/access?toolSlug=e-sign-pdf';
const email = process.env.LINGXIFIELD_PROBE_EMAIL;
const password = process.env.LINGXIFIELD_PROBE_PASSWORD;
assert.equal(Boolean(email), Boolean(password), 'Configure both probe credentials or neither');

async function request(origin, route, options = {}) {
  const response = await fetch(new URL(route, origin), {
    ...options,
    redirect: 'manual',
    signal: AbortSignal.timeout(15_000),
  });
  return response;
}

async function assertResponse(response, status, code) {
  assert.equal(response.status, status, `${new URL(response.url).pathname} HTTP status`);
  if (code) assert.equal((await response.json()).error, code);
}

function cookiePairs(response, matcher) {
  return response.headers.getSetCookie().map(line => line.split(';', 1)[0]).filter(pair => matcher.test(pair));
}

async function check(origin) {
  for (const page of ['/account', '/tools/e-sign-pdf']) {
    await assertResponse(await request(origin, page), 200);
  }
  const login = '/account/auth';
  const loginHeaders = { Origin: origin, Referer: `${origin}/account`, 'Sec-Fetch-Site': 'same-origin' };
  const form = { mode: 'signin', next: '/account' };
  const invalid = await request(origin, login, {
    method: 'POST', headers: loginHeaders, body: new URLSearchParams(form),
  });
  await assertResponse(invalid, 303);
  assert.equal(new URL(invalid.headers.get('location'), origin).searchParams.get('auth_error'), 'email');
  await assertResponse(await request(origin, path), 401, 'LOGIN_REQUIRED');
  await assertResponse(await request(origin, '/api/tools/access', {
    method: 'POST', headers: { ...loginHeaders, 'Content-Type': 'application/json' }, body: '{}',
  }), 401, 'LOGIN_REQUIRED');
  if (!email) return 'public account, sign-in route and upload eligibility gate reachable';

  const signedIn = await request(origin, login, {
    method: 'POST', headers: loginHeaders, body: new URLSearchParams({ ...form, email, password }),
  });
  await assertResponse(signedIn, 303);
  assert.equal(new URL(signedIn.headers.get('location'), origin).href, `${origin}/account`, 'Sign-in confirmation');
  const auth = cookiePairs(signedIn, /^sb-[a-z0-9]+-auth-token(?:\.\d+)?=/i);
  assert.ok(auth.length > 0, 'Sign-in did not return an auth cookie');

  const first = await request(origin, path, { headers: { Cookie: auth.join('; ') } });
  await assertResponse(first, 200);
  const device = cookiePairs(first, /^lx-tool-device=/);
  assert.equal(device.length, 1, 'First authenticated request did not set the tool device cookie');
  const second = await request(origin, path, { headers: { Cookie: [...auth, ...device].join('; ') } });
  await assertResponse(second, 200);
  assert.equal(cookiePairs(second, /^lx-tool-device=/).length, 0, 'Proxy dropped the device cookie on the return request');
  return 'real probe sign-in and device cookie round trip passed, with no tool quota consumed';
}

await Promise.all(origins.map(async origin => {
  try {
    console.log(`${origin} ${await check(origin)}`);
  } catch (error) {
    console.error(`${origin} ${error.message}`);
    process.exitCode = 1;
  }
}));
