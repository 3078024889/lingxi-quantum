"use client";
import {isFreeLocalAcceptanceTool,isFreeTranslationAcceptanceTool} from "./free-acceptance";
import {quotaToolSlug} from "../core-workspaces";
type ToolAccessResult={ok:boolean;error?:string;accessKind?:"daily_free"|"pass";alreadyClaimed?:boolean;requestId?:string};
// Per-use billing retired 2026-12-24: pass/free accounting is the
// default. NEXT_PUBLIC_TOOL_PASS_ENFORCED="false" is an emergency
// rollback switch only; server-side per-use checkout stays retired.
export const TOOL_PASS_ENFORCED=process.env.NEXT_PUBLIC_TOOL_PASS_ENFORCED!=="false";
// Memory-only last confirmed receipt. NEVER persist entitlement across users or
// tabs: the backend re-verifies account, tool slug, pass and stage on every use.
const lastClaimBySlug=new Map<string,{requestId:string}>();
export function latestConfirmedToolClaim(toolSlug:string){
 if(!TOOL_PASS_ENFORCED)return null;
 return lastClaimBySlug.get(quotaToolSlug(toolSlug))||null;
}
export class ToolAccessError extends Error{constructor(public code:string){super(code);this.name="ToolAccessError";}}
export async function claimToolStart(toolSlug:string,units=1,requestId=crypto.randomUUID()):Promise<ToolAccessResult>{
 if(!TOOL_PASS_ENFORCED||isFreeTranslationAcceptanceTool(toolSlug)||isFreeLocalAcceptanceTool(toolSlug))return {ok:true,requestId};
 const body=JSON.stringify({toolSlug:quotaToolSlug(toolSlug),units,requestId});
 const send=()=>fetch("/api/tools/access",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",cache:"no-store",body});
 let response=await send();let data=await response.json().catch(()=>({}));
 // The first response installs a signed, HttpOnly browser identifier, but does
 // not consume a free use. Retry the same id only after the cookie is installed.
 if(response.status===409&&data.error==='DEVICE_SESSION_READY'){response=await send();data=await response.json().catch(()=>({}));}
 if(!response.ok||!data.ok)throw new ToolAccessError(String(data.error||"TOOL_ACCESS_UNAVAILABLE"));
 if(data.ok && data.requestId===requestId || data.ok && !data.requestId)
   lastClaimBySlug.set(quotaToolSlug(toolSlug),{requestId});
 return {...data,requestId};
}
export const TOOL_ACCESS_MESSAGES:Record<string,Record<string,string>>={
 zh:{LOGIN_REQUIRED:"登录后就能用今天的免费次数，也可以开通工具包。",DAILY_TOOL_FREE_USED:"今天这个工具免费的 1 次已用完。开通工具包更划算：7 天 29 元、30 天 99 元，100+ 工具随便用，新工具也包含。",TOOL_PASS_REQUIRED:"批量处理开通工具包更省事：7 天 29 元、30 天 99 元，100+ 工具随便用。",TOOL_ACCESS_UNAVAILABLE:"暂时没法确认你能不能用这个工具，请稍后再试。"},
 en:{LOGIN_REQUIRED:"Sign in to use your daily free turn or buy a tools pass.",DAILY_TOOL_FREE_USED:"Today's free use is complete. Unlock 100+ tools with one pass, including new additions.",TOOL_PASS_REQUIRED:"One pass covers batch processing, 100+ practical tools and future additions.",TOOL_ACCESS_UNAVAILABLE:"Access could not be verified. Please try again."},
 ja:{LOGIN_REQUIRED:"ログインしてください。",DAILY_TOOL_FREE_USED:"本日の無料利用は終了しました。",TOOL_PASS_REQUIRED:"一日1ファイル無料です。複数ファイルには共通パスが必要です。",TOOL_ACCESS_UNAVAILABLE:"利用権限を確認できません。"},
 ko:{LOGIN_REQUIRED:"먼저 로그인하세요.",DAILY_TOOL_FREE_USED:"오늘의 무료 이용을 마쳤습니다.",TOOL_PASS_REQUIRED:"하루 한 파일은 무료입니다. 일괄 처리는 이용권이 필요합니다.",TOOL_ACCESS_UNAVAILABLE:"이용 권한을 확인할 수 없습니다."},
 fr:{LOGIN_REQUIRED:"Connectez-vous.",DAILY_TOOL_FREE_USED:"L'utilisation gratuite du jour est épuisée.",TOOL_PASS_REQUIRED:"Un fichier gratuit par jour. Un pass est nécessaire pour le traitement par lot.",TOOL_ACCESS_UNAVAILABLE:"Impossible de vérifier l'accès."},
 de:{LOGIN_REQUIRED:"Bitte anmelden.",DAILY_TOOL_FREE_USED:"Der heutige Gratiszugang ist aufgebraucht.",TOOL_PASS_REQUIRED:"Eine Datei pro Tag kostenlos. Für Stapel benötigen Sie den Pass.",TOOL_ACCESS_UNAVAILABLE:"Zugriff konnte nicht bestätigt werden."},
 es:{LOGIN_REQUIRED:"Inicia sesión.",DAILY_TOOL_FREE_USED:"Se agotó el uso gratuito de hoy.",TOOL_PASS_REQUIRED:"Un archivo gratis al día. Para lotes necesitas el pase.",TOOL_ACCESS_UNAVAILABLE:"No se pudo verificar el acceso."},
 pt:{LOGIN_REQUIRED:"Entre na sua conta.",DAILY_TOOL_FREE_USED:"O uso grátis de hoje acabou.",TOOL_PASS_REQUIRED:"Um arquivo grátis por dia. Lotes exigem o passe.",TOOL_ACCESS_UNAVAILABLE:"Não foi possível verificar o acesso."},
 ar:{LOGIN_REQUIRED:"سجّل الدخول أولاً.",DAILY_TOOL_FREE_USED:"انتهى الاستخدام المجاني لهذا اليوم.",TOOL_PASS_REQUIRED:"ملف واحد مجاناً يومياً. تتطلب الدفعات باقة.",TOOL_ACCESS_UNAVAILABLE:"تعذّر التحقق من صلاحية الاستخدام."}
};
export function toolAccessMessage(lang:string,error:string):string{
 const localized=TOOL_ACCESS_MESSAGES[lang]||TOOL_ACCESS_MESSAGES.en;
 if(error==='DEVICE_SESSION_READY'){
  if(lang==='zh')return '浏览器没有保留设备信息。请允许此网站保存 Cookie，再重新选择文件。';
  if(lang==='en')return 'Your browser did not keep the device cookie. Allow cookies for this site and select your file again.';
 }
 if(error==='RATE_LIMITED'){
  if(lang==='zh')return '操作过于频繁，请稍后再试。';
  if(lang==='en')return 'Too many requests. Please wait and try again.';
 }
 return localized[error]||localized.TOOL_ACCESS_UNAVAILABLE;
}
