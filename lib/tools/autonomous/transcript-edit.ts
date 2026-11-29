import {toSrt,toVtt,type LocalSegment} from './subtitle-format';

/** Editing words must not move the source timestamps or mutate the original. */
export function editTranscriptSegment(segments:LocalSegment[],index:number,text:string):LocalSegment[]{
 if(!Number.isInteger(index)||index<0||index>=segments.length)throw Error('TRANSCRIPT_SEGMENT_INVALID');
 return segments.map((segment,current)=>current===index?{...segment,text}:segment);
}

export function transcriptExports(segments:LocalSegment[]){
 const text=segments.map(segment=>segment.text.trim()).filter(Boolean).join('\n');
 if(!text)return [];
 return ([[text,'txt','text/plain;charset=utf-8'],[toSrt(segments),'srt','application/x-subrip'],[toVtt(segments),'vtt','text/vtt']] as const).map(([value,extension,mime])=>{
  const blob=new Blob([value],{type:mime});
  return {name:`lingxifield-transcript.${extension}`,mime,size:blob.size,blob};
 });
}
