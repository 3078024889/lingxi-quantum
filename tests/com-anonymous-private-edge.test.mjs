import test from 'node:test';
import assert from 'node:assert/strict';
import {anonymousPrivateResponse} from '../scripts/cloudflare/anonymous-private-response.mjs';
const request = (path, init) => new Request('https://example.com' + path, init);
test('anonymous private reads reject without booting auth or returning account data', async () => {
  for (const [path, error] of Object.entries({
    '/api/money/summary':'UNAUTHORIZED',
    '/api/sasi/marketplace/seller':'LOGIN_REQUIRED',
    '/api/sasi/marketplace/my-orders':'LOGIN_REQUIRED',
    '/api/sasi/account':'AUTH_REQUIRED',
  })) {
    const r = anonymousPrivateResponse(request(path + '?probe=1'));
    assert.equal(r.status,401);
    assert.equal(r.headers.get('cache-control'),'private, no-store');
    assert.deepEqual(await r.json(),{error});
    assert.equal(await anonymousPrivateResponse(request(path,{method:'HEAD'})).text(),'');
  }
});
test('session cookies and authorization are delegated for real server validation', () => {
  for (const headers of [
    {cookie:'sb-project-auth-token=base64-invalid'},
    {cookie:'theme=light; sb-project-auth-token.0=chunk0; sb-project-auth-token.1=chunk1'},
    {authorization:'Bearer invalid'},
  ]) assert.equal(anonymousPrivateResponse(request('/api/sasi/marketplace/seller',{headers})),null);
});
test('unrelated or empty cookies cannot impersonate a session', () => {
  for (const cookie of ['theme=light','sb-project-auth-token=','x=sb-project-auth-token=spoof','sb-project-auth-token-malicious=x'])
    assert.equal(anonymousPrivateResponse(request('/api/sasi/marketplace/seller',{headers:{cookie}})).status,401);
});
test('public paths, mutations and other account paths retain their own handlers', () => {
  for (const path of ['/api/sasi/marketplace/listings','/api/sasi/marketplace/seller/extra','/api/auth/login','/tools'])
    assert.equal(anonymousPrivateResponse(request(path)),null);
  assert.equal(anonymousPrivateResponse(request('/api/sasi/marketplace/seller',{method:'POST'})),null);
});
