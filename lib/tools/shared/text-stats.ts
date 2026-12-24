/** Local text statistics: counts, reading time and frequency. No upload. */
export type TextStats={
chars:number;charsNoSpace:number;han:number;kana:number;hangul:number;
englishWords:number;numbers:number;lines:number;paragraphs:number;sentences:number;
punctuation:number;bytes:number;readingMinutes:number;speakingMinutes:number;
topChars:[string,number][];topWords:[string,number][];
};
export function textStats(text:string):TextStats{
const chars=[...text].length;
const han=(text.match(/[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/g)||[]).length;
const kana=(text.match(/[\u3040-\u30FF]/g)||[]).length;
const hangul=(text.match(/[\uAC00-\uD7AF]/g)||[]).length;
const words=text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)||[];
const freq=(items:string[])=>{const m=new Map<string,number>();for(const i of items)m.set(i,(m.get(i)||0)+1);return[...m.entries()].sort((a,b)=>b[1]-a[1]).slice(0,10) as [string,number][]};
const cjk=han+kana+hangul;
return{
chars,
charsNoSpace:[...text.replace(/\s/g,"")].length,
han,kana,hangul,
englishWords:words.length,
numbers:(text.match(/\d+(?:[.,]\d+)?/g)||[]).length,
lines:text===""?0:text.split(/\r\n|\r|\n/).length,
paragraphs:text.trim()===""?0:text.split(/\n\s*\n/).filter(p=>p.trim()).length,
sentences:(text.match(/[。！？!?…]+|\.(?=\s|$)/g)||[]).length,
punctuation:(text.match(/[，。！？、；：,.!?;:'"“”‘’()（）《》…—-]/g)||[]).length,
bytes:new TextEncoder().encode(text).length,
// Chinese silent reading ≈400 chars/min, English ≈200 words/min; speaking ≈240/130.
readingMinutes:cjk/400+words.length/200,
speakingMinutes:cjk/240+words.length/130,
topChars:freq([...text].filter(c=>/[\u3400-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/.test(c))),
topWords:freq(words.map(w=>w.toLowerCase()).filter(w=>w.length>2)),
};
}
export const TEXT_LIMITS=[
{id:"weibo",limit:2000},{id:"xiaohongshu-title",limit:20},{id:"xiaohongshu",limit:1000},
{id:"wechat-title",limit:64},{id:"sms",limit:70},{id:"tweet",limit:280},
] as const;
