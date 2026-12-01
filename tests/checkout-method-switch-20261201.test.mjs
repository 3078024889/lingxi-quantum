import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../app/checkout/page.tsx',import.meta.url),'utf8');
const handler=source.slice(source.indexOf('  function selectPaymentMethod('),source.indexOf('\n  // v262'))
  .replace('next:PaymentMethod','next');
function setup(status='waiting'){
 const state={paymentMethod:'wechat',status,qr:'old-wechat-qr',error:'old-error',checkingNow:false,
  pollRef:{current:123},orderIdRef:{current:'original-order'},codeUrlRef:{current:'original-prepay'},cleared:[]};
 const context={...state,clearInterval:id=>state.cleared.push(id),
  setPaymentMethod:x=>state.paymentMethod=x,setQrDataUrl:x=>state.qr=x,
  setError:x=>state.error=x,setStatus:x=>state.status=x};
 vm.createContext(context);vm.runInContext(handler,context);
 return {state,select:context.selectPaymentMethod};
}
test('switching from a waiting WeChat QR exposes the Alipay submit step without losing WeChat prepay',()=>{
 const {state,select}=setup();select('alipay');
 assert.equal(state.paymentMethod,'alipay');assert.equal(state.status,'review');
 assert.equal(state.qr,'');assert.equal(state.error,'');assert.deepEqual(state.cleared,[123]);
 assert.equal(state.pollRef.current,null);
 assert.equal(state.orderIdRef.current,'original-order');assert.equal(state.codeUrlRef.current,'original-prepay');
});
test('a payment method cannot be changed while a request is in flight or after success',()=>{
 for(const status of ['loading','success']){
  const {state,select}=setup(status);select('alipay');
  assert.equal(state.paymentMethod,'wechat');assert.equal(state.status,status);assert.equal(state.qr,'old-wechat-qr');
 }
});
