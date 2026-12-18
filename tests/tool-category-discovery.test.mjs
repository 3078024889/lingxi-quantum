import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {searchToolItems} from '../lib/tools/search-intents-v44r2.mjs';
const exports={};
new Function('exports',ts.transpileModule(readFileSync(new URL('../lib/tools/display-taxonomy.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports);
const {toolDisplayCategories}=exports;
const items=[
 {slug:'video-translate',href:'/tools/video-translate',titleZh:'视频翻译',titleEn:'Video Translation'},
 {slug:'video-dubbing',href:'/tools/video-dubbing',titleZh:'视频配音'},
 {slug:'video-transcription',href:'/tools/video-transcription',titleZh:'视频转文字'},
 {slug:'audio-transcription',href:'/tools/audio-transcription',titleZh:'音频转文字'},
 {slug:'subtitle-tools',href:'/tools/subtitle-tools',titleZh:'字幕工具'},
 {slug:'compress-image',href:'/tools/compress-image',titleZh:'图片压缩'},
];
test('video tasks appear in both video/audio and subtitle/language, without duplicate results',()=>{
 for(const group of ['media','subtitle']){
  const result=searchToolItems(items,'',group,item=>toolDisplayCategories(item.slug));
  for(const slug of ['video-translate','video-dubbing','video-transcription','audio-transcription'])assert(result.some(item=>item.slug===slug),`${group}: ${slug}`);
  assert.equal(new Set(result.map(item=>item.slug)).size,result.length);
  assert(!result.some(item=>item.slug==='compress-image'));
 }
 assert(!searchToolItems(items,'','media',item=>toolDisplayCategories(item.slug)).some(item=>item.slug==='subtitle-tools'));
});
test('Chinese and English video translation queries remain discoverable inside the video category',()=>{
 for(const query of ['视频翻译','video translation'])assert.equal(searchToolItems(items,query,'media',item=>toolDisplayCategories(item.slug))[0]?.slug,'video-translate');
 assert.equal(searchToolItems(items,'','subtitle',()=> 'subtitle').length,items.length);
});

test('a visitor can find OCR by asking how to extract text from a scan',()=>{
 const ocr={slug:'ocr',href:'/tools/ocr',titleZh:'图片 OCR'};
 assert.equal(searchToolItems([...items,ocr],'扫描件怎么提取文字','all',tool=>toolDisplayCategories(tool.slug))[0]?.slug,'ocr');
});
