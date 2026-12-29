import 'server-only';
import type {NextRequest} from 'next/server';

export const hasAccountSession = (req:NextRequest) => req.cookies.getAll().some(({name,value})=>value&&/^sb-.+-auth-token(?:\.\d+)?$/.test(name));
export const isSiaiReviewer = (email?:string|null) => Boolean(email&&process.env.TOOL_ADMIN_EMAILS?.split(',').some(value=>value.trim().toLowerCase()===email.toLowerCase()));
export const cleanSubmissionText = (value:unknown) => typeof value==='string'?value.trim().replace(/[\u0000-\u001f]/g,' '):'';
export const submissionId = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const officialHost = (host:string) => host.toLowerCase().replace(/^www\./,'');
export function httpsEvidence(value:string):URL|null {
 try{
  const url=new URL(value);
  return url.protocol==='https:'&&!url.username&&!url.password&&!url.port?url:null;
 }catch{return null;}
}
