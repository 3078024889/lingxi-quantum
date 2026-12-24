import {
  parseSubtitles, serializeSubtitles, subtitleMarkupPattern,
  type SubtitleCue, type SubtitleFormat,
} from "../shared/subtitle-formats";
import { createLocalTranslator, translateWithGlossary } from "./translation-local";

export type GlossaryTerm = { source: string; target: string };
export type SubtitleTranslateOptions = {
  glossary?: GlossaryTerm[];
  onProgress?: (completed: number, total: number) => void;
};

/**
 * Numbers, money, dates, times, phone-like strings and URLs must come back
 * byte-for-byte. Small local models happily rewrite 12,345.67 or 10:00 a.m.,
 * so they are swapped for placeholders before translation and restored after.
 */
const PROTECTED = /((?:https?:\/\/|www\.)[^\s<>{}]+|[\w.+-]+@[\w-]+\.[\w.]+|\d{3,4}-\d{3,4}-\d{4}|[¥$€£]\s?\d[\d,]*(?:\.\d+)?|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AaPp]\.?[Mm]\.?)?|\d[\d,]*(?:\.\d+)?\s?%|\d[\d,]*(?:\.\d+)?)/g;

export function protectNumbers(text: string): { text: string; restore: (out: string) => string } {
  const saved: string[] = [];
  const masked = text.replace(PROTECTED, (match) => {
    saved.push(match);
    return `⟦${saved.length - 1}⟧`;
  });
  return {
    text: masked,
    restore: (out) => {
      let result = out.replace(/⟦\s*(\d+)\s*⟧/g, (_, i) => saved[Number(i)] ?? _);
      // Model swallowed a placeholder: append the missing values rather than
      // silently dropping a price, date or phone number.
      saved.forEach((value, i) => {
        if (!result.includes(value) && !new RegExp(`⟦\\s*${i}\\s*⟧`).test(out)) {
          result = `${result.trim()} ${value}`.trim();
        }
      });
      return result;
    },
  };
}

async function translateCueText(
  translator: { translate(text: string): Promise<string> },
  text: string,
  glossary: GlossaryTerm[],
  cache: Map<string, string>,
  signal?: AbortSignal,
): Promise<string> {
  const parts = text.split(subtitleMarkupPattern);
  for (let part = 0; part < parts.length; part += 2) {
    signal?.throwIfAborted();
    const source = parts[part].trim();
    if (!/[\p{L}]/u.test(source)) continue;
    let result = cache.get(source);
    if (result === undefined) {
      const { text: masked, restore } = protectNumbers(source);
      result = restore(await translateWithGlossary(translator, masked, glossary));
      signal?.throwIfAborted();
      if (!result.trim() || result.includes("�")) throw Error("SUBTITLE_TRANSLATION_INCOMPLETE");
      cache.set(source, result);
    }
    parts[part] = parts[part].replace(source, () => result);
  }
  return parts.join("");
}

/** Translate cues in place on the same timeline. Markup and numbers survive. */
export async function translateSubtitleCues(
  cues: SubtitleCue[],
  targetLanguage: string,
  sourceLanguage = "auto",
  signal?: AbortSignal,
  options: SubtitleTranslateOptions = {},
): Promise<SubtitleCue[]> {
  signal?.throwIfAborted();
  const sample = cues.map((c) => c.text).join(" ").slice(0, 4000);
  const translator = await createLocalTranslator(sourceLanguage, targetLanguage, sample, { signal });
  try {
    const cache = new Map<string, string>();
    const out: SubtitleCue[] = [];
    for (const cue of cues) {
      signal?.throwIfAborted();
      out.push({
        ...cue,
        text: await translateCueText(translator, cue.text, options.glossary || [], cache, signal),
      });
      options.onProgress?.(out.length, cues.length);
    }
    return out;
  } finally {
    translator.destroy?.();
  }
}

/**
 * Back-compatible whole-file translation. Input may be SRT/VTT/ASS/SSA/SBV;
 * output keeps the input format unless `outputFormat` is given.
 */
export async function translateSubtitleLocal(
  text: string,
  targetLanguage: string,
  sourceLanguage = "auto",
  signal?: AbortSignal,
  options: SubtitleTranslateOptions & { filename?: string; outputFormat?: SubtitleFormat } = {},
): Promise<string> {
  const parsed = parseSubtitles(text, options.filename || "");
  const translated = await translateSubtitleCues(
    parsed.cues, targetLanguage, sourceLanguage, signal, options,
  );
  return serializeSubtitles(translated, options.outputFormat || parsed.format, {
    assHeader: parsed.assHeader,
  });
}
