export type SubtitleCue={start:number;end:number;text:string;settings:string};
function time(value:string){
 const match=/^(?:(\d+):)?(\d{2}):(\d{2})[,.](\d{3})$/.exec(value);
 if(!match||Number(match[2])>=60||Number(match[3])>=60)throw Error('INVALID_SUBTITLE');
 return Number(match[1]||0)*3600+Number(match[2])*60+Number(match[3])+Number(match[4])/1000;
}
export function parseSubtitleWorkspace(raw:string):SubtitleCue[]{
 const normalized=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
 if(!normalized)return [];
 const blocks=normalized.split(/\n[ \t]*\n/),cues:SubtitleCue[]=[];
 for(let block of blocks){
  if(/^WEBVTT(?:[ \t].*)?(?:\n|$)/.test(block)){block=block.replace(/^WEBVTT[^\n]*(?:\n|$)/,'').trim();if(!block)continue}
  if(/^(NOTE(?:[ \t\n]|$)|STYLE(?:\n|$)|REGION(?:\n|$))/.test(block))continue;
  const lines=block.split('\n'),index=lines.findIndex(line=>line.includes('-->'));
  if(index<0||index>1)throw Error('INVALID_SUBTITLE');
  const match=/^\s*(\S+)\s+-->\s+(\S+)(.*)$/.exec(lines[index]);
  if(!match)throw Error('INVALID_SUBTITLE');
  const start=time(match[1]),end=time(match[2]),text=lines.slice(index+1).join('\n');
  if(end<start||!text.trim())throw Error('INVALID_SUBTITLE');
  cues.push({start,end,text,settings:match[3].trim()});
 }
 return cues;
}
export function parseReviewedSpeech(raw:string,duration:number){
 const cues=parseSubtitleWorkspace(raw);
 if(!Number.isFinite(duration)||duration<=0||!cues.length||cues.some((cue,index)=>cue.end<=cue.start||cue.start>=duration||cue.end>duration+.05||cue.text.includes('\uFFFD')||/[<>]/.test(cue.text)||(index>0&&cue.start<cues[index-1].start)))throw Error('INVALID_SUBTITLE');
 return cues.map(({start,end,text})=>({start,end:Math.min(end,duration),text:text.trim()}));
}
function formatTime(seconds:number,vtt=false){
 const ms=Math.round(Math.max(0,seconds)*1000);
 const h=Math.floor(ms/3600000),m=Math.floor(ms/60000)%60,s=Math.floor(ms/1000)%60;
 return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}${vtt?'.':','}${String(ms%1000).padStart(3,'0')}`;
}
export function buildSubtitleWorkspace(raw:string,options:{shift:number;scale:number;fromFps:number;toFps:number;trimLines:boolean}){
 const {shift,scale,fromFps,toFps,trimLines}=options;
 if(![shift,scale,fromFps,toFps].every(Number.isFinite)||scale<.1||scale>10||fromFps<0||toFps<0||Boolean(fromFps)!==Boolean(toFps))throw Error('INVALID_SUBTITLE_OPTIONS');
 const cues=parseSubtitleWorkspace(raw);if(!cues.length)throw Error('INVALID_SUBTITLE');
 const factor=scale*(fromFps&&toFps?fromFps/toFps:1);
 const moved=cues.map(cue=>({...cue,start:cue.start*factor+shift/1000,end:cue.end*factor+shift/1000,text:trimLines?cue.text.split('\n').map(line=>line.trim()).filter(Boolean).join('\n'):cue.text}));
 return {
  srt:moved.map((cue,index)=>`${index+1}\n${formatTime(cue.start)} --> ${formatTime(cue.end)}\n${cue.text}`).join('\n\n'),
  vtt:'WEBVTT\n\n'+moved.map(cue=>`${formatTime(cue.start,true)} --> ${formatTime(cue.end,true)}${cue.settings?' '+cue.settings:''}\n${cue.text}`).join('\n\n'),
  txt:moved.map(cue=>cue.text).join('\n'),count:moved.length,
 };
}
