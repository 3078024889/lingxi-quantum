import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

// Load the actual TS share helper without a browser or WeChat account.
// No private credentials are passed through the share URL.
function runtimeMiniShare(){
 const text=read('lib/mini/share-client.ts');
 const js=ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const m={exports:{}};
 vm.runInNewContext(js,{
  module:m,exports:m.exports,URL,location:{href:'https://lingxifield.cn/siai'},
  require:()=>({detectMiniPaymentContext:async()=>false,miniPaymentBridge:async()=>null}),
  setTimeout,clearTimeout
 },{timeout:1000});
 return m.exports;
}

test('mini web share preserves public ranking and tools across both official domains',()=>{
 const {publicMiniSharePath}=runtimeMiniShare();
 for(const domain of ['https://lingxifield.com','https://lingxifield.cn']){
  assert.equal(publicMiniSharePath(domain+'/siai?utm_source=wechat'),'/siai');
  assert.equal(publicMiniSharePath(domain+'/tools/pdf-editor?account=private'),'/tools/pdf-editor');
  assert.equal(publicMiniSharePath(domain+'/sasi?mode=drama&task=private'),'/sasi');
  assert.equal(publicMiniSharePath(domain+'/sasi?mode=unknown'),'/sasi');
  assert.equal(publicMiniSharePath(domain+'/sasi/seller?token=private'),'/sasi/seller');
  assert.equal(publicMiniSharePath(domain+'/sasi/delivery?token=private'),'/sasi/delivery');
  assert.equal(publicMiniSharePath(domain+'/discoveries?utm_source=wechat'),'/discoveries');
  assert.equal(publicMiniSharePath(domain+'/partners?token=private'),'/partners');
  assert.equal(publicMiniSharePath(domain+'/sasi/drama?task=private'),'/');
  assert.equal(publicMiniSharePath(domain+'/ai-knowledge'),'/');
 }
});
test('mini share rejects outside hosts, secret/private pages and unsafe input',()=>{
 const {publicMiniSharePath}=runtimeMiniShare();
 for(const path of ['https://attacker.example/siai','//attacker.example/siai','https://lingxifield.com.evil/siai',
  'https://lingxifield.cn/account','https://lingxifield.cn/account/orders','https://lingxifield.com/ai-wallet',
  '/api/wechat/mini/account-link/x','/not-a-public-route'])
  assert.equal(publicMiniSharePath(path),'/');
});
test('mini share page and share menu use the canonical local cover on forwards',()=>{
 const js=read('miniapp/pages/share/index.js'),page=read('miniapp/pages/share/index.wxml');
 const share=read('miniapp/utils/share.js'),web=read('miniapp/pages/web/index.js');
 assert.ok(share.includes('/assets/share-lingxifield-20261115.jpg'));
 assert.match(js,/shareImage:SHARE_IMAGE/);
 assert.match(page,/src="{{shareImage}}"/);
 assert.ok(js.includes('onShareAppMessage()') && js.includes('imageUrl:SHARE_IMAGE'));
 assert.ok(js.includes('onShareTimeline()') && js.includes('imageUrl:SHARE_IMAGE'));
 assert.ok(js.includes('enableShareMenu({includeTimeline:true})'));
 assert.ok(web.includes('enableShareMenu({includeTimeline:true})'));
 assert.ok(web.includes('onShareAppMessage') && web.includes('appMessage'));
 assert.ok(web.includes('onShareTimeline') && web.includes('timeline'));
 for(const retired of ["'/sasi/drama'","'/sasi/connections'","'/ai-knowledge'","'/ai-learning'","'/ai-research'"])assert.ok(!web.includes(retired),`retired miniapp route remains: ${retired}`);
 const client=read('lib/mini/share-client.ts');
 assert(!client.includes('20260928'));
});
test('mini native share URL does not carry account IDs or private invoice query parameters',()=>{
 const {publicMiniSharePath}=runtimeMiniShare();
 const native=require('../miniapp/utils/share.js');
 assert.equal(native.publicWebPath('/siai?user=private&token=secret'),'/siai');
 assert.equal(native.publicWebPath('/tools/pdf-editor?invoice=123'),'/tools/pdf-editor');
 assert.equal(publicMiniSharePath('https://lingxifield.cn/siai?token=secret&session=private'),'/siai');
});

function runtimeMiniWeb(){
 let page;
 const pending=new Map();
 let nextId=0;
 vm.runInNewContext(read('miniapp/pages/web/index.js'),{
  Page(config){page={...config,setData(changes){Object.assign(this.data,changes)}};},
  require:()=>({enableShareMenu(){}}),
  wx:{getStorageSync:()=> 'CNY'},
  setTimeout(callback,delay){pending.set(++nextId,{callback,delay});return nextId;},
  clearTimeout(id){pending.delete(id);},
 },{timeout:1000});
 return {page,pending};
}

test('mini web view provides a native recovery screen after a silent load timeout',()=>{
 const {page,pending}=runtimeMiniWeb();
 page.onLoad({path:encodeURIComponent('/siai')});
 assert.equal(new URL(page.data.src).pathname,'/siai');
 const [{callback,delay}]=pending.values();
 assert.equal(delay,18000);
 callback();
 assert.equal(page.data.src,'');
 assert.equal(page.data.loading,false);
 assert.equal(page.data.failed,true);
 page.handleLoad();
 assert.equal(page.data.failed,true);
 page.retry();
 assert.equal(new URL(page.data.src).pathname,'/siai');
 assert.equal(page.data.loading,true);
 page.handleLoad();
 assert.equal(page.data.loading,false);
 assert.equal(page.data.failed,false);
 assert.equal(pending.size,0);
 const markup=read('miniapp/pages/web/index.wxml');
 assert.match(markup,/bindtap="retry"/);
 assert.match(markup,/bindtap="copyCurrentLink"/);
});

test('mini web view clears deadlines on unload, including the USD wallet',()=>{
 const {page,pending}=runtimeMiniWeb();
 page.onLoad({usdWallet:'1'});
 assert.equal(new URL(page.data.src).searchParams.get('currency'),'USD');
 assert.equal(pending.size,1);
 page.onUnload();
 assert.equal(pending.size,0);
 assert.equal(page.data.usdWallet,true);
});
