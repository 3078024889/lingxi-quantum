import {subtitleBlocks,rebuildSubtitles,subtitleMarkup} from '../shared/subtitle-document';
import {createLocalTranslator,translateWithGlossary} from './translation-local';
export async function translateSubtitleLocal(text:string,targetLanguage:string,sourceLanguage="auto",signal?:AbortSignal){
 signal?.throwIfAborted();
 const blocks=subtitleBlocks(text);
 const translator=await createLocalTranslator(sourceLanguage,targetLanguage,blocks.map(x=>x.text||'').join(' '),{signal});
 try{
  const out=new Map<number,string>();
  const translated=new Map<string,string>();
  for(const [i,block] of blocks.entries()){
   signal?.throwIfAborted();
   if(block.text===null)continue;
   const parts=block.text.split(subtitleMarkup);
   for(let part=0;part<parts.length;part+=2){
    signal?.throwIfAborted();
    const source=parts[part].trim();
    if(!/[\p{L}]/u.test(source))continue;
    let result=translated.get(source);
    if(result===undefined){
     result=await translateWithGlossary(translator,source,[]);
     signal?.throwIfAborted();
     translated.set(source,result);
    }
    const rendering=result;
    parts[part]=parts[part].replace(source,()=>rendering);
   }
   out.set(i,parts.join(""));
  }
  signal?.throwIfAborted();return rebuildSubtitles(blocks,out);
 }finally{translator.destroy?.()}
}
