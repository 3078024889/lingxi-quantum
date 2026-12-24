import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const TEMP_MAIL_TTL_MINUTES=10;
export const TEMP_MAIL_MAX_LIFETIME_MINUTES=1500;
export const TEMP_MAIL_ACCESS_COOKIE="lx_tm_access";
export const TEMP_MAIL_DEVICE_COOKIE="lx_tm_device";

export const TEMP_MAIL_DOMAIN="lingxifield.com";
export const TEMP_MAIL_PREFIX="temp";

// Multi-domain rotation without buying domains: set TEMP_MAIL_DOMAINS to a
// comma list of domains/subdomains the owner already controls (e.g.
// "lingxifield.com,mail.lingxifield.com,inbox.lingxifield.cn") after pointing
// each domain's Cloudflare Email Routing catch-all at the temp-mail Worker.
// Default stays the single verified domain; nothing breaks before that.
export function tempMailDomains():string[]{
  const raw=(process.env.TEMP_MAIL_DOMAINS||process.env.TEMP_MAIL_DOMAIN||"").split(",");
  const list=raw.map(x=>x.trim().toLowerCase()).filter(x=>/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(x));
  return list.length?[...new Set(list)]:[TEMP_MAIL_DOMAIN];
}
export function tempMailDomain(){return tempMailDomains()[0]}
export function pickTempMailDomain(requested?:string){
  const domains=tempMailDomains();
  const want=String(requested||"").trim().toLowerCase();
  if(want&&domains.includes(want))return want;
  // Rotate across configured domains so one domain is not the only target
  // of disposable-address blocklists.
  return domains[randomBytes(1)[0]%domains.length];
}
// DB key: local_part stays ^[a-z0-9]{6,32}$; the displayed prefix keeps its
// natural separators in address_local (migration) and the key is derived by
// stripping separators, so inbound lookup needs no schema change to work.
export function tempMailKeyFromLocal(local:string){
  return String(local||"").toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,32);
}
export function tempMailAddress(localPart:string,addressLocal?:string|null,addressDomain?:string|null){
  if(addressLocal)return `${addressLocal}@${addressDomain||tempMailDomain()}`;
  return `${TEMP_MAIL_PREFIX}+${localPart}@${TEMP_MAIL_DOMAIN}`;
}
const NATURAL_A=["quiet","amber","cedar","coral","delta","ember","fable","glade","harbor","iris","jade","kepler","lumen","maple","north","onyx","pioneer","quartz","river","solar","tundra","urban","velvet","willow","yonder","zephyr","atlas","birch","cobalt","dune"];
const NATURAL_B=["field","stone","brook","cliff","grove","haven","isle","lake","meadow","nest","orbit","peak","quest","ridge","shore","trail","vale","wave","yard","zone","bridge","cabin","desert","forest","garden","harbor","island","jungle","lagoon","market"];
export function naturalLocalPart(){
  const pick=(arr:string[])=>arr[randomBytes(1)[0]%arr.length];
  const num=100+(randomBytes(2).readUInt16BE(0)%900);
  return `${pick(NATURAL_A)}.${pick(NATURAL_B)}${num}`;
}
const RESERVED_LOCAL=new Set(["admin","administrator","support","help","info","contact","sales","billing","security","abuse","postmaster","webmaster","root","system","official","lingxifield","temp","mail","inbox","noreply","no-reply","service","account","login","verify","bank","pay","payment"]);
export function normalizeCustomLocal(value:string):string|null{
  const local=String(value||"").trim().toLowerCase();
  if(!/^[a-z][a-z0-9._-]{2,23}$/.test(local))return null;
  if(/[._-]{2}/.test(local)||/[._-]$/.test(local))return null;
  if(RESERVED_LOCAL.has(local.replace(/[._-]/g,"")))return null;
  if(tempMailKeyFromLocal(local).length<6)return null;
  return local;
}
export function parseTempMailRecipient(value:string){
  const to=String(value||"").trim().toLowerCase();
  const at=to.lastIndexOf("@");if(at<1)return null;
  const local=to.slice(0,at),domain=to.slice(at+1);
  const configured=tempMailDomains();
  const owned=domain==="lingxifield.com"||domain==="lingxifield.cn"||domain.endsWith(".lingxifield.com")||domain.endsWith(".lingxifield.cn");
  if(!configured.includes(domain)&&!owned)return null;
  const legacy=local.match(/^temp\+([a-z0-9]{6,32})$/);
  if(legacy)return{localPart:legacy[1],address:to};
  if(!/^[a-z][a-z0-9._-]{2,31}$/.test(local))return null;
  const key=tempMailKeyFromLocal(local);
  if(key.length<6||key.length>32)return null;
  return{localPart:key,address:to};
}
export function tempMailConfigured(){
  return Boolean(process.env.TEMP_MAIL_INGEST_SECRET?.trim());
}
export function randomLocalPart(){
  return randomBytes(9).toString("base64url").toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,12);
}
export function randomMailboxToken(){return randomBytes(32).toString("base64url")}
export function mailboxTokenHash(token:string){return createHash("sha256").update(token).digest("hex")}

function sessionSecret(){
  return process.env.TEMP_MAIL_SESSION_SECRET?.trim()
    ||process.env.TEMP_MAIL_INGEST_SECRET?.trim()
    ||"";
}

function mac(purpose:string,value:string){
  const secret=sessionSecret();
  if(!secret)return "";
  return createHmac("sha256",secret).update(`lingxifield:${purpose}:v1:${value}`).digest("base64url");
}

export function createMailboxAccessCookie(id:string,token:string){
  const payload=Buffer.from(JSON.stringify({id,token}),"utf8").toString("base64url");
  return `${payload}.${mac("temp-mail-access",payload)}`;
}

export function parseMailboxAccessCookie(value:string|undefined){
  if(!value)return null;
  const dot=value.lastIndexOf(".");
  if(dot<1)return null;
  const payload=value.slice(0,dot),sig=value.slice(dot+1),expected=mac("temp-mail-access",payload);
  if(!sig||!expected)return null;
  const a=Buffer.from(sig),b=Buffer.from(expected);
  if(a.length!==b.length||!timingSafeEqual(a,b))return null;
  try{
    const parsed=JSON.parse(Buffer.from(payload,"base64url").toString("utf8")) as {id?:string;token?:string};
    if(!parsed.id||!parsed.token)return null;
    if(!/^[0-9a-f-]{36}$/i.test(parsed.id))return null;
    if(parsed.token.length<32||parsed.token.length>128)return null;
    return {id:parsed.id,token:parsed.token};
  }catch{return null}
}

export function timingSafeSecret(value:string|undefined){
  const expected=process.env.TEMP_MAIL_INGEST_SECRET?.trim()||"";
  if(!expected||!value)return false;
  const a=Buffer.from(expected),b=Buffer.from(value);
  return a.length===b.length&&timingSafeEqual(a,b);
}
