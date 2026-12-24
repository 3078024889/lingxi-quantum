/**
 * Unified subtitle model for SRT / WebVTT / ASS / SSA / SBV.
 * Everything runs in the browser; subtitle text never leaves the device.
 */
export type SubtitleFormat = "srt" | "vtt" | "ass" | "sbv" | "txt";
export type SubtitleCue = {
  start: number; // seconds
  end: number; // seconds
  text: string; // may contain \n and inline markup (<i>, {\an8}, ...)
  style?: string; // ASS style name
  settings?: string; // WebVTT cue settings
};
export type ParsedSubtitles = {
  format: SubtitleFormat;
  cues: SubtitleCue[];
  /** Raw ASS header ([Script Info] + styles) preserved for round-trips. */
  assHeader?: string;
};

const MAX_CHARS = 2_000_000;

function clean(raw: string): string {
  if (!raw.trim() || raw.length > MAX_CHARS) throw Error("SUBTITLE_INPUT_INVALID");
  return raw.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
}

/** "00:01:02,500" / "01:02.500" / "0:01:02.50" (ASS centiseconds) -> seconds */
export function parseSubtitleTime(value: string): number {
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$/.exec(value.trim());
  if (!m || Number(m[2]) >= 60 || Number(m[3]) >= 60) throw Error("SUBTITLE_TIME_INVALID");
  const frac = m[4].padEnd(3, "0");
  return Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(frac) / 1000;
}

export function formatSubtitleTime(seconds: number, format: SubtitleFormat): string {
  const totalMs = Math.round(Math.max(0, seconds) * 1000);
  const h = Math.floor(totalMs / 3600000);
  const m = Math.floor(totalMs / 60000) % 60;
  const s = Math.floor(totalMs / 1000) % 60;
  const ms = totalMs % 1000;
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  if (format === "ass") return `${h}:${pad(m)}:${pad(s)}.${pad(Math.floor(ms / 10))}`;
  if (format === "sbv") return `${h}:${pad(m)}:${pad(s)}.${pad(ms, 3)}`;
  return `${pad(h)}:${pad(m)}:${pad(s)}${format === "vtt" ? "." : ","}${pad(ms, 3)}`;
}

export function detectSubtitleFormat(raw: string, filename = ""): SubtitleFormat {
  const ext = filename.toLowerCase().split(".").pop() || "";
  const head = raw.replace(/^﻿/, "").slice(0, 4096);
  if (/\[Script Info\]|\[V4\+? Styles\]|\[Events\]/i.test(head)) return "ass";
  if (/^WEBVTT(\s|$)/m.test(head)) return "vtt";
  if (/^\d+:\d{2}:\d{2}\.\d{3},\d+:\d{2}:\d{2}\.\d{3}/m.test(head)) return "sbv";
  if (ext === "ass" || ext === "ssa") return "ass";
  if (ext === "vtt") return "vtt";
  if (ext === "sbv") return "sbv";
  return "srt";
}

function parseSrtVtt(text: string): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  for (let block of text.trim().split(/\n[ \t]*\n/)) {
    if (/^WEBVTT([ \t].*)?(\n|$)/.test(block)) {
      block = block.replace(/^WEBVTT[^\n]*(\n|$)/, "").trim();
      if (!block) continue;
    }
    if (/^(NOTE([ \t\n]|$)|STYLE(\n|$)|REGION(\n|$))/.test(block)) continue;
    const lines = block.split("\n");
    const at = lines.findIndex((line) => line.includes("-->"));
    if (at < 0 || at > 1) throw Error("SUBTITLE_FORMAT_INVALID");
    const m = /^\s*(\S+)\s+-->\s+(\S+)(.*)$/.exec(lines[at]);
    if (!m) throw Error("SUBTITLE_FORMAT_INVALID");
    const start = parseSubtitleTime(m[1]);
    const end = parseSubtitleTime(m[2]);
    const body = lines.slice(at + 1).join("\n").trim();
    if (end < start || !body) throw Error("SUBTITLE_FORMAT_INVALID");
    cues.push({ start, end, text: body, settings: m[3].trim() || undefined });
  }
  if (!cues.length) throw Error("SUBTITLE_FORMAT_INVALID");
  return cues;
}

function parseSbv(text: string): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  for (const block of text.trim().split(/\n[ \t]*\n/)) {
    const lines = block.split("\n");
    const m = /^\s*(\S+),(\S+)\s*$/.exec(lines[0]);
    if (!m) throw Error("SUBTITLE_FORMAT_INVALID");
    const start = parseSubtitleTime(m[1]);
    const end = parseSubtitleTime(m[2]);
    const body = lines.slice(1).join("\n").trim();
    if (end < start || !body) throw Error("SUBTITLE_FORMAT_INVALID");
    cues.push({ start, end, text: body });
  }
  if (!cues.length) throw Error("SUBTITLE_FORMAT_INVALID");
  return cues;
}

function parseAss(text: string): ParsedSubtitles {
  const lines = text.split("\n");
  let section = "";
  let fields: string[] = [];
  const header: string[] = [];
  const cues: SubtitleCue[] = [];
  for (const line of lines) {
    const sec = /^\[(.+)\]\s*$/.exec(line.trim());
    if (sec) {
      section = sec[1].toLowerCase();
      if (section !== "events") header.push(line);
      continue;
    }
    if (section !== "events") {
      header.push(line);
      continue;
    }
    if (/^Format:/i.test(line)) {
      fields = line.slice(line.indexOf(":") + 1).split(",").map((f) => f.trim().toLowerCase());
      continue;
    }
    const dlg = /^Dialogue:\s*(.*)$/i.exec(line);
    if (!dlg) continue;
    if (!fields.length) fields = ["layer", "start", "end", "style", "name", "marginl", "marginr", "marginv", "effect", "text"];
    // Text is the last field and may itself contain commas.
    const parts = dlg[1].split(",");
    const values: Record<string, string> = {};
    fields.forEach((field, i) => {
      values[field] = i === fields.length - 1 ? parts.slice(i).join(",") : (parts[i] ?? "");
    });
    const start = parseSubtitleTime(values.start || "");
    const end = parseSubtitleTime(values.end || "");
    const body = (values.text || "").replace(/\\N/g, "\n").replace(/\\n/g, "\n").replace(/\\h/g, " ").trim();
    if (end < start || !body) continue;
    cues.push({ start, end, text: body, style: values.style?.trim() || undefined });
  }
  if (!cues.length) throw Error("SUBTITLE_FORMAT_INVALID");
  const assHeader = header.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return { format: "ass", cues, assHeader: assHeader || undefined };
}

export function parseSubtitles(raw: string, filename = ""): ParsedSubtitles {
  const text = clean(raw);
  const format = detectSubtitleFormat(text, filename);
  if (format === "ass") return parseAss(text);
  if (format === "sbv") return { format, cues: parseSbv(text) };
  return { format, cues: parseSrtVtt(text) };
}

const DEFAULT_ASS_HEADER = `[Script Info]
Title: LingxiField subtitles
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,54,&H00FFFFFF,&H0000FFFF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,2.5,0.8,2,40,40,48,1
Style: Top,Arial,44,&H00C8E6FF,&H0000FFFF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,2.5,0.8,8,40,40,40,1`;

export function serializeSubtitles(
  cues: SubtitleCue[],
  format: SubtitleFormat,
  options: { assHeader?: string } = {},
): string {
  const sorted = [...cues].sort((a, b) => a.start - b.start || a.end - b.end);
  if (format === "txt") return sorted.map((c) => c.text).join("\n") + "\n";
  if (format === "srt") {
    return sorted.map((c, i) => `${i + 1}\n${formatSubtitleTime(c.start, "srt")} --> ${formatSubtitleTime(c.end, "srt")}\n${c.text}`).join("\n\n") + "\n";
  }
  if (format === "vtt") {
    return "WEBVTT\n\n" + sorted.map((c) => `${formatSubtitleTime(c.start, "vtt")} --> ${formatSubtitleTime(c.end, "vtt")}${c.settings ? " " + c.settings : ""}\n${c.text}`).join("\n\n") + "\n";
  }
  if (format === "sbv") {
    return sorted.map((c) => `${formatSubtitleTime(c.start, "sbv")},${formatSubtitleTime(c.end, "sbv")}\n${c.text}`).join("\n\n") + "\n";
  }
  const header = options.assHeader?.trim() || DEFAULT_ASS_HEADER;
  const events = sorted.map((c) =>
    `Dialogue: 0,${formatSubtitleTime(c.start, "ass")},${formatSubtitleTime(c.end, "ass")},${c.style || "Default"},,0,0,0,,${c.text.replace(/\n/g, "\\N")}`,
  );
  return `${header}\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n${events.join("\n")}\n`;
}

/**
 * Merge original + translated cues (same timeline) into bilingual cues.
 * order "translated-first": translation on the first line, original below.
 */
export function bilingualCues(
  original: SubtitleCue[],
  translated: SubtitleCue[],
  order: "translated-first" | "original-first" = "translated-first",
): SubtitleCue[] {
  if (original.length !== translated.length) throw Error("SUBTITLE_CUE_COUNT_MISMATCH");
  return original.map((cue, i) => {
    const other = translated[i].text.trim();
    const mine = cue.text.trim();
    const text = !other || other === mine
      ? mine
      : order === "translated-first" ? `${other}\n${mine}` : `${mine}\n${other}`;
    return { ...cue, text };
  });
}

export type TimingOptions = {
  shiftMs?: number;
  scale?: number;
  fromFps?: number;
  toFps?: number;
  trimLines?: boolean;
};

/** Global shift / scale / frame-rate conversion (e.g. 23.976 -> 25). */
export function transformTiming(cues: SubtitleCue[], options: TimingOptions): SubtitleCue[] {
  const { shiftMs = 0, scale = 1, fromFps = 0, toFps = 0, trimLines = false } = options;
  if (![shiftMs, scale, fromFps, toFps].every(Number.isFinite) || scale < 0.1 || scale > 10
    || fromFps < 0 || toFps < 0 || Boolean(fromFps) !== Boolean(toFps)) {
    throw Error("SUBTITLE_OPTIONS_INVALID");
  }
  const factor = scale * (fromFps && toFps ? fromFps / toFps : 1);
  return cues.map((cue) => {
    const start = Math.max(0, cue.start * factor + shiftMs / 1000);
    const end = Math.max(start, cue.end * factor + shiftMs / 1000);
    const text = trimLines
      ? cue.text.split("\n").map((l) => l.trim()).filter(Boolean).join("\n")
      : cue.text;
    return { ...cue, start, end, text };
  });
}

/** Inline markup that must survive translation untouched. */
export const subtitleMarkupPattern = /(<\/?[A-Za-z][^>]*>|<\d{2}:[^>]*>|\{\\[^}]+\}|&(?:#[0-9]+|#x[0-9a-f]+|[a-z]+);)/gi;

export function stripSubtitleMarkup(text: string): string {
  return text.replace(subtitleMarkupPattern, "");
}
