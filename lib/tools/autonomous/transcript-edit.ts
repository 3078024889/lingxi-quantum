import {toSrt,toVtt,type LocalSegment} from './subtitle-format';

/** Editing words must not move the source timestamps or mutate the original. */
export function editTranscriptSegment(segments:LocalSegment[],index:number,text:string):LocalSegment[]{
 if(!Number.isInteger(index)||index<0||index>=segments.length)throw Error('TRANSCRIPT_SEGMENT_INVALID');
 return segments.map((segment,current)=>current===index?{...segment,text}:segment);
}

function clock(seconds:number){
 const s=Math.max(0,Math.floor(seconds));
 return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
}

function escapeHtml(value:string){
 return value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

/** Merge consecutive cues into readable paragraphs (pause > 2s or speaker
 *  change starts a new paragraph) — what 通义听悟/飞书妙记 users expect. */
export function transcriptParagraphs(segments:LocalSegment[]){
 const rows:{start:number;speaker?:number;text:string}[]=[];
 for(const segment of segments){
  const text=segment.text.trim();
  if(!text)continue;
  const last=rows[rows.length-1];
  const gap=last?segment.start-(last.start):99;
  if(last&&last.speaker===segment.speaker&&gap<8&&last.text.length<220){
   last.text+=/[。！？.!?]$/.test(last.text)?text:`，${text}`;
  }else rows.push({start:segment.start,speaker:segment.speaker,text});
 }
 return rows;
}

export function transcriptExports(segments:LocalSegment[],baseName='lingxifield-transcript'){
 const clean=segments.filter(s=>s.text.trim());
 const text=clean.map(s=>s.text.trim()).filter(Boolean).join('\n');
 if(!text)return [];
 const paragraphs=transcriptParagraphs(clean);
 const readable=paragraphs.map(p=>`${p.speaker?`说话人${p.speaker} `:''}[${clock(p.start)}] ${p.text}`).join('\n\n');
 const word=`<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>转写稿</title></head><body style="font-family:'Microsoft YaHei',sans-serif;line-height:1.8">${paragraphs.map(p=>`<p>${p.speaker?`<b>说话人${p.speaker}</b> `:''}<span style="color:#888">[${clock(p.start)}]</span> ${escapeHtml(p.text)}</p>`).join('')}</body></html>`;
 return ([
  [readable,'txt','text/plain;charset=utf-8'],
  [word,'doc','application/msword'],
  [toSrt(clean),'srt','application/x-subrip'],
  [toVtt(clean),'vtt','text/vtt'],
 ] as const).map(([value,extension,mime])=>{
  const blob=new Blob(['\ufeff',value],{type:mime});
  return {name:`${baseName}.${extension}`,mime,size:blob.size,blob};
 });
}
