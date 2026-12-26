import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('homepage FAQ is rendered as full answers in the compact responsive grid', () => {
  const css = read('components/home-v3.css');
  const faq = read('components/HomeSeoAnswers.tsx');
  assert.match(css, /\.home-four\s*\{grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
  assert.match(css, /@media\(max-width:1023px\)\s*\{[\s\S]*?\.home-four\s*\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(faq, /home-grid home-four home-faq/);
  assert.match(faq, /<p>\{item\.a\}<\/p><Link href=\{item\.href\}>/);
});

test('both homepage routes use one version and keep real catalog and ToolPass sources', () => {
  assert.match(read('app/page.tsx'), /<HomeV3Server locale="zh"\/>/);
  assert.match(read('app/[locale]/page.tsx'), /<HomeV3Server locale=\{params\.locale as SeoLocale\}\/>/);
  assert.match(read('components/HomeV3Server.tsx'), /publicMarketplaceListings\(\)/);
  const home = read('components/HomeV3.tsx');
  assert.match(home, /<HomeTaskLinks[^>]*afterBusiness=\{\s*<aside[^>]*home-quick-pass/);
  assert.match(home, /ALL_TOOLS_PASS_CATALOG\.slice\(0,2\)\.map/);
  assert.match(read('app/tools/pass/page.tsx'), /ALL_TOOLS_PASS_CATALOG\.map/);
});

test('SIAI and Tools content rails use the shared 1600px responsive width', () => {
  const growth = read('app/growth-pages.css');
  const siai = growth.slice(growth.lastIndexOf('20261115: align the SIAI directory'));
  assert.match(siai, /width:min\(1600px,calc\(100% - 32px\)\)/);
  assert.match(siai, /max-width:1600px/);
  assert.match(siai, /padding-left:0!important/);
  const tools = read('app/tools/tools-hub-compact.css');
  assert.match(tools, /max-width:1600px!important/);
});

test('SASI market hero artwork preserves its natural ratio and is never stretched', () => {
  const css = read('components/SasiOpenMarketplace.module.css');
  assert.match(css, /\.main \.hero\{[^}]*aspect-ratio:3\s*\/\s*1/);
  assert.match(css, /\.main \.heroArtwork\{[^}]*object-fit:contain/);
});


test('homepage rightmost action is an account entry, not a duplicate recharge icon', () => {
  const nav = read('components/Nav.tsx');
  const start = nav.indexOf('<div className="lx11-top-actions">');
  const end = nav.indexOf('</div>', start);
  assert.ok(start >= 0 && end > start, 'homepage desktop action group must exist');
  const actions = nav.slice(start, end);
  assert.match(actions, /className="lx11-avatar lx11-account-trigger"/);
  assert.match(actions, /<Link href=\{rechargeHref\}[^>]*className="lx11-primary"/);
  const mobileStart = nav.indexOf('<div className="lx-home-mobile-actions">');
  const mobileEnd = nav.indexOf('</div>', mobileStart);
  assert.ok(mobileStart >= 0 && mobileEnd > mobileStart, 'homepage mobile action group must exist');
  const mobile = nav.slice(mobileStart, mobileEnd);
  assert.match(mobile, /className="lx11-mobile-account"/);
  assert.match(mobile, /LingxiMiniIcon name="account" size="nav"/);
  assert.doesNotMatch(mobile, /avatarUrl/);
});
