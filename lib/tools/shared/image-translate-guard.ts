"use client";

/**
 * Protection layer for image translation.
 *
 * Small on-device translation models mangle things that must never change:
 * money (¥12,345.67), phone numbers, dates/times (上午10点 -> "10 p.m."),
 * URLs, emails and street numbers (世纪大道100号 -> "100th Avenue").
 * Strategy: detect those spans in the OCR line, replace each with a neutral
 * placeholder token before translation, then restore the original span
 * verbatim afterwards. Time-of-day words are converted deterministically
 * (上午/下午/中午/凌晨/晚上 + hour -> a.m./p.m. form per target language)
 * instead of being left to the model.
 */

export type ProtectedSpan = { placeholder: string; original: string; kind: string };

const PLACEHOLDER = (i: number) => `⟦${i}⟧`;
// Some models drop or respell unusual brackets; accept variants on restore.
const PLACEHOLDER_RE = /[⟦\[【]\s*(\d+)\s*[⟧\]】]/g;

type Rule = { kind: string; re: RegExp };

// Order matters: longest/most specific first so a phone number is not
// partially eaten by the generic number rule.
const RULES: Rule[] = [
  { kind: "url", re: /(?:https?:\/\/|www\.)[^\s，。；、）】]+/gi },
  { kind: "email", re: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g },
  // Money with currency symbol/code, thousand separators and decimals.
  { kind: "money", re: /[¥￥$€£]\s?\d[\d,]*(?:\.\d+)?|\d[\d,]*(?:\.\d+)?\s?(?:元|美元|欧元|英镑|日元|USD|CNY|EUR|GBP|JPY)/g },
  // Chinese mobile / landline with separators, and long digit runs (IDs, cards).
  { kind: "phone", re: /(?:\+?86[-\s]?)?1[3-9]\d[-\s]?\d{4}[-\s]?\d{4}|\d{3,4}-\d{7,8}|\d{11,19}/g },
  // Dates: 2026年12月25日 / 2026-12-25 / 12/25/2026
  { kind: "date", re: /\d{4}\s?年\s?\d{1,2}\s?月\s?\d{1,2}\s?日|\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4}/g },
  // Clock times with optional seconds / am-pm already present.
  { kind: "time", re: /\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AaPp]\.?[Mm]\.?)?/g },
  // Street numbers: 100号 / 100弄 / 100室 / No.100 — keep the number glued to
  // its unit so models cannot turn it into an ordinal ("100th").
  { kind: "address-number", re: /\d+\s?(?:号|弄|室|栋|幢|单元|楼|层|巷|里)/g },
  // Percentages, measurements and plain numbers with decimals/separators.
  { kind: "number", re: /\d[\d,]*(?:\.\d+)?\s?(?:%|％|kg|g|km|m|cm|mm|ml|L|°C|℃)?/g },
];

/**
 * Deterministic time-of-day conversion. Returns the rewritten line plus the
 * protected spans it produced (the converted time is itself protected so the
 * model cannot flip a.m./p.m. back).
 * zh 上午10点 -> "10:00 a.m." (en) etc. For non-Latin targets we keep the
 * 24h clock, which is unambiguous everywhere.
 */
const DAYPART: Array<{ re: RegExp; pm: boolean | null }> = [
  { re: /凌晨|清晨|早上|上午/, pm: false },
  { re: /中午/, pm: null }, // 12点= noon, 1点=13:00 handled below
  { re: /下午|傍晚|晚上|夜里|夜间/, pm: true },
];

function convertDaypart(text: string, target: string, spans: ProtectedSpan[]): string {
  return text.replace(
    /(凌晨|清晨|早上|上午|中午|下午|傍晚|晚上|夜里|夜间)\s?(\d{1,2})(?:\s?点\s?半|\s?[:：点]\s?(\d{1,2})\s?分?|\s?点)?/g,
    (whole, word: string, hRaw: string, mRaw?: string) => {
      let h = parseInt(hRaw, 10);
      const m = whole.includes("半") ? 30 : mRaw ? parseInt(mRaw, 10) : 0;
      if (h > 24 || m > 59) return whole;
      const rule = DAYPART.find(d => d.re.test(word));
      let pm = rule?.pm ?? false;
      if (word === "中午") pm = h >= 11; // 中午12点 noon, 中午1点 13:00
      if (pm && h < 12) h += 12;
      if (!pm && h === 12 && word !== "中午") h = 0; // 上午12点 = 00:00
      const mm = String(m).padStart(2, "0");
      let rendered: string;
      if (target === "en" || target === "es" || target === "pt") {
        const h12 = h % 12 === 0 ? 12 : h % 12;
        rendered = `${h12}:${mm} ${h >= 12 ? "p.m." : "a.m."}`;
      } else if (target === "zh") {
        rendered = whole; // translating into Chinese: keep original wording
      } else {
        rendered = `${String(h).padStart(2, "0")}:${mm}`;
      }
      if (rendered === whole) return whole;
      const placeholder = PLACEHOLDER(spans.length);
      spans.push({ placeholder, original: rendered, kind: "daypart-time" });
      return ` ${placeholder} `;
    },
  );
}

/** Replace protected spans with placeholders. Returns text safe to translate. */
export function protectLine(text: string, target: string): { text: string; spans: ProtectedSpan[] } {
  const spans: ProtectedSpan[] = [];
  let out = convertDaypart(text, target, spans);
  for (const rule of RULES) {
    out = out.replace(rule.re, (match) => {
      // Bare single digits inside words are fine for the model; still protect
      // multi-char numbers and anything with separators/units.
      if (rule.kind === "number" && /^\d$/.test(match.trim())) return match;
      const placeholder = PLACEHOLDER(spans.length);
      spans.push({ placeholder, original: match.trim(), kind: rule.kind });
      return ` ${placeholder} `;
    });
  }
  return { text: out.replace(/[ \t]{2,}/g, " ").trim(), spans };
}

/** Restore protected spans verbatim; report any placeholder the model ate. */
export function restoreLine(translated: string, spans: ProtectedSpan[]): { text: string; missing: ProtectedSpan[] } {
  const seen = new Set<number>();
  let out = translated.replace(PLACEHOLDER_RE, (whole, idx: string) => {
    const span = spans[parseInt(idx, 10)];
    if (!span) return whole;
    seen.add(parseInt(idx, 10));
    return span.original;
  });
  const missing = spans.filter((_, i) => !seen.has(i));
  // Never silently drop a protected value: append anything the model lost so
  // the user sees it and can fix the line in the editor.
  if (missing.length) out = `${out.trim()} ${missing.map(s => s.original).join(" ")}`.trim();
  out = out.replace(/\s+([，。；：！？,.!?;:%)）】])/g, "$1").replace(/([（【(])\s+/g, "$1");
  return { text: out.replace(/[ \t]{2,}/g, " ").trim(), missing };
}

/** A line is worth flagging when OCR confidence is low or it looks garbled. */
export function lineNeedsReview(text: string, confidence: number): boolean {
  if (confidence > 0 && confidence < 70) return true;
  const chars = Array.from(text.replace(/\s/g, ""));
  if (!chars.length) return true;
  const junk = chars.filter(ch => /[�□■◆◇○●△▲▽▼※¤§¨¯´¸ˇ˘˙˚˛˜˝]/.test(ch)).length;
  return junk / chars.length > 0.15;
}
