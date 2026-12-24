import {
  parseSubtitles, serializeSubtitles, transformTiming,
  type SubtitleCue,
} from "./subtitle-formats";

export type { SubtitleCue };

/** Parse SRT / VTT / ASS / SSA / SBV into cues (empty input -> []). */
export function parseSubtitleWorkspace(raw: string): SubtitleCue[] {
  if (!raw.trim()) return [];
  return parseSubtitles(raw).cues;
}

export function parseReviewedSpeech(raw: string, duration: number) {
  const cues = parseSubtitleWorkspace(raw);
  if (!Number.isFinite(duration) || duration <= 0 || !cues.length
    || cues.some((cue, index) => cue.end <= cue.start || cue.start >= duration
      || cue.end > duration + 0.05 || cue.text.includes("�") || /[<>]/.test(cue.text)
      || (index > 0 && cue.start < cues[index - 1].start))) {
    throw Error("INVALID_SUBTITLE");
  }
  return cues.map(({ start, end, text }) => ({ start, end: Math.min(end, duration), text: text.trim() }));
}

export function buildSubtitleWorkspace(
  raw: string,
  options: { shift: number; scale: number; fromFps: number; toFps: number; trimLines: boolean },
) {
  const parsed = parseSubtitles(raw);
  if (!parsed.cues.length) throw Error("INVALID_SUBTITLE");
  const moved = transformTiming(parsed.cues, {
    shiftMs: options.shift,
    scale: options.scale,
    fromFps: options.fromFps,
    toFps: options.toFps,
    trimLines: options.trimLines,
  });
  return {
    srt: serializeSubtitles(moved, "srt"),
    vtt: serializeSubtitles(moved, "vtt"),
    ass: serializeSubtitles(moved, "ass", { assHeader: parsed.assHeader }),
    sbv: serializeSubtitles(moved, "sbv"),
    txt: serializeSubtitles(moved, "txt"),
    count: moved.length,
    format: parsed.format,
  };
}
