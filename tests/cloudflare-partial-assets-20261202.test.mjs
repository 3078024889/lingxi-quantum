import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,rmSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const repo=process.cwd();
test('existing remote models need no fabricated local copies, while local files remain hash checked',()=>{
 const root=mkdtempSync(path.join(tmpdir(),'lingxi-asset-stage-'));
 const write=(name,bytes)=>{const target=path.join(root,name);mkdirSync(path.dirname(target),{recursive:true});writeFileSync(target,Buffer.alloc(bytes));return target};
 const run=(script,args=[])=>spawnSync(process.execPath,[path.join(repo,script),...args],{cwd:root,encoding:'utf8',timeout:30000});
 try{
  const source=write('public/media/ffmpeg-0.12.10/ffmpeg-core.wasm',32232419);
  const compiled=write('.open-next/assets/media/ffmpeg-0.12.10/ffmpeg-core.wasm',32232419);
  write('.open-next/assets/_next/static/media/ort-wasm-simd-threaded.asyncify.12345678.wasm',26861777);
  copyFileSync(path.join(repo,'wrangler.jsonc'),path.join(root,'wrangler.jsonc'));
  const stage=run('scripts/cloudflare/stage-large-public-assets.mjs');assert.equal(stage.status,0,stage.stderr);
  const manifest=JSON.parse(readFileSync(path.join(root,'cloudflare-offload-report.json'),'utf8'));
  assert.equal(manifest.assets.length,2);assert.equal(manifest.existingRemoteAssets.length,6);
  assert.equal(existsSync(source),true);assert.equal(existsSync(compiled),false);
  const audit=run('scripts/cloudflare/stage-r2-public-assets.mjs',['--audit']);assert.equal(audit.status,0,audit.stderr);
  const upload=run('scripts/cloudflare/stage-r2-public-assets.mjs',['--upload-verified']);
  assert.notEqual(upload.status,0);assert.match(upload.stderr,/PARTIAL_LOCAL_MANIFEST_UPLOAD_FORBIDDEN/);
 }finally{
  const safeRoot=path.resolve(root),base=path.resolve(tmpdir())+path.sep;
  assert.ok(safeRoot.startsWith(base)&&path.basename(safeRoot).startsWith('lingxi-asset-stage-'));
  rmSync(safeRoot,{recursive:true,force:true});
 }
});
