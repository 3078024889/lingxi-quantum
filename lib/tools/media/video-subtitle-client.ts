"use client";
import { fetchFile } from "@ffmpeg/util";
import { createFfmpegRuntime } from "@/lib/tools/media/runtime";
import { PRESERVE_VIDEO_FRAME_TIMING } from "./video-frame-timing";
import type { SubtitleStyle } from "./subtitle-style";
import type { SubtitleCue } from "@/lib/tools/shared/subtitle-formats";
import { stripSubtitleMarkup } from "@/lib/tools/shared/subtitle-formats";

/**
 * Burn-in without libass/font files: each cue is rendered by canvas with the
 * device's own fonts (CJK included) into a transparent full-frame PNG, then
 * composited with ffmpeg overlay. Preview uses the same style values, so
 * what the user sees is what gets burned. All local, zero server cost.
 */
export const MAX_BURN_CUES = 300;

export function renderCuePng(cue: SubtitleCue, style: SubtitleStyle, width: number, height: number): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const lines = stripSubtitleMarkup(cue.text).split("\n").map((s) => s.trim()).filter(Boolean);
  if (!lines.length) return new Promise((res) => canvas.toBlob((b) => res(b!), "image/png"));
  const main = Math.max(16, Math.round(height * style.fontScale));
  const sub = Math.max(12, Math.round(main * 0.72));
  const font = (px: number) => `${style.bold ? "700 " : ""}${px}px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",Arial,sans-serif`;
  const sizes = lines.map((_, i) => (i === 0 ? main : sub));
  const widths = lines.map((l, i) => { ctx.font = font(sizes[i]); return ctx.measureText(l).width; });
  const lineH = sizes.map((s) => Math.round(s * 1.32));
  const blockH = lineH.reduce((a, b) => a + b, 0);
  const padX = Math.round(main * 0.45), padY = Math.round(main * 0.28);
  const blockW = Math.min(width - 16, Math.max(...widths) + padX * 2);
  const margin = Math.round((height * style.safeMargin) / 100);
  const top = style.position === "top" ? margin
    : style.position === "center" ? Math.round((height - blockH) / 2)
    : height - margin - blockH - padY * 2;
  const left = Math.round((width - blockW) / 2);
  if (style.barOpacity > 0) {
    ctx.fillStyle = style.barColor;
    ctx.globalAlpha = style.barOpacity;
    const r = Math.round(main * 0.32);
    ctx.beginPath();
    ctx.roundRect(left, top, blockW, blockH + padY * 2, r);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  let y = top + padY;
  lines.forEach((line, i) => {
    ctx.font = font(sizes[i]);
    if (style.outline > 0) {
      ctx.lineWidth = Math.max(2, (style.outline * height) / 1080);
      ctx.strokeStyle = style.outlineColor;
      ctx.lineJoin = "round";
      ctx.strokeText(line, width / 2, y);
    }
    ctx.fillStyle = i === 0 ? style.color : style.secondaryColor;
    ctx.fillText(line, width / 2, y);
    y += lineH[i];
  });
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("CUE_RENDER_FAILED"))), "image/png"));
}

function copyBytes(data: Uint8Array | string) {
  const b = data instanceof Uint8Array ? data : new TextEncoder().encode(String(data));
  const c = new Uint8Array(b.length); c.set(b); return c;
}

export async function burnSubtitles(input: {
  video: File;
  cues: SubtitleCue[];
  style: SubtitleStyle;
  width: number;
  height: number;
  onProgress?: (p: number, stage: string) => void;
}): Promise<Blob> {
  const cues = input.cues.filter((c) => c.text.trim() && c.end > c.start);
  if (!cues.length) throw new Error("NO_CUES");
  if (cues.length > MAX_BURN_CUES) throw new Error("TOO_MANY_CUES");
  // Cap overlay resolution; ffmpeg scales the chain back to source size.
  const scale = Math.min(1, 1600 / Math.max(input.width, 1));
  const w = Math.max(320, Math.round(input.width * scale / 2) * 2);
  const h = Math.max(240, Math.round(input.height * scale / 2) * 2);
  const ff = await createFfmpegRuntime((p) => input.onProgress?.(0.25 + p * 0.75, "正在把字幕烧录进画面…"));
  try {
    const ext = input.video.name.split(".").pop() || "mp4";
    await ff.writeFile(`video.${ext}`, await fetchFile(input.video));
    const seen = new Map<string, string>();
    const names: string[] = [];
    for (let i = 0; i < cues.length; i++) {
      const key = cues[i].text;
      let name = seen.get(key);
      if (!name) {
        name = `cue-${seen.size}.png`;
        seen.set(key, name);
        await ff.writeFile(name, await fetchFile(await renderCuePng(cues[i], input.style, w, h)));
      }
      names.push(name);
      input.onProgress?.((i / cues.length) * 0.25, `正在绘制字幕 ${i + 1}/${cues.length}…`);
    }
    const unique = [...seen.values()];
    const args: string[] = ["-i", `video.${ext}`];
    unique.forEach((n) => args.push("-i", n));
    const idx = new Map(unique.map((n, i) => [n, i + 1]));
    let graph = `[0:v]scale=${w}:${h}[v0]`;
    cues.forEach((cue, i) => {
      graph += `;[v${i}][${idx.get(names[i])}:v]overlay=0:0:enable='between(t,${cue.start.toFixed(3)},${cue.end.toFixed(3)})'[v${i + 1}]`;
    });
    args.push(
      "-filter_complex", graph,
      "-map", `[v${cues.length}]`, "-map", "0:a?",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", ...PRESERVE_VIDEO_FRAME_TIMING,
      "-c:a", "aac", "-b:a", "160k",
      "-movflags", "+faststart", "burned.mp4",
    );
    const code = await ff.exec(args);
    if (code !== 0) throw new Error(`BURN_FAILED_${code}`);
    const data = copyBytes(await ff.readFile("burned.mp4"));
    if (!data.length) throw new Error("BURN_OUTPUT_EMPTY");
    return new Blob([data.buffer], { type: "video/mp4" });
  } finally { try { ff.terminate(); } catch {} }
}
