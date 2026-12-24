// Shared verification-code extraction (client + server). Pure, no imports.
// Strategy: prefer codes near verification keywords, then standalone 4-8 digit
// groups; reject years, prices, phone-like long runs and dates.
const KEYWORDS=/(验证码|校验码|动态码|安全码|确认码|verification code|security code|one[- ]?time|otp|passcode|pin code|code is|code:|验证码为|验证码是)/i;
export function extractVerificationCode(subject:string,body:string):string{
 const text=`${subject||""}\n${body||""}`;
 const candidates:{code:string;score:number}[]=[];
 for(const m of text.matchAll(/(?<![0-9A-Za-z])(\d{4,8})(?![0-9A-Za-z])/g)){
  const code=m[1],idx=m.index||0;
  if(/^(19|20)\d{2}$/.test(code)&&code.length===4)continue; // year
  const before=text.slice(Math.max(0,idx-40),idx),after=text.slice(idx+code.length,idx+code.length+16);
  let score=code.length===6?30:code.length===4?20:15;
  const kw=[...before.matchAll(new RegExp(KEYWORDS.source,"gi"))].pop();
  if(kw)score+=Math.max(20,110-(before.length-(kw.index||0))*3);
  if(/[¥$€£]\s*$/.test(before))score-=80;
  if(/[:：]\s*$/.test(before))score+=10;
  if(/元|¥|\$|USD|CNY|%|折/.test(after))score-=60; // price/percent
  if(/年|月|日|-|:/.test(after.slice(0,2)))score-=40; // date/time fragment
  candidates.push({code,score});
 }
 // Alphanumeric codes near keywords, e.g. "code: A8K2P9"
 for(const m of text.matchAll(/(?:code|otp|验证码|校验码)[^0-9A-Za-z]{0,12}([A-Za-z0-9]{5,8})(?![0-9A-Za-z])/gi)){
  if(/\d/.test(m[1])&&/[A-Za-z]/.test(m[1]))candidates.push({code:m[1].toUpperCase(),score:90});
 }
 candidates.sort((a,b)=>b.score-a.score);
 return candidates[0]&&candidates[0].score>0?candidates[0].code:"";
}
export function extractMailLinks(text:string):string[]{
 const seen=new Set<string>(),out:string[]=[];
 for(const m of String(text||"").matchAll(/https?:\/\/[^\s<>"')\]]+/g)){
  const url=m[0].replace(/[.,;:!?]+$/,"");
  if(!seen.has(url)){seen.add(url);out.push(url)}
  if(out.length>=10)break;
 }
 return out;
}
