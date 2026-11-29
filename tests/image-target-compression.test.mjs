import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import sharp from 'sharp';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import ts from 'typescript';
const require=createRequire(import.meta.url),canvasRequire=createRequire(require.resolve('pdfjs-dist/legacy/build/pdf.mjs'));
const {createCanvas,loadImage}=canvasRequire('@napi-rs/canvas');
function load(file,dependencies={},globals={}){const exports={};new Function('exports','require',...Object.keys(globals),ts.transpileModule(readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>dependencies[name]||require(name),...Object.values(globals));return exports}
const document={createElement:()=>{const canvas=createCanvas(1,1);canvas.toBlob=(done,mime,quality)=>{const encoded=sharp(canvas.toBuffer('image/png'));void(mime==='image/jpeg'?encoded.jpeg({quality:Math.round((quality??.92)*100)}):encoded.png()).toBuffer().then(bytes=>done(new Blob([bytes],{type:mime})));};return canvas}};
const bitmap=async file=>{const image=await loadImage(Buffer.from(await file.arrayBuffer()));image.close=()=>{};return image};
const {compressImageToTarget}=load('lib/tools/shared/image-canvas.ts',{'./download':{replaceExt:(name,extension)=>name.replace(/\.[^.]+$/,'')+'.'+extension},'./batch-image-client':load('lib/tools/shared/batch-image-client.ts')},{document,createImageBitmap:bitmap});
test('20KB image compression reaches its target and the exported QR code still scans',async()=>{
 const expected='https://lingxifield.cn/tools?acceptance=20261128';
 const source=await sharp(await QRCode.toBuffer(expected,{width:1024,margin:2,errorCorrectionLevel:'H'})).ensureAlpha().png({compressionLevel:0}).toBuffer();
 const result=await compressImageToTarget(new File([source],'qrcode.png',{type:'image/png'}),20*1024);
 assert.ok(result.blob.size<=20*1024);assert.ok(result.blob.size<source.length);
 const {data,info}=await sharp(Buffer.from(await result.blob.arrayBuffer())).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 assert.equal(info.width,result.width);assert.equal(info.height,result.height);
 assert.equal(jsQR(new Uint8ClampedArray(data),info.width,info.height)?.data,expected);
});
test('an image already below target is retained without enlarging it; impossible limits fail explicitly',async()=>{
 const bytes=await sharp({create:{width:80,height:40,channels:3,background:'#f00'}}).png().toBuffer();
 const file=new File([bytes],'small.png',{type:'image/png'});
 const result=await compressImageToTarget(file,100*1024);
 assert.equal(result.blob,file);assert.equal(result.name,'small.png');assert.equal(result.rounds,0);assert.equal(result.width,80);assert.equal(result.height,40);
 await assert.rejects(compressImageToTarget(file,1),/IMAGE_TARGET_UNREACHED/);
 await assert.rejects(compressImageToTarget(file,NaN),/IMAGE_TARGET_INVALID/);
});
