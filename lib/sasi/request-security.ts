import "server-only";
import type { NextRequest } from "next/server";

const TRUSTED_PUBLIC_HOSTS=new Set([
  "lingxifield.com","www.lingxifield.com",
  "lingxifield.cn","www.lingxifield.cn",
]);
const INTERNATIONAL_BACKUP_HOST="lingxifield-international.vercel.app";

function hostOnly(value:string|null){
  if(!value)return "";
  return value.split(",")[0].trim().toLowerCase().replace(/:\d+$/,"");
}
function trustedUrl(value:string|null){
  if(!value)return false;
  try{
    const u=new URL(value);
    return u.protocol==="https:"&&TRUSTED_PUBLIC_HOSTS.has(u.hostname.toLowerCase());
  }catch{return false}
}

export function isSameOriginMutation(request:NextRequest){
  const site=(request.headers.get("sec-fetch-site")||"").toLowerCase();
  if(site&&site!=="same-origin"&&site!=="same-site")return false;

  const origin=request.headers.get("origin");
  const referer=request.headers.get("referer");
  const sourceTrusted=trustedUrl(origin)||(!origin&&trustedUrl(referer));
  if(!sourceTrusted)return false;

  const hosts=[
    hostOnly(request.headers.get("x-forwarded-host")),
    hostOnly(request.headers.get("host")),
    request.nextUrl.hostname.toLowerCase(),
  ].filter(Boolean);

  return hosts.some(host=>TRUSTED_PUBLIC_HOSTS.has(host));
}

/** Allow explicitly opted-in account and tool routes on the verified Vercel production origin. */
export function isSameOriginWithInternationalBackup(request:NextRequest){
  if(isSameOriginMutation(request))return true;
  if(process.env.VERCEL!=="1"||process.env.VERCEL_ENV!=="production"||
     process.env.VERCEL_PROJECT_PRODUCTION_URL!==INTERNATIONAL_BACKUP_HOST)return false;
  if(request.nextUrl.protocol!=="https:"||request.nextUrl.host!==INTERNATIONAL_BACKUP_HOST||
     request.headers.get("host")?.toLowerCase()!==INTERNATIONAL_BACKUP_HOST)return false;
  const site=request.headers.get("sec-fetch-site");
  if(site&&site.toLowerCase()!=="same-origin")return false;
  const origin=request.headers.get("origin");
  const backupOrigin=`https://${INTERNATIONAL_BACKUP_HOST}`;
  if(origin!==null)return origin===backupOrigin;
  try{return new URL(request.headers.get("referer")||"").origin===backupOrigin}
  catch{return false}
}
