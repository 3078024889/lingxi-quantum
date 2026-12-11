import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';

const page = readFileSync(new URL('../app/tools/pay/page.tsx', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const first = page.indexOf('async function pay(provider:Provider)');
const last = page.indexOf('\n useEffect(()=>{if(!paid', first);
assert.ok(first >= 0 && last > first);
const source = ts.transpileModule(page.slice(first, last), {
  compilerOptions: {target: ts.ScriptTarget.ES2022},
}).outputText;

async function probe(href, provider, code, isWechat = true) {
  const requests = [];
  const navigation = [];
  const location = {href, replace: url => navigation.push(url)};
  const pay = runInNewContext(source + '\npay;', {
    URL, window: {location}, batchPaused: false, balanceOnly: false,
    valid: true, q: {currency: 'CNY'}, providers: {wechat: true, alipay: true},
    busy: false, isWechat, code, state: 'state', quoteId: 'quote',
    setBusy() {}, setErr: error => assert.equal(error, ''),
    invoke: () => {},
    fetch: async (url, options) => {
      requests.push([url, options]);
      return {
        ok: true,
        json: async () => url.startsWith('/api/pay/wechat/oauth-url')
          ? {url: 'https://open.weixin.qq.com/authorize'}
          : {jsapi: {}},
      };
    },
  });
  await pay(provider);
  return {requests, navigation, href: location.href};
}

test('WeChat tool quotes move to the China site before creating an OAuth state', async () => {
  const result = await probe('https://lingxifield.com/tools/pay?quoteId=quote&return=%2Ftools&code=old&state=old#fragment', 'wechat', 'old');
  assert.deepEqual(result.navigation, ['https://lingxifield.cn/tools/pay?quoteId=quote&return=%2Ftools']);
  assert.equal(result.requests.length, 0);
});

test('the China site starts authorization and uses the returned code for checkout', async () => {
  const start = await probe('https://lingxifield.cn/tools/pay?quoteId=quote#fragment', 'wechat');
  assert.equal(start.requests[0][0], '/api/pay/wechat/oauth-url?redirectUri=' + encodeURIComponent('https://lingxifield.cn/tools/pay?quoteId=quote'));
  assert.equal(start.requests[0][1].cache, 'no-store');
  assert.equal(start.href, 'https://open.weixin.qq.com/authorize');

  const callback = await probe('https://lingxifield.cn/tools/pay?quoteId=quote&code=valid', 'wechat', 'valid');
  const [endpoint, request] = callback.requests[0];
  assert.equal(endpoint, '/api/tools/pay/create');
  assert.deepEqual(JSON.parse(request.body), {quoteId: 'quote', provider: 'wechat', code: 'valid', state: 'state'});
});

test('Alipay and desktop WeChat still create orders directly', async () => {
  for (const [provider, inWechat] of [['alipay', true], ['wechat', false]]) {
    const result = await probe('https://lingxifield.com/tools/pay?quoteId=quote', provider, undefined, inWechat);
    const [endpoint, request] = result.requests[0];
    assert.equal(endpoint, '/api/tools/pay/create');
    assert.equal(JSON.parse(request.body).provider, provider);
    assert.deepEqual(result.navigation, []);
  }
});
