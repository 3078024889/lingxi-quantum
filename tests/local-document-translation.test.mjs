import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';

function load(file,globals={}){
 const exports={};
 const code=ts.transpileModule(readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 runInNewContext(code,{exports,AbortController,Blob,Float32Array,DataView,ArrayBuffer,Error,Map,RegExp,setTimeout,clearTimeout,...globals,
  require:name=>{throw Error('Unexpected dependency: '+name)},fetch:()=>{throw Error('Document data must never be uploaded')}});
 return exports;
}
test('local translation preserves every Unicode character when splitting long inputs',()=>{
 const {splitTranslationText}=load('lib/tools/autonomous/translation-local.ts');
 const input='第一段。\n第二段🙂'.repeat(90),chunks=splitTranslationText(input);
 assert.equal(chunks.join(''),input);
 assert(chunks.every(chunk=>Array.from(chunk).length<=180));
 assert.throws(()=>splitTranslationText(input,0),/LIMIT_INVALID/);
});

test('long Latin sentences prefer a word boundary and preserve all source text',()=>{
 const {splitTranslationText}=load('lib/tools/autonomous/translation-local.ts');
 const text='Paragraph translation needs complete words and consistent terminology.';
 const parts=splitTranslationText(text,24);
 assert.equal(parts.join(''),text);
 assert(parts.slice(0,-1).every(part=>/\s$/u.test(part)));
});

test('document context keeps related sentences and punctuation in one model call',async()=>{
 const calls=[];
 const {translateTextLocal,paragraphTranslationChunks}=load('lib/tools/autonomous/translation-local.ts',{
  Translator:{availability:async()=> 'available',create:async()=>({translate:async text=>{calls.push(text);return '译文'}})},
 });
 const paragraph='She saw the crane. It took flight.';
 assert.equal(await translateTextLocal(paragraph,'en','zh',{preserveParagraphContext:true}),'译文');
 assert.deepEqual(calls,[paragraph]);
 const multiline='She saw the crane. It took flight.\n\nSecond paragraph.';
 const chunks=paragraphTranslationChunks(multiline);
 assert.equal(chunks.join(''),multiline);
 assert.equal(chunks.length,2);
});

test('a blank paragraph translation retries shorter complete phrases without dropping either sentence',async()=>{
 const calls=[];
 const {translateTextLocal}=load('lib/tools/autonomous/translation-local.ts',{
  Translator:{availability:async()=> 'available',create:async()=>({translate:async text=>{
   calls.push(text);
   if(text.includes('First')&&text.includes('Second'))return '';
   return text.includes('First')?'第一句。':'第二句。';
  }})},
 });
 assert.equal(await translateTextLocal('First sentence. Second sentence.','en','zh',{preserveParagraphContext:true}),'第一句。第二句。');
 assert.equal(calls.length,3);
});

test('a short sentence with unreadable output retries its clauses and retains the remaining paragraph',async()=>{
 const calls=[];
 const {translateTextLocal}=load('lib/tools/autonomous/translation-local.ts',{
  Translator:{availability:async()=> 'available',create:async()=>({translate:async text=>{
   calls.push(text);
   if(text.includes('light')&&text.includes('water'))return '重复重复重复';
   if(text.includes('light'))return '光线变化，';
   if(text.includes('water'))return '水面随之流动。';
   return '下面还有一段。';
  }})},
 });
 const text='The light changes, and the water moves. A later paragraph.';
 assert.equal(await translateTextLocal(text,'en','zh',{preserveParagraphContext:true}),'光线变化，水面随之流动。下面还有一段。');
 assert(calls.some(part=>part.trim()==='The light changes,'));
 assert(calls.some(part=>part.trim()==='and the water moves.'));
});

test('a PDF review export retains each untranslatable source section and continues the document',async()=>{
 const {translateDocumentSegmentsLocal}=load('lib/tools/autonomous/translation-local.ts');
 const segments=['First paragraph','Unclear heading','Unclear heading','Last paragraph'].map((text,id)=>({id:String(id),text}));
 const seen=[];
 const engine={translate:async text=>{
  seen.push(text);
  if(text==='Unclear heading')throw Error('LOCAL_TRANSLATION_INCOMPLETE');
  return text==='First paragraph'?'开头':'末尾';
 }};
 const options={signal:new AbortController().signal,retainForReview:source=>'[原文待核对]\n'+source};
 const translated=await translateDocumentSegmentsLocal(engine,segments,[],options);
 assert.deepEqual(Array.from(translated.values()),['开头','[原文待核对]\nUnclear heading','[原文待核对]\nUnclear heading','末尾']);
 assert.deepEqual(seen,['First paragraph','Unclear heading','Last paragraph']);
 await assert.rejects(translateDocumentSegmentsLocal(engine,segments.slice(1,3),[],options),/LOCAL_TRANSLATION_INCOMPLETE:1/);
});

test('PDF list symbols and short glossary identifiers survive local translation',async()=>{
 const calls=[];
 const {translateTextLocal}=load('lib/tools/autonomous/translation-local.ts',{
  Translator:{availability:async()=> 'available',create:async()=>({translate:async text=>{calls.push(text);return '场域'}})},
 });
 assert.equal(await translateTextLocal('● Field (F)','en','zh',{preserveParagraphContext:true}),'● 场域 (F)');
 assert.deepEqual(calls,['Field']);
});

test('a repeating model paragraph is retried before generating translated document output',async()=>{
 const {translateTextLocal}=load('lib/tools/autonomous/translation-local.ts',{
  Translator:{availability:async()=> 'available',create:async()=>({translate:async text=>{
   if(text.includes('First')&&text.includes('Last'))return '主权、'.repeat(20);
   return text.includes('First')?'第一句。':'末句。';
  }})},
 });
 assert.equal(await translateTextLocal('First sentence. Last sentence.','en','zh',{preserveParagraphContext:true}),'第一句。末句。');
});

test('a document requesting a different language rejects a same-language copy',async()=>{
 const {createLocalTranslator}=load('lib/tools/autonomous/translation-local.ts');
 await assert.rejects(createLocalTranslator('en','en','Example',{requireDifferentLanguage:true}),/TRANSLATION_SAME_LANGUAGE/);
});

test('cancellation releases a stalled download without waiting for the browser promise',async()=>{
 const controller=new AbortController();let nativeSignal;
 const {createLocalTranslator}=load('lib/tools/autonomous/translation-local.ts',{
  Translator:{availability:async()=> 'downloadable',create:async options=>{nativeSignal=options.signal;return new Promise(()=>{})}},
 });
 const pending=createLocalTranslator('ja','en','テスト',{signal:controller.signal});
 await new Promise(resolve=>setTimeout(resolve,0));
 controller.abort();
 await assert.rejects(pending,{name:'AbortError'});
 assert.equal(nativeSignal.aborted,true);
});

test('a stalled operation times out and completed native clauses remain separate',async()=>{
 const calls=[];
 const {awaitLocalOperation,translateTextLocal}=load('lib/tools/autonomous/translation-local.ts',{
  Translator:{availability:async()=> 'available',create:async()=>({translate:async text=>{calls.push(text);return '['+text+']'}})},
 });
 await assert.rejects(awaitLocalOperation(new Promise(()=>{}),undefined,5),/LOCAL_TRANSLATION_TIMEOUT/);
 const input='第一句。第二句；第三句。';
 const result=await translateTextLocal(input,'zh','en');
 assert.equal(calls.join(''),input);
 assert.equal(calls.length,3);
 for(const call of calls)assert(result.includes('['+call+']'));
});
test('a language pair without a bundled fallback supports native downloads and cancellation',async()=>{
 let destroyed=false;const requests=[];
 const {createLocalTranslator,translateTextLocal}=load('lib/tools/autonomous/translation-local.ts',{
  Translator:{availability:async()=> 'downloadable',create:async options=>{
   requests.push(options);return{translate:async text=>'訳文：'+text,destroy(){destroyed=true}};
  }},
 });
 assert.equal(await translateTextLocal('Example','en','ja'),'訳文：Example');
 assert.equal(destroyed,true);assert.equal(requests[0].sourceLanguage,'en');
 const controller=new AbortController();controller.abort();
 await assert.rejects(createLocalTranslator('ja','en','テスト',{signal:controller.signal}),{name:'AbortError'});
});
test('automatic script detection does not guess English for ambiguous Latin languages',async()=>{
 const {createLocalTranslator}=load('lib/tools/autonomous/translation-local.ts');
 await assert.rejects(createLocalTranslator('auto','zh','Bonjour tout le monde'),/SOURCE_LANGUAGE_REQUIRED/);
});

test('Chinese auto detection never waits for a downloadable browser language detector',async()=>{
 let detectorCalls=0;
 const {translateTextLocal}=load('lib/tools/autonomous/translation-local.ts',{
  LanguageDetector:{availability:async()=> 'downloadable',create:()=>{detectorCalls++;throw Error('Unexpected detector download')}},
  Translator:{availability:async()=> 'available',create:async()=>({translate:async()=> 'Hello, world.'})},
 });
 assert.equal(await translateTextLocal('你好，世界。','auto','en'),'Hello, world.');
 assert.equal(detectorCalls,0);
});
test('custom terms are literal, longest matches win, and translated text is retained',async()=>{
 const {translateWithGlossary}=load('lib/tools/autonomous/translation-local.ts');
 const result=await translateWithGlossary({translate:async text=>'['+text+']'},'Use C++ and C.',[
  {source:'C',target:'short'},{source:'C++',target:'cplusplus'},
 ]);
 assert(result.includes('cplusplus'));assert(result.includes('short'));assert(result.includes('[Use '));
 assert(!result.includes('C++'));
});

test('contextual glossary preserves matched terms if the model keeps markers and recovers if it drops them',async()=>{
 const {translateWithGlossary}=load('lib/tools/autonomous/translation-local.ts');
 const options={signal:new AbortController().signal,preserveParagraphContext:true};
 const glossary=[{source:'The Field',target:'灵犀场'}];
 const pass=await translateWithGlossary({translate:async text=>'欢迎使用'+text.match(/ZXQTERM\d+QXZ/)?.[0]},'Welcome to The Field',glossary,options);
 assert.equal(pass,'欢迎使用灵犀场');
 const fallback=await translateWithGlossary({translate:async text=>text.includes('ZXQTERM')?'dropped':'欢迎使用'},'Welcome to The Field',glossary,options);
 assert.equal(fallback.trimEnd(),'欢迎使用 灵犀场');
});

test('Latin glossary terms do not corrupt longer words, while adjacent Chinese remains supported',async()=>{
 const {translateWithGlossary}=load('lib/tools/autonomous/translation-local.ts');
 const result=await translateWithGlossary({translate:async text=>text},'RAIL AI AIs 甲AI乙 C++ Current C.',[
  {source:'AI',target:'人工智能'},{source:'C++',target:'cplusplus'},{source:'C',target:'carbon'},
 ]);
 for(const intact of ['RAIL','AIs','Current'])assert(result.includes(intact));
 assert.equal((result.match(/人工智能/g)||[]).length,2);
 assert(result.includes('cplusplus'));assert(result.includes('carbon'));
 assert(!result.includes('carbonurrent'));
});

test('paired identifiers and source page numbers survive document translation',async()=>{
 const calls=[];
 const {translateWithGlossary,translateTextLocal}=load('lib/tools/autonomous/translation-local.ts',{
  Translator:{availability:async()=> 'available',create:async()=>({
   translate:async text=>{calls.push(text);return '轴线';},
  })},
 });
 const result=await translateWithGlossary({translate:async text=>{calls.push(text);return '轴线';}},'Axis of FSF–SFS',[]);
 assert.equal(result.trim(),'轴线 FSF–SFS');
 assert.deepEqual(calls,['Axis of ']);
 assert.equal(await translateTextLocal('Page 5 Page 5','en','zh',{preserveParagraphContext:true}),'第5页');
 assert.equal(await translateTextLocal('Page 4 of 8','en','zh',{preserveParagraphContext:true}),'第4页，共8页');
 assert.deepEqual(calls,['Axis of ']);
});

test('explicit currencies and amounts never enter a model that may substitute dollars',async()=>{
 const {translateWithGlossary}=load('lib/tools/autonomous/translation-local.ts');
 const inputs=[];
 const result=await translateWithGlossary({translate:async text=>{inputs.push(text);return text}},'金额10元，费用1,234.50美元，另付20欧元。',[]);
 assert(result.includes('10 CNY'));
 assert(result.includes('1,234.50 USD'));
 assert(result.includes('20 EUR'));
 assert(!inputs.some(text=>/10元|1,234.50美元|20欧元/.test(text)));
});

test('repeated document paragraphs reuse local results while preserving every position and progress',async()=>{
 const {translateDocumentSegmentsLocal}=load('lib/tools/autonomous/translation-local.ts');
 const calls=[],progress=[];
 const result=await translateDocumentSegmentsLocal({translate:async text=>{calls.push(text);return 'English '+text}},[
  {id:'a',text:'天心'},{id:'b',text:'自然曰道'},{id:'c',text:'天心'},
 ],[],{signal:new AbortController().signal,onProgress:(done,total)=>progress.push([done,total])});
 assert.deepEqual(calls,['天心','自然曰道']);
 assert.deepEqual([...result.keys()],['a','b','c']);
 assert.equal(result.get('a'),result.get('c'));
 assert.deepEqual(progress,[[1,3],[2,3],[3,3]]);
 const changed=await translateDocumentSegmentsLocal({translate:async text=>text},[{id:'a',text:'天心'}],[{source:'天心',target:'Heavenly Heart'}],{signal:new AbortController().signal});
 assert.equal(changed.get('a').trim(),'Heavenly Heart');
});

test('cached paragraphs still honor cancellation and incomplete output never completes a document',async()=>{
 const {translateDocumentSegmentsLocal}=load('lib/tools/autonomous/translation-local.ts');
 const controller=new AbortController();let calls=0;
 await assert.rejects(translateDocumentSegmentsLocal({translate:async()=>{calls++;return 'Done'}},[{id:'a',text:'重复'},{id:'b',text:'重复'}],[],{signal:controller.signal,onProgress:()=>controller.abort()}),{name:'AbortError'});
 assert.equal(calls,1);
 for(const bad of ['', '\uFFFD'])await assert.rejects(translateDocumentSegmentsLocal({translate:async()=>bad},[{id:'a',text:'测试'}],[],{signal:new AbortController().signal}),/LOCAL_TRANSLATION_INCOMPLETE/);
});
