import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("four priced offers with one buyer entry per card",()=>{
 const page=read("app/tools/pass/page.tsx");
 const catalog=read("lib/tools/commerce/all-tools-pass.ts");
 assert.match(page,/ALL_TOOLS_PASS_CATALOG\.map\(\(offer,i\)/);
 assert.match(page,/onClick=\{\(\)=>openOffer\(offer\)\}/);
 assert.doesNotMatch(page,/微信／支付宝直接购买|PayPal 直接购买/);
 assert.match(page,/畅享 100\+ 实用工具，划算又高效/);
 for(const [days,price] of [[7,29],[30,99],[90,269],[365,899]]){
  assert.match(catalog,new RegExp("days:"+days+",price:"+price));
 }
 const jsx=page.split("type Currency=")[1];
 assert.doesNotMatch(jsx,/每个账户、每个 IP|IP 双重计次|处于上线验收/);
});

test("plan choice always leads to an explicit payment choice and preserved consent",()=>{
 const page=read("app/tools/pass/page.tsx");
 const api=read("app/api/tools/pass/route.ts");
 const provider=read("app/api/pay/providers/route.ts");
 assert.match(page,/method===\"wechat\"\|\|method===\"alipay\"/);
 assert.match(page,/method===\"paypal\"/);
 assert.match(page,/id:"wallet" as const/);
 assert.match(page,/selectedChoice\?\.ready/);
 assert.match(page,/role="dialog" aria-modal="true"/);
 assert.match(page,/credentials:"same-origin"/);
 assert.match(page,/productId:selected\.sku/);
 assert.match(page,/requestId:id/);
 assert.match(api,/if\(!toolPassCommerceReady\(\)\)/);
 assert.match(read("lib/tools/commerce/tool-server-receipt.ts"),/TOOL_PASS_COMMERCE_READY/);
 assert.match(api,/isSameOriginMutation/);
 assert.match(provider,/wechat,alipay,paypal/);
 const checkout=read("app/checkout/page.tsx");
 assert.match(checkout,/params\.get\("method"\)===\"alipay\"/);
});

test("free-use guard is in API/DB and upgrade prompt, not pricing cards",()=>{
 const api=read("app/api/tools/access/route.ts");
 const sql=read("supabase/migrations/20261127130858_admin_daily_ten_tool_uses.sql");
 const messages=read("lib/tools/commerce/tool-start-client.ts");
 assert.match(api,/enforceAbuseGuard\(req/);
 assert.match(read("lib/security/abuse-guard.ts"),/trustedClientIp\(request\)/);
 assert.match(api,/lingxi_claim_tool_use_device/);
 assert.match(sql,/device_hash=p_device_hash/);
 assert.match(sql,/if v_used\+p_units>v_limit/);
 assert.match(sql,/Asia\/Shanghai/);
 assert.match(messages,/今天这项工具的免费体验已用完/);
 assert.match(read("components/tools/FileDropzone.tsx"),/passRequired&&<Link href="\/tools\/pass"/);
});

test("historical upgrade stays in announcement feed without interrupting tools with a popup",()=>{
 const ticker=read("components/PublicAnnouncementTicker.tsx");
 const page=read("components/PublicAnnouncementsPage.tsx");
 const api=read("app/api/site-announcements/route.ts");
 const layout=read("app/layout.tsx");
 assert.match(ticker,/fetch\("\/api\/site-announcements"/);
 assert.match(page,/fetch\("\/api\/site-announcements"/);
 assert.match(api,/\.eq\("is_active",true\)/);
 assert.doesNotMatch(layout,/PublicUpgradeAnnouncementModal/);
});

test("all direct tool-pass gateways obey the explicit commerce gate",()=>{
 const page=read("app/tools/pass/page.tsx");
 const server=read("lib/tools/commerce/tool-server-receipt.ts");
 const paths=[
  "app/api/pay/create/route.ts",
  "app/api/pay/wechat/create/route.ts",
  "app/api/pay/alipay/create/route.ts"
 ];
 assert.match(page,/const paymentReady=available&&verifiedCurrency===currency/);
 assert.match(page,/ready:paymentReady&&providers\.wechat/);
 assert.match(page,/ready:paymentReady&&providers\.alipay/);
 assert.match(page,/ready:paymentReady&&providers\.paypal/);
 assert.match(server,/toolPassCommerceReady\(\)/);
 assert.match(server,/TOOL_PASS_COMMERCE_READY/);
 for(const path of paths){
  const source=read(path);
  assert.match(source,/import \{toolPassCommerceReady\}/);
  assert.match(source,/!toolPassCommerceReady\(\)/);
  assert.doesNotMatch(source,/!toolPassBackendReady\(\)/);
 }
});
