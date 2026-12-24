// 二维码内容安全分析：纯本地启发式判定，不联网、不查黑名单、不展开短链。
// 只回答「这个码里装的是什么、有哪些值得警惕的特征」，不宣称链接绝对安全。
// 返回语言无关的 code，由界面映射九语言文案。

export type QrKind =
  | "url" | "wifi" | "vcard" | "email" | "sms" | "tel"
  | "geo" | "event" | "payment" | "crypto" | "text";

export type RiskLevel = "high" | "medium" | "low" | "info";

export interface QrRisk { code: string; level: RiskLevel; detail?: string }
export interface QrField { key: string; value: string; secret?: boolean }

export interface QrAnalysis {
  kind: QrKind;
  raw: string;
  /** url 类：解析出的主机名（小写、去尾点），用于高亮展示 */
  host?: string;
  /** url 类：注册域名（近似 eTLD+1），用于与仿冒品牌比对 */
  registrable?: string;
  fields: QrField[];
  risks: QrRisk[];
  /** 综合等级：取最高风险；无风险为 info（不等于「安全认证」） */
  level: RiskLevel;
}

const SHORTENERS = new Set([
  "bit.ly","t.co","tinyurl.com","goo.gl","ow.ly","is.gd","buff.ly","rebrand.ly",
  "cutt.ly","rb.gy","shorturl.at","s.id","t.ly","v.gd","qr.ae","dwz.cn",
  "url.cn","t.cn","suo.im","mrw.so","6url.cn","o3o.cn","c7.gg","x.co",
]);

// 常见被仿冒品牌 → 官方注册域名。主机名含品牌词但注册域名不是官方的，判仿冒嫌疑。
const BRANDS: Record<string, string[]> = {
  alipay: ["alipay.com","alipay.cn","antgroup.com"],
  taobao: ["taobao.com","tmall.com"],
  tmall: ["tmall.com","taobao.com"],
  wechat: ["wechat.com","weixin.qq.com","qq.com"],
  weixin: ["weixin.qq.com","qq.com","wechat.com"],
  qq: ["qq.com"],
  jd: ["jd.com"],
  baidu: ["baidu.com"],
  icbc: ["icbc.com.cn","icbc-ltd.com"],
  ccb: ["ccb.com"],
  abchina: ["abchina.com"],
  bankcomm: ["bankcomm.com"],
  cmbchina: ["cmbchina.com"],
  psbc: ["psbc.com"],
  "95588": ["icbc.com.cn"],
  paypal: ["paypal.com"],
  apple: ["apple.com","icloud.com"],
  icloud: ["icloud.com","apple.com"],
  google: ["google.com","google.cn","g.co"],
  microsoft: ["microsoft.com","live.com","office.com"],
  amazon: ["amazon.com","amazon.cn"],
  netflix: ["netflix.com"],
  binance: ["binance.com"],
  okx: ["okx.com"],
  douyin: ["douyin.com","iesdouyin.com"],
  kuaishou: ["kuaishou.com"],
  xiaohongshu: ["xiaohongshu.com","xhslink.com"],
  bilibili: ["bilibili.com","b23.tv"],
  pinduoduo: ["pinduoduo.com","yangkeduo.com"],
  meituan: ["meituan.com"],
  eleme: ["ele.me"],
  "12306": ["12306.cn"],
  gov: [], // 特殊处理：含 gov 字样但不是 .gov.cn
};

const DOWNLOAD_EXT = /\.(apk|exe|msi|dmg|pkg|bat|cmd|scr|jar|ipa|deb|rpm|com|vbs|ps1|sh)(\?|#|$)/i;
const ARCHIVE_EXT = /\.(zip|rar|7z|tar|gz)(\?|#|$)/i;
const SENSITIVE_PARAMS = /(token|password|passwd|pwd|secret|session|auth|otp|code|key|sign|credential)/i;
const SECOND_LEVEL_SUFFIX = new Set([
  "com.cn","net.cn","org.cn","gov.cn","edu.cn","ac.cn","co.uk","org.uk","com.hk",
  "com.tw","co.jp","co.kr","com.au","com.br","co.in","com.sg","com.my",
]);

export function registrableDomain(host: string): string {
  const parts = host.split(".").filter(Boolean);
  if (parts.length <= 2) return host;
  const last2 = parts.slice(-2).join(".");
  return SECOND_LEVEL_SUFFIX.has(last2) ? parts.slice(-3).join(".") : last2;
}

function isIpHost(host: string): boolean {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return true;
  if (host.startsWith("[") || host.includes(":")) return true; // IPv6
  if (/^\d+$/.test(host)) return true; // 整数 IP
  if (/^0x[0-9a-f]+$/i.test(host)) return true; // 十六进制 IP
  return false;
}

// 形近字/数字替换仿冒：paypa1、g00gle、a1ipay、micros0ft 等
function lookalikeBrand(host: string): string | null {
  const normalized = host.replace(/0/g, "o").replace(/1/g, "l").replace(/3/g, "e")
    .replace(/5/g, "s").replace(/rn/g, "m").replace(/vv/g, "w");
  if (normalized === host) return null;
  for (const brand of Object.keys(BRANDS)) {
    if (brand.length >= 4 && normalized.includes(brand) && !host.includes(brand)) return brand;
  }
  return null;
}

function analyzeUrl(raw: string, risks: QrRisk[], fields: QrField[]): { host?: string; registrable?: string } {
  let url: URL;
  try { url = new URL(raw); } catch {
    risks.push({ code: "url-unparsable", level: "medium" });
    return {};
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  const registrable = registrableDomain(host);
  fields.push({ key: "protocol", value: url.protocol.replace(":", "").toUpperCase() });
  fields.push({ key: "host", value: host });
  if (url.pathname && url.pathname !== "/") fields.push({ key: "path", value: url.pathname });

  if (url.protocol === "http:") risks.push({ code: "http-plain", level: "medium" });
  if (url.username || url.password) risks.push({ code: "url-credentials", level: "high", detail: url.username });
  if (raw.includes("@") && raw.indexOf("@") < raw.indexOf(host)) risks.push({ code: "at-trick", level: "high" });
  if (isIpHost(host)) risks.push({ code: "ip-host", level: "high", detail: host });
  if (host.includes("xn--")) risks.push({ code: "punycode", level: "high", detail: host });
  if (/[^\x00-\x7f]/.test(host)) risks.push({ code: "unicode-host", level: "medium", detail: host });
  if (url.port && !["80", "443"].includes(url.port)) risks.push({ code: "odd-port", level: "medium", detail: url.port });
  if (SHORTENERS.has(registrable) || SHORTENERS.has(host)) risks.push({ code: "shortener", level: "medium", detail: host });
  if (DOWNLOAD_EXT.test(url.pathname)) risks.push({ code: "download-file", level: "high", detail: url.pathname.split("/").pop() });
  else if (ARCHIVE_EXT.test(url.pathname)) risks.push({ code: "archive-file", level: "medium", detail: url.pathname.split("/").pop() });
  if (host.split(".").length >= 5) risks.push({ code: "many-subdomains", level: "low", detail: host });
  if ((host.match(/-/g) || []).length >= 3) risks.push({ code: "many-hyphens", level: "low", detail: host });
  if (SENSITIVE_PARAMS.test(url.search)) risks.push({ code: "sensitive-params", level: "low" });
  if (url.search.length > 200) risks.push({ code: "long-query", level: "low" });

  // 仿冒品牌：主机名含品牌词，但注册域名不在官方列表
  for (const [brand, official] of Object.entries(BRANDS)) {
    if (brand === "gov") continue;
    if (host.includes(brand) && !official.includes(registrable)) {
      risks.push({ code: "brand-impersonation", level: "high", detail: brand });
      break;
    }
  }
  if (host.includes("gov") && !host.endsWith(".gov.cn") && registrable !== "gov.cn") {
    risks.push({ code: "fake-gov", level: "high", detail: host });
  }
  const lookalike = lookalikeBrand(host);
  if (lookalike) risks.push({ code: "lookalike", level: "high", detail: lookalike });

  if (!risks.length) risks.push({ code: "no-obvious-risk", level: "info", detail: registrable });
  return { host, registrable };
}

function unescapeWifi(v: string): string { return v.replace(/\\([\\;,:"])/g, "$1"); }

function parseWifi(raw: string, risks: QrRisk[], fields: QrField[]) {
  const body = raw.slice(raw.indexOf(":") + 1);
  const map: Record<string, string> = {};
  for (const part of body.split(/(?<!\\);/)) {
    const i = part.indexOf(":");
    if (i > 0) map[part.slice(0, i).toUpperCase()] = unescapeWifi(part.slice(i + 1));
  }
  if (map.S) fields.push({ key: "ssid", value: map.S });
  const sec = (map.T || "").toUpperCase();
  fields.push({ key: "security", value: sec || "—" });
  if (map.P) fields.push({ key: "password", value: map.P, secret: true });
  if (!sec || sec === "NOPASS") risks.push({ code: "wifi-open", level: "medium" });
  else if (sec === "WEP") risks.push({ code: "wifi-wep", level: "medium" });
  risks.push({ code: "wifi-join", level: "info" });
}

function parseVcard(raw: string, fields: QrField[]) {
  const get = (k: string) => {
    const m = raw.match(new RegExp(`^${k}[^:\\n]*:(.+)$`, "im"));
    return m ? m[1].trim() : "";
  };
  const name = get("FN") || get("N").replace(/;/g, " ").trim();
  if (name) fields.push({ key: "name", value: name });
  const org = get("ORG"); if (org) fields.push({ key: "org", value: org.replace(/;/g, " · ") });
  const title = get("TITLE"); if (title) fields.push({ key: "title", value: title });
  const tel = get("TEL"); if (tel) fields.push({ key: "tel", value: tel });
  const email = get("EMAIL"); if (email) fields.push({ key: "email", value: email });
  const url = get("URL"); if (url) fields.push({ key: "url", value: url });
  const adr = get("ADR"); if (adr) fields.push({ key: "address", value: adr.replace(/;/g, " ").trim() });
}

const PAYMENT_SCHEMES: Record<string, string> = {
  "wxp://": "WeChat Pay", "weixin://": "WeChat", "alipayqr://": "Alipay",
  "alipays://": "Alipay", "upipay://": "UnionPay", "unionpay://": "UnionPay",
  "upi://": "UPI", "paytmmp://": "Paytm", "venmo://": "Venmo",
  "cashapp://": "Cash App", "paypal://": "PayPal",
};
const CRYPTO_SCHEMES = ["bitcoin:", "ethereum:", "litecoin:", "dogecoin:", "solana:", "tron:", "bnb:"];

export function analyzeQrPayload(input: string): QrAnalysis {
  const raw = (input || "").trim();
  const risks: QrRisk[] = [];
  const fields: QrField[] = [];
  const lower = raw.toLowerCase();
  let kind: QrKind = "text";
  let host: string | undefined, registrable: string | undefined;

  if (/^https?:\/\//i.test(raw)) {
    kind = "url";
    ({ host, registrable } = analyzeUrl(raw, risks, fields));
  } else if (Object.keys(PAYMENT_SCHEMES).some((s) => lower.startsWith(s))) {
    kind = "payment";
    const scheme = Object.keys(PAYMENT_SCHEMES).find((s) => lower.startsWith(s))!;
    fields.push({ key: "channel", value: PAYMENT_SCHEMES[scheme] });
    risks.push({ code: "payment-code", level: "medium", detail: PAYMENT_SCHEMES[scheme] });
  } else if (CRYPTO_SCHEMES.some((s) => lower.startsWith(s))) {
    kind = "crypto";
    risks.push({ code: "crypto-address", level: "medium" });
  } else if (/^wifi:/i.test(raw)) {
    kind = "wifi"; parseWifi(raw, risks, fields);
  } else if (/^begin:vcard/i.test(raw) || /^mecard:/i.test(raw)) {
    kind = "vcard"; parseVcard(raw, fields);
    risks.push({ code: "contact-save", level: "info" });
  } else if (/^mailto:/i.test(raw) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
    kind = "email";
    const addr = raw.replace(/^mailto:/i, "").split("?")[0];
    fields.push({ key: "email", value: decodeURIComponent(addr) });
    const subject = raw.match(/[?&]subject=([^&]*)/i);
    if (subject) fields.push({ key: "subject", value: decodeURIComponent(subject[1]) });
  } else if (/^(smsto|sms):/i.test(raw)) {
    kind = "sms";
    const rest = raw.replace(/^(smsto|sms):/i, "");
    const [num, ...msg] = rest.split(":");
    fields.push({ key: "tel", value: num });
    if (msg.length) fields.push({ key: "message", value: msg.join(":") });
    risks.push({ code: "sms-send", level: "low" });
  } else if (/^tel:/i.test(raw)) {
    kind = "tel";
    fields.push({ key: "tel", value: raw.slice(4) });
  } else if (/^geo:/i.test(raw)) {
    kind = "geo";
    fields.push({ key: "coords", value: raw.slice(4).split("?")[0] });
  } else if (/^begin:vevent/i.test(raw)) {
    kind = "event";
    const summary = raw.match(/^SUMMARY[^:\n]*:(.+)$/im);
    if (summary) fields.push({ key: "title", value: summary[1].trim() });
    const start = raw.match(/^DTSTART[^:\n]*:(.+)$/im);
    if (start) fields.push({ key: "start", value: start[1].trim() });
  } else if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
    // 未知 scheme 深链：可能唤起 App
    kind = "url";
    const scheme = raw.split("://")[0].toLowerCase();
    fields.push({ key: "protocol", value: scheme });
    risks.push({ code: "app-deeplink", level: "medium", detail: scheme });
  } else if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(raw) && /\.(com|cn|net|org|io|top|xyz|vip|cc|me|info|site|online|shop|club|live|app|dev|ai)(\/|$)/i.test(raw)) {
    // 无协议的裸域名：按链接对待并提示
    kind = "url";
    ({ host, registrable } = analyzeUrl(`https://${raw}`, risks, fields));
    risks.unshift({ code: "bare-domain", level: "low" });
  }

  if (kind === "text" && raw.length > 0) {
    if (/(验证码|verification code|otp)/i.test(raw) && /\d{4,8}/.test(raw)) {
      risks.push({ code: "contains-code", level: "low" });
    }
  }

  const order: RiskLevel[] = ["info", "low", "medium", "high"];
  const level = risks.reduce<RiskLevel>(
    (max, r) => (order.indexOf(r.level) > order.indexOf(max) ? r.level : max), "info");
  return { kind, raw, host, registrable, fields, risks, level };
}
