import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import sharp from 'sharp';
import ts from 'typescript';
const require=createRequire(import.meta.url),canvasRequire=createRequire(require.resolve('pdfjs-dist/legacy/build/pdf.mjs'));
const {createCanvas,loadImage}=canvasRequire('@napi-rs/canvas');
const document={createElement:()=>{const c=createCanvas(1,1);c.toBlob=done=>done(new Blob([c.toBuffer('image/png')],{type:'image/png'}));return c;}};
const bitmap=async file=>{const image=await loadImage(Buffer.from(await file.arrayBuffer()));image.close=()=>{};return image;};
const exports={};new Function('exports','document','createImageBitmap',ts.transpileModule(readFileSync(new URL('../lib/tools/autonomous/image-local.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,document,bitmap);
test('box repair uses the matching edges and leaves unselected pixels unchanged',async()=>{
 const width=64,height=64,original=Buffer.alloc(width*height*4),marked=Buffer.alloc(original.length);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=(y*width+x)*4;original.set([x*3,y*3,(x+y)*2,255],i);}
 original.copy(marked);for(let y=16;y<=48;y++)for(let x=16;x<=48;x++)marked.set([0,0,0,255],(y*width+x)*4);
 const png=await sharp(marked,{raw:{width,height,channels:4}}).png().toBuffer();
 const out=await exports.localInpaint(new File([png],'own-watermark.png',{type:'image/png'}),{x:.25,y:.25,w:.5,h:.5});
 const data=await sharp(Buffer.from(await out.arrayBuffer())).ensureAlpha().raw().toBuffer();let maxError=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=(y*width+x)*4;if(x>=16&&x<=48&&y>=16&&y<=48){for(let c=0;c<3;c++)maxError=Math.max(maxError,Math.abs(data[i+c]-original[i+c]));}else assert.deepEqual(data.subarray(i,i+4),original.subarray(i,i+4));}
 assert.ok(maxError<=4,`gradient repair error ${maxError}`);
});
