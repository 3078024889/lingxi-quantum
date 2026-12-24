/** Text-to-speech engine: Kokoro-82M ONNX in the browser (Apache-2.0).
 *  Zero server cost; the q8 model (~86MB) downloads once from the site CDN
 *  mirror under /models/ and is kept in the browser cache afterwards.
 *  System voices (speechSynthesis) are used only for instant preview,
 *  because browsers cannot capture them into a file. */
import { pcmToWav } from "@/lib/tools/autonomous/speech-local";

export type TtsLang = "zh" | "en";
export type TtsVoice = { id: string; lang: TtsLang; gender: "female" | "male"; zh: string; en: string };

export const TTS_VOICES: TtsVoice[] = [
  { id: "zf_xiaoxiao", lang: "zh", gender: "female", zh: "晓晓 · 女声", en: "Xiaoxiao · Female" },
  { id: "zf_xiaoyi", lang: "zh", gender: "female", zh: "小艺 · 女声", en: "Xiaoyi · Female" },
  { id: "zm_yunjian", lang: "zh", gender: "male", zh: "云健 · 男声", en: "Yunjian · Male" },
  { id: "zm_yunxi", lang: "zh", gender: "male", zh: "云希 · 男声", en: "Yunxi · Male" },
  { id: "af_heart", lang: "en", gender: "female", zh: "Heart · 英语女声", en: "Heart · Female" },
  { id: "af_bella", lang: "en", gender: "female", zh: "Bella · 英语女声", en: "Bella · Female" },
  { id: "am_adam", lang: "en", gender: "male", zh: "Adam · 英语男声", en: "Adam · Male" },
  { id: "am_michael", lang: "en", gender: "male", zh: "Michael · 英语男声", en: "Michael · Male" },
];

export const TTS_SAMPLE_RATE = 24000;
export const TTS_MAX_CHARS = 20000;

export type TtsSegment = { text: string; pauseAfterMs: number };

/** Split long text into speakable segments. Pause markers [停顿1秒] /
 *  [pause 1s] / <break time="1s"/> become real silence, never spoken. */
export function splitTtsSegments(input: string, maxLen = 180): TtsSegment[] {
  const normalized = input.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return [];
  const parts = normalized.split(/(\[(?:停顿|pause)\s*([\d.]+)\s*(?:秒|s)?\]|<break\s+time="([\d.]+)s"\s*\/>)/gi);
  const segments: TtsSegment[] = [];
  let pendingPause = 0;
  const push = (text: string) => {
    const clean = text.replace(/\s+/g, " ").trim();
    if (!clean) return;
    if (segments.length && pendingPause > 0) segments[segments.length - 1].pauseAfterMs += pendingPause;
    pendingPause = 0;
    // Sentence-level split, then hard-wrap over-long sentences at commas.
    for (const sentence of clean.split(/(?<=[。！？!?…；;])\s*/)) {
      let rest = sentence.trim();
      while (rest.length > maxLen) {
        const cut = Math.max(rest.lastIndexOf("，", maxLen), rest.lastIndexOf(",", maxLen), rest.lastIndexOf("、", maxLen));
        const at = cut > maxLen * 0.4 ? cut + 1 : maxLen;
        segments.push({ text: rest.slice(0, at).trim(), pauseAfterMs: 120 });
        rest = rest.slice(at).trim();
      }
      if (rest) segments.push({ text: rest, pauseAfterMs: 250 });
    }
  };
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i] ?? "";
    if (/^\[(?:停顿|pause)/i.test(part) || /^<break/i.test(part)) {
      const secs = parseFloat(parts[i + 1] || parts[i + 2] || "1");
      pendingPause += Math.min(10, Math.max(0.1, Number.isFinite(secs) ? secs : 1)) * 1000;
      i += 2;
      continue;
    }
    // Paragraph breaks read as a longer pause.
    part.split(/\n{2,}/).forEach((para, idx, arr) => {
      push(para);
      if (idx < arr.length - 1 && segments.length) segments[segments.length - 1].pauseAfterMs += 450;
    });
  }
  if (segments.length) segments[segments.length - 1].pauseAfterMs = 0;
  return segments.filter((s) => s.text);
}

/** Common Chinese polyphones: warn before synthesis so users can swap in a
 *  homophone or add pinyin context when the reading matters. */
const POLYPHONES: Record<string, string> = {
  行: "háng / xíng", 长: "cháng / zhǎng", 重: "zhòng / chóng", 乐: "lè / yuè",
  发: "fā / fà", 还: "hái / huán", 得: "dé / de / děi", 着: "zhe / zháo / zhuó",
  了: "le / liǎo", 数: "shù / shǔ", 量: "liàng / liáng", 调: "diào / tiáo",
  空: "kōng / kòng", 背: "bēi / bèi", 觉: "jué / jiào", 薄: "báo / bó",
  泊: "bó / pō", 厦: "shà / xià", 冠: "guān / guàn", 扎: "zhā / zhá / zā",
  挣: "zhēng / zhèng", 载: "zài / zǎi", 转: "zhuǎn / zhuàn", 划: "huá / huà",
};
export function polyphoneHints(text: string): { char: string; readings: string; count: number }[] {
  const found = new Map<string, number>();
  for (const ch of text) if (POLYPHONES[ch]) found.set(ch, (found.get(ch) ?? 0) + 1);
  return [...found.entries()].map(([char, count]) => ({ char, readings: POLYPHONES[char], count }));
}

type KokoroInstance = {
  generate: (text: string, opts: { voice: string; speed: number }) =>
    Promise<{ audio: Float32Array; sampling_rate: number }>;
};
let kokoroPromise: Promise<KokoroInstance> | undefined;

export function loadKokoro(onStage?: (stage: string) => void): Promise<KokoroInstance> {
  if (!kokoroPromise) {
    kokoroPromise = (async () => {
      onStage?.("loading-model");
      const { KokoroTTS } = await import("kokoro-js");
      const device = typeof navigator !== "undefined" && "gpu" in navigator ? "webgpu" : "wasm";
      try {
        return await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "q8", device });
      } catch {
        return await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "q8", device: "wasm" });
      }
    })().catch((error) => { kokoroPromise = undefined; throw error; });
  }
  return kokoroPromise;
}

/** Simple pitch shift by resampling (duration changes inversely). */
function pitchShift(samples: Float32Array, semitones: number): Float32Array {
  if (!semitones) return samples;
  const factor = Math.pow(2, semitones / 12);
  const out = new Float32Array(Math.max(1, Math.round(samples.length / factor)));
  for (let i = 0; i < out.length; i++) {
    const pos = i * factor, lo = Math.floor(pos), hi = Math.min(samples.length - 1, lo + 1);
    out[i] = samples[lo] + (samples[hi] - samples[lo]) * (pos - lo);
  }
  return out;
}

export type TtsResult = {
  wav: Blob; segments: TtsSegment[]; durationsMs: number[]; totalMs: number; samples: Float32Array;
};

export async function synthesizeSegments(
  segments: TtsSegment[],
  opts: { voice: string; speed: number; pitch: number },
  onProgress?: (done: number, total: number) => void,
): Promise<TtsResult> {
  if (!segments.length) throw Error("TTS_EMPTY");
  const tts = await loadKokoro();
  const chunks: Float32Array[] = [], durationsMs: number[] = [];
  for (let i = 0; i < segments.length; i++) {
    const { audio, sampling_rate } = await tts.generate(segments[i].text, { voice: opts.voice, speed: opts.speed });
    if (!audio?.length) throw Error("TTS_EMPTY_SEGMENT");
    const rate = sampling_rate || TTS_SAMPLE_RATE;
    const shifted = pitchShift(new Float32Array(audio), opts.pitch);
    chunks.push(shifted);
    durationsMs.push((shifted.length / rate) * 1000);
    const pause = segments[i].pauseAfterMs;
    if (pause > 0) chunks.push(new Float32Array(Math.round((pause / 1000) * rate)));
    onProgress?.(i + 1, segments.length);
  }
  const samples = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
  let offset = 0;
  for (const chunk of chunks) { samples.set(chunk, offset); offset += chunk.length; }
  const totalMs = durationsMs.reduce((a, b) => a + b, 0) + segments.reduce((a, s) => a + s.pauseAfterMs, 0);
  return { wav: pcmToWav(samples, TTS_SAMPLE_RATE), segments, durationsMs, totalMs, samples };
}

function srtTime(ms: number): string {
  const t = Math.max(0, Math.round(ms));
  const h = Math.floor(t / 3600000), m = Math.floor((t % 3600000) / 60000),
    s = Math.floor((t % 60000) / 1000), milli = t % 1000;
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(milli, 3)}`;
}

/** Subtitles timed from the actual synthesized audio, segment by segment. */
export function buildSrt(result: TtsResult): string {
  let cursor = 0;
  return result.segments.map((segment, i) => {
    const start = cursor, end = cursor + result.durationsMs[i];
    cursor = end + segment.pauseAfterMs;
    return `${i + 1}\n${srtTime(start)} --> ${srtTime(end)}\n${segment.text}\n`;
  }).join("\n");
}

/** MP3 encode locally (lamejs, MIT). WAV stays available for lossless use. */
export async function samplesToMp3(samples: Float32Array, rate = TTS_SAMPLE_RATE): Promise<Blob> {
  const lame = await import("lamejs");
  const Mp3Encoder = (lame as { Mp3Encoder?: unknown; default?: { Mp3Encoder: unknown } }).Mp3Encoder
    ?? (lame as { default?: { Mp3Encoder: unknown } }).default?.Mp3Encoder;
  if (!Mp3Encoder) throw Error("TTS_MP3_UNAVAILABLE");
  const encoder = new (Mp3Encoder as new (ch: number, rate: number, kbps: number) => {
    encodeBuffer: (b: Int16Array) => Int8Array; flush: () => Int8Array;
  })(1, rate, 128);
  const parts: BlobPart[] = [], block = 1152;
  for (let i = 0; i < samples.length; i += block) {
    const slice = samples.subarray(i, i + block);
    const pcm = new Int16Array(slice.length);
    slice.forEach((v, j) => { pcm[j] = Math.round(Math.max(-1, Math.min(1, v)) * 32767); });
    const encoded = encoder.encodeBuffer(pcm);
    if (encoded.length) parts.push(new Uint8Array(encoded));
  }
  const tail = encoder.flush();
  if (tail.length) parts.push(new Uint8Array(tail));
  return new Blob(parts, { type: "audio/mpeg" });
}
