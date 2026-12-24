// Developer / text utilities run entirely in the browser at zero server cost.
// They are free with no daily limit and must never show paid-export wording.
export const FREE_DEV_TOOL_SLUGS=new Set(["text-counter", "remove-duplicate-lines", "remove-empty-lines", "url-encode-decode", "base64-encode-decode", "timestamp-converter", "uuid-generator", "regex-tester", "text-diff", "xml-formatter", "jwt-decoder", "url-parser", "case-converter", "number-base-converter", "cron-parser", "json-formatter", "md5-sha256"]);
export function isFreeDevTool(slug:string){return FREE_DEV_TOOL_SLUGS.has(slug);}
export const FREE_DEV_BANNER:Record<string,string>={
 zh:"免费不限次 · 浏览器本地处理，内容不上传",
 en:"Free, unlimited · Runs locally in your browser; nothing is uploaded",
 ja:"無料・回数無制限 · ブラウザ内で処理し、内容はアップロードしません",
 ko:"무료 무제한 · 브라우저에서 처리하며 내용은 업로드하지 않습니다",
 fr:"Gratuit et illimité · Traitement local dans le navigateur, sans envoi",
 de:"Kostenlos und unbegrenzt · Lokal im Browser, nichts wird hochgeladen",
 es:"Gratis e ilimitado · Se procesa localmente en el navegador, sin subir nada",
 pt:"Grátis e ilimitado · Processamento local no navegador, sem enviar nada",
 ar:"مجاني وبلا حدود · تتم المعالجة محلياً في المتصفح دون رفع أي محتوى",
};
