/** Device-only translation. Model downloads contain no document text. */
export type LocalTranslationOptions={signal?:AbortSignal;onProgress?:(message:string)=>void;requireDifferentLanguage?:boolean;preserveParagraphContext?:boolean};
type Engine={translate(text:string):Promise<string>;destroy?():void};
const hasLanguageContent=(text:string)=>/\p{L}/u.test(text);
/** Reuse identical paragraphs within one document only; never persist document text. */
export async function translateDocumentSegmentsLocal(engine:Engine,segments:ReadonlyArray<{id:string;text:string}>,glossary:{source:string;target:string}[],options:{signal:AbortSignal;onProgress?:(completed:number,total:number)=>void;preserveParagraphContext?:boolean;retainForReview?:(source:string)=>string}){
 const translated=new Map<string,string>(),repeated=new Map<string,string>(),unreadable=new Set<string>();
 let firstIncomplete=0;
 for(const segment of segments){
  options.signal.throwIfAborted();
  let text=repeated.get(segment.text);
  if(text===undefined&&!unreadable.has(segment.text)){
   try{text=await translateWithGlossary(engine,segment.text,glossary,options);}
   catch(error){
    options.signal.throwIfAborted();
    if(!(error instanceof Error)||error.message!=='LOCAL_TRANSLATION_INCOMPLETE')throw error;
   }
   options.signal.throwIfAborted();
   if(text?.trim()&&!text.includes('\uFFFD'))repeated.set(segment.text,text);
   else {unreadable.add(segment.text);text=undefined;}
  }
  if(text===undefined){
   firstIncomplete||=translated.size+1;
   if(!options.retainForReview)throw Error(`LOCAL_TRANSLATION_INCOMPLETE:${firstIncomplete}`);
   text=options.retainForReview(segment.text);
  }
  translated.set(segment.id,text);
  options.onProgress?.(translated.size,segments.length);
 }
 if(firstIncomplete&&repeated.size===0)throw Error(`LOCAL_TRANSLATION_INCOMPLETE:${firstIncomplete}`);
 return translated;
}
/** Release the UI even when a browser/model promise ignores cancellation. */
export function awaitLocalOperation<T>(operation:Promise<T>,signal?:AbortSignal,timeoutMs=120_000):Promise<T>{
 signal?.throwIfAborted();
 return new Promise((resolve,reject)=>{
  const done=()=>{clearTimeout(timer);signal?.removeEventListener('abort',abort)};
  const abort=()=>{done();reject(signal?.reason||new Error('LOCAL_TRANSLATION_CANCELLED'))};
  const timer=setTimeout(()=>{done();reject(new Error('LOCAL_TRANSLATION_TIMEOUT'))},timeoutMs);
  signal?.addEventListener('abort',abort,{once:true});
  operation.then(value=>{done();resolve(value)},error=>{done();reject(error)});
 });
}

function guardedEngine(engine:Engine,target:string,options:LocalTranslationOptions):Engine{
 return {
  translate:text=>translateWithContext(text,target,options,part=>awaitLocalOperation(engine.translate(part),options.signal)),
  destroy:()=>engine.destroy?.(),
 };
}
const currencyCodes:Record<string,string>={美元:'USD',人民币:'CNY',元:'CNY',欧元:'EUR',英镑:'GBP',日元:'JPY'};
export async function translateWithGlossary(engine:Engine,text:string,glossary:{source:string;target:string}[],options?:{signal:AbortSignal;preserveParagraphContext?:boolean}){
 // Keep explicit monetary units literal: small local models can turn 元 into $.
 // ISO codes are unambiguous and do not imply currency conversion.
 const money=Array.from(text.matchAll(/(?:人民币\s*)?([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)\s*(美元|人民币|元|欧元|英镑|日元)/gu),match=>({
  source:match[0],target:`${match[1]} ${currencyCodes[match[2]]}`,
 }));
 const explicit=glossary.filter(term=>!money.some(amount=>term.source.includes(amount.source)));
 const pairedAcronyms=Array.from(text.matchAll(/\b[A-Z]{2,8}(?:[-–/][A-Z]{2,8})+\b/g),([term])=>({source:term,target:term}))
  .filter(term=>!explicit.some(entry=>entry.source&&term.source.includes(entry.source)));
 const terms=[...money,...explicit,...pairedAcronyms].filter(term=>term.source&&text.includes(term.source)).sort((a,b)=>b.source.length-a.source.length);
 if(!terms.length)return engine.translate(text);
 const escape=(value:string)=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const wordEdge='[\\p{Script=Latin}\\p{N}\\p{M}]';
 const hasWordEdge=(character:string)=>/[\p{Script=Latin}\p{N}\p{M}]/u.test(character);
 // Apply boundaries inside each alternative so a rejected longer term does not hide a shorter match.
 const pattern=new RegExp(terms.map(({source})=>{
  const points=Array.from(source);
  const first=hasWordEdge(points[0])?`(?<!${wordEdge})`:'';
  const last=hasWordEdge(points.at(-1)!)?`(?!${wordEdge})`:'';
  return first+escape(source)+last;
 }).join('|'),'gu');
 const spans:{index:number;length:number;replacement:string}[]=[];
 for(const match of text.matchAll(pattern)){
  const term=match[0];
  spans.push({index:match.index!,length:term.length,replacement:terms.find(entry=>entry.source===term)!.target});
 }
 if(!spans.length)return engine.translate(text);
 // Preserve the whole context when the model returns every marker exactly once.
 if(options?.preserveParagraphContext&&!text.includes('ZXQTERM')){
  const markers=spans.map((_,i)=>`ZXQTERM${i}QXZ`);
  let masked='',prose='',start=0;
  for(const [i,span] of spans.entries()){
   const prefix=text.slice(start,span.index);prose+=prefix;
   masked+=prefix+markers[i];start=span.index+span.length;
  }
  const tail=text.slice(start);
  if(hasLanguageContent(prose+tail)){
   try{
    const candidate=await engine.translate(masked+tail);
    options.signal.throwIfAborted();
    const returned:string[]=candidate.match(/ZXQTERM\d+QXZ/g)||[];
    if(returned.length===markers.length&&markers.every(marker=>returned.includes(marker))){
     return candidate.replace(/ZXQTERM(\d+)QXZ/g,(_,i)=>spans[Number(i)].replacement);
    }
   }catch(error){options.signal.throwIfAborted();if(!(error instanceof Error)||error.message!=='LOCAL_TRANSLATION_INCOMPLETE')throw error;}
  }
 }
 const parts:string[]=[];let start=0;
 for(const span of spans){
  options?.signal.throwIfAborted();
  const before=text.slice(start,span.index);
  if(before.trim())parts.push(await engine.translate(before));else parts.push(before);
  parts.push(span.replacement);
  start=span.index+span.length;
 }
 const last=text.slice(start);parts.push(last.trim()?await engine.translate(last):last);
 return parts.join(' ');
}
type NativeFactory={availability?:(options:unknown)=>Promise<string>;create(options:unknown):Promise<Engine>};
const models:Record<string,string>={
 'zh:en':'onnx-community/opus-mt-zh-en',
 'en:zh':'Xenova/opus-mt-en-zh',
};
const revisions:Record<string,string>={
 'onnx-community/opus-mt-zh-en':'8e3032ebeebbacda779fe95efa64c03b962f83f3',
 'Xenova/opus-mt-en-zh':'046f55aec303cdee3e0318604406d4df20f1e8ea',
};
let cachedModel:{id:string;pipe:any}|undefined;
let modelQueue:Promise<unknown>=Promise.resolve();

export function splitTranslationText(text:string,limit=180):string[]{
 if(!Number.isInteger(limit)||limit<1)throw Error('LOCAL_TRANSLATION_LIMIT_INVALID');
 const chunks:string[]=[];let current='';
 for(const part of text.split(/(?<=[。！？.!?;；\n])/u)){
  current+=part;
  let points=Array.from(current);
  while(points.length>limit){
   const boundary=points.slice(0,limit).findLastIndex(character=>/\s/u.test(character))+1;
   const end=boundary>=Math.ceil(limit*.5)?boundary:limit;
   chunks.push(points.slice(0,end).join(''));
   points=points.slice(end);
  }
  current=points.join('');
  if(current&&/[。！？.!?;；\n]$/u.test(current)){chunks.push(current);current=''}
 }
 if(current)chunks.push(current);
 return chunks;
}

/** Keep adjacent sentences together without changing extracted source text. */
export function paragraphTranslationChunks(text:string,limit=320):string[]{
 const chunks:string[]=[];
 let paragraph='';
 for(const part of splitTranslationText(text,limit)){
  if(Array.from(paragraph+part).length>limit){chunks.push(paragraph);paragraph='';}
  paragraph+=part;
  if(/\n\s*\n$/u.test(paragraph)){chunks.push(paragraph);paragraph='';}
 }
 if(paragraph)chunks.push(paragraph);
 return chunks;
}

function hasRepeatedPhrase(text:string){
 // Quantized translation can emit spaced copies such as “A A A” in a fragment.
 if(/(?:^|[^\p{L}])([A-Za-z]{1,2})(?:[ \t]+\1){2,}(?![\p{L}])/iu.test(text))return true;
 // Some loops repeat short Chinese terms without spaces.
 if(/(\p{Script=Han})(?:[ \t]*\1){2,}/u.test(text))return true;
 if(/([\p{Script=Han}]{2,6})(?:[ \t]*\1){2,}/u.test(text))return true;
 if(/^\s*([\p{Script=Han}]{2,8})[ \t]*\1[.!?。！？]?\s*$/u.test(text))return true;
 return Array.from(text.matchAll(/(.{1,16}?)\1{5,}/gu)).some(match=>hasLanguageContent(match[1]));
}

function splitForTranslationRecovery(text:string){
 const sentences=splitTranslationText(text,120);
 if(sentences.length>1&&sentences.filter(hasLanguageContent).length>1)return sentences;
 const clauses=text.split(/(?<=[,，;；:：—–])(?=\s*\p{L})/u);
 if(clauses.filter(hasLanguageContent).length>1)return clauses;
 const words=Array.from(text.matchAll(/\S+/gu));
 if(words.length<4)return [text];
 const midpoint=words[Math.floor(words.length/2)].index!;
 return [text.slice(0,midpoint),text.slice(midpoint)];
}

async function translateWithContext(text:string,target:string,options:LocalTranslationOptions,infer:(part:string)=>Promise<string>){
 const chunks=options.preserveParagraphContext?paragraphTranslationChunks(text):splitTranslationText(text);
 const output:string[]=[];
 async function read(part:string){
  options.signal?.throwIfAborted();
  if(!hasLanguageContent(part))return part;
  const prefix=options.preserveParagraphContext?(part.match(/^\s*(?:[●•▪◦]\s*|\d{1,3}[.)]\s+)/u)?.[0]||''):'';
  const suffix=options.preserveParagraphContext?(part.match(/\s*\([A-Z]{1,8}\)\s*$/u)?.[0]||''):'';
  const source=part.slice(prefix.length,suffix? -suffix.length:undefined);
  if(!hasLanguageContent(source))return part;
  if(options.preserveParagraphContext&&target==='zh'){
   const page=source.trim().match(/^Page\s+(\d+)(?:\s+of\s+(\d+))?(?:\s+Page\s+\1(?:\s+of\s+\2)?)?$/iu);
   if(page)return prefix+(page[2]?'第'+page[1]+'页，共'+page[2]+'页':'第'+page[1]+'页')+suffix;
  }
  const result=await infer(source);
  options.signal?.throwIfAborted();
  const readable=typeof result==='string'&&result.trim()&&!result.includes('\uFFFD');
  const repeats=readable&&options.preserveParagraphContext&&hasRepeatedPhrase(result)&&!hasRepeatedPhrase(source);
  return readable&&!repeats?prefix+result+suffix:null;
 }
 async function append(part:string,retries:number){
  const translated=await read(part);
  if(translated!==null){output.push(translated);return;}
  const pieces=retries>0?splitForTranslationRecovery(part):[part];
  if(pieces.length<2)throw Error('LOCAL_TRANSLATION_INCOMPLETE');
  for(const piece of pieces)await append(piece,retries-1);
 }
 for(const chunk of chunks)await append(chunk,options.preserveParagraphContext?3:0);
 return output.join(target==='zh'?'':' ');
}

async function detectSource(text:string,signal?:AbortSignal){
 signal?.throwIfAborted();
 // Recognize unambiguous scripts without waiting for a browser model download.
 if(/[\u3040-\u30ff]/u.test(text))return 'ja';
 if(/[\uac00-\ud7af]/u.test(text))return 'ko';
 if(/[\u4e00-\u9fff]/u.test(text))return 'zh';
 if(/[\u0600-\u06ff]/u.test(text))return 'ar';
 const detector=(globalThis as any).LanguageDetector;
 if(detector?.create&&await detector.availability?.()==='available'){
  const instance=await detector.create({signal});
  try{signal?.throwIfAborted();const result=await instance.detect(text,{signal});signal?.throwIfAborted();if(result?.[0]?.confidence>=.7)return String(result[0].detectedLanguage).split('-')[0]}
  finally{instance.destroy?.()}
 }
 // Script detection is safe for these scripts. Latin languages require an
 // explicit choice rather than silently assuming all Latin text is English.
 throw Error('LOCAL_SOURCE_LANGUAGE_REQUIRED');
}

async function onnxTranslate(text:string,source:string,target:string,options:LocalTranslationOptions){
 const id=models[`${source}:${target}`];
 if(!id)throw Error('LOCAL_LANGUAGE_UNSUPPORTED');
 const run=async()=>{
  options.signal?.throwIfAborted();
  if(cachedModel?.id!==id){
   options.onProgress?.('正在准备本地语言包，首次使用需要下载…');
   const mod:any=await import('@huggingface/transformers');
   mod.env.allowLocalModels=true;mod.env.allowRemoteModels=true;
   mod.env.localModelPath='/models/';mod.env.useBrowserCache=true;
   const wasm=mod.env.backends?.onnx?.wasm;
   if(wasm){
    // Use the pinned runtime already shipped for on-device speech and vision.
    wasm.numThreads=1;
    wasm.wasmPaths={
     mjs:'/runtime/food-onnx/ort-wasm-simd-threaded.asyncify.mjs',
     wasm:'/runtime/food-onnx/ort-wasm-simd-threaded.asyncify.wasm',
    };
   }
   await cachedModel?.pipe.dispose?.();cachedModel=undefined;
   const pipe=await mod.pipeline('translation',id,{device:'wasm',dtype:'q8',revision:revisions[id],progress_callback:(event:any)=>{
    if(options.signal?.aborted)return;
    if(typeof event.progress==='number')options.onProgress?.(event.progress>=100?'这部分语言包已下载，正在准备翻译…':`正在下载语言包 ${Math.round(event.progress)}%`);
   }});
   cachedModel={id,pipe};
   options.onProgress?.('语言包已就绪，正在翻译…');
  }
  return translateWithContext(text,target,options,async piece=>{
   const infer=async (input:string,numBeams:number,avoidRepetition=false)=>{
    const result=await cachedModel!.pipe(input,{max_new_tokens:256,num_beams:numBeams,...(avoidRepetition?{no_repeat_ngram_size:3}:{})});
    options.signal?.throwIfAborted();
    const value=result?.[0]?.translation_text;
    return typeof value==='string'&&value.trim()&&!value.includes('\uFFFD')?value:'';
   };
   const usable=(translation:string)=>translation&&(!options.preserveParagraphContext||!hasRepeatedPhrase(translation)||hasRepeatedPhrase(piece));
   const answer=await infer(piece,4)||await infer(piece,1);
   if(usable(answer))return answer;
   if(options.preserveParagraphContext){
    const restrained=await infer(piece,4,true);
    if(usable(restrained))return restrained;
    const greedy=await infer(piece,1,true);
    if(usable(greedy))return greedy;
    // Standalone headings and clauses may decode more reliably as sentences.
    // Restore the original trailing punctuation when this retry succeeds.
    const tail=piece.trim().match(/[,;:]$/u)?.[0]||'';
    if(source==='en'&&piece.trim().length<=120&&!/[.?!]$/u.test(piece.trim())){
     const sentence=piece.trim().slice(0,tail?-1:undefined)+'.';
     const punctuated=await infer(sentence,4,true);
     if(usable(punctuated)){
      const marks:Record<string,string>={',':'，',';':'；',':':'：'};
      return punctuated.trim().replace(/[.。]$/u,'')+(target==='zh'?(marks[tail]||''):tail);
     }
    }
   }
   const normalized=piece.normalize('NFKC').replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[\u00AD\u200B\uFEFF]/g,'');
   return normalized===piece?'':infer(normalized,4);
  });
 };
 const result=modelQueue.then(run,run);modelQueue=result.catch(()=>{});return result;
}

export async function createLocalTranslator(source:string,target:string,sample:string,options:LocalTranslationOptions={}):Promise<Engine>{
 const from=source==='auto'?await detectSource(sample,options.signal):source;
 options.signal?.throwIfAborted();
 if(from===target){
  if(options.requireDifferentLanguage)throw Error('TRANSLATION_SAME_LANGUAGE');
  return {translate:async text=>text};
 }
 const native=(globalThis as unknown as {Translator?:NativeFactory}).Translator;
 const hasFallback=Boolean(models[`${from}:${target}`]);
 if(native?.create){
  options.onProgress?.('正在检查本机语言包…');
  const controller=new AbortController();
  const abort=()=>controller.abort(options.signal?.reason);
  options.signal?.addEventListener('abort',abort,{once:true});
  const config={sourceLanguage:from,targetLanguage:target,signal:controller.signal,monitor:(monitor:any)=>monitor.addEventListener('downloadprogress',(event:any)=>{
   if(controller.signal.aborted)return;
   const progress=Math.min(100,Math.round((event.loaded||0)*100));
   options.onProgress?.(progress>=100?'语言包已下载，正在准备翻译…':`正在准备本地语言包 ${progress}%`);
  })};
  try{
   const availability=await awaitLocalOperation(Promise.resolve(native.availability?.(config)),options.signal,hasFallback?3_000:15_000);
   // With a known local model, avoid waiting for a second model download in the browser.
   if(availability==="available"||(!hasFallback&&availability!=="unavailable")){
    const pending=native.create(config);
    // Some implementations resolve after abort. Do not retain that instance.
    void pending.then(engine=>{if(controller.signal.aborted)engine.destroy?.()},()=>{});
    const engine=await awaitLocalOperation(pending,options.signal,hasFallback?10_000:180_000);
    options.onProgress?.('语言包已就绪，正在翻译…');
    const guarded=guardedEngine(engine,target,options);
    return {...guarded,destroy:()=>{options.signal?.removeEventListener('abort',abort);controller.abort();engine.destroy?.()}};
   }
  }catch(error){controller.abort();options.signal?.removeEventListener('abort',abort);options.signal?.throwIfAborted();if(!hasFallback)throw error}
  options.signal?.removeEventListener('abort',abort);
  controller.abort();
 }
 const controller=new AbortController();
 const abort=()=>controller.abort(options.signal?.reason);
 options.signal?.addEventListener('abort',abort,{once:true});
 return {
  async translate(text){
   try{return await awaitLocalOperation(onnxTranslate(text,from,target,{...options,signal:controller.signal}),controller.signal,300_000)}
   catch(error){
    if(!(error instanceof Error)||error.message!=='LOCAL_TRANSLATION_INCOMPLETE')controller.abort();
    throw error;
   }
  },
  destroy(){options.signal?.removeEventListener('abort',abort);controller.abort()},
 };
}

export async function translateTextLocal(text:string,source:string,target:string,options:LocalTranslationOptions={}){
 const engine=await createLocalTranslator(source,target,text,options);
 try{options.signal?.throwIfAborted();const result=await engine.translate(text);options.signal?.throwIfAborted();return result}
 finally{engine.destroy?.()}
}
