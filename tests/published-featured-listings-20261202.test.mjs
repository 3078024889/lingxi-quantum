import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import vm from 'node:vm';
const exports={};
vm.runInNewContext(ts.transpileModule(readFileSync('lib/sasi-marketplace/featured-listings.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports});
test('featured shelf follows reviewed published listings and preserves input order',()=>{
 const row=(id,status='published',scan_status='clean')=>({id,status,scan_status,created_at:`2026-12-0${id}T00:00:00Z`});
 const input=[row(1),row(5,'draft'),row(2),row(6,'published','infected'),row(3)];
 assert.deepEqual(Array.from(exports.selectFeaturedListings(input),x=>x.id),[3,2]);
 assert.deepEqual(input.map(x=>x.id),[1,5,2,6,3]);
 assert.equal(exports.selectFeaturedListings([row(4,'archived')]).length,0);
});
test('featured shelf links reviewed marketplace listings to details without duplicating the retired official offer',()=>{
 const ui=readFileSync('components/SasiOpenMarketplace.tsx','utf8');
 assert.ok(ui.includes('selectFeaturedListings(listings)'));
 assert.ok(ui.includes('href={"/sasi/marketplace/"+item.id}'));
 assert.doesNotMatch(ui,/firstParty|id="copernicus"/);
 assert.ok(!ui.includes('SHA256'));
 const page=readFileSync('app/sasi/page.tsx','utf8');
 assert.ok(page.includes('publicMarketplaceListings()'));
 assert.ok(page.includes('initialListings={listings}'));
 const listings=readFileSync('lib/sasi-marketplace/public-pages.ts','utf8');
 assert.ok(listings.includes('.eq("status","published").eq("scan_status","clean")'));
 const payment=readFileSync('app/api/pay/create/route.ts','utf8');
 assert.ok(payment.includes('softwareCheckoutReady(product.id)'));
});
