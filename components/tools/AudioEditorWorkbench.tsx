"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { fetchFile } from "@ffmpeg/util";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import ToolUiText, { useToolUiCopy } from "@/components/tools/ToolUiText";
import { createFfmpegRuntime } from "@/lib/tools/media/runtime";
import { localMediaDuration } from "@/lib/tools/autonomous/transcribe-local";
import type { ToolResultFile } from "@/lib/tools/types";
import {
  BITRATE_OPTIONS, DEFAULT_EDIT, FORMAT_SPECS, buildConvertArgs, buildEditArgs,
  formatTime, outputNameFor, type AudioFormat, type EditOptions, type Segment,
} from "@/lib/tools/audio-editor/filters";

type Mode = "edit" | "batch";

function copyBytes(data: Uint8Array | string) {
  const bytes = data instanceof Uint8Array ? data : new TextEncoder().encode(String(data));
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy;
}

/** 解码取波形峰值（最多 240 柱）；解码失败返回空数组，仍可用数字输入裁剪。 */
async function waveformPeaks(file: File, bars = 240): Promise<number[]> {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
    const channel = decoded.getChannelData(0);
    const per = Math.max(1, Math.floor(channel.length / bars));
    const peaks: number[] = [];
    for (let i = 0; i < bars; i++) {
      let max = 0;
      for (let j = i * per; j < Math.min(channel.length, (i + 1) * per); j += 16) {
        max = Math.max(max, Math.abs(channel[j]));
      }
      peaks.push(max);
    }
    void ctx.close();
    return peaks;
  } catch {
    return [];
  }
}

export default function AudioEditorWorkbench() {
  const copy = useToolUiCopy();
  const [files, setFiles] = useState<File[]>([]);
  const [mode, setMode] = useState<Mode>("edit");
  const [active, setActive] = useState(0);
  const [durations, setDurations] = useState<number[]>([]);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [sel, setSel] = useState<{ start: number; end: number } | null>(null);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [opts, setOpts] = useState<EditOptions>(DEFAULT_EDIT);
  const [format, setFormat] = useState<AudioFormat>("mp3");
  const [bitrate, setBitrate] = useState(192);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [results, setResults] = useState<ToolResultFile[]>([]);
  const [preview, setPreview] = useState<{ before: string; after: string } | null>(null);
  const [abSide, setAbSide] = useState<"before" | "after">("after");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  const duration = durations[active] || 0;
  const set = (patch: Partial<EditOptions>) => setOpts((o) => ({ ...o, ...patch }));

  useEffect(() => {
    let live = true;
    void (async () => {
      const next: number[] = [];
      for (const f of files) next.push(await localMediaDuration(f).catch(() => 0));
      if (live) setDurations(next);
    })();
    return () => { live = false; };
  }, [files]);

  useEffect(() => {
    let live = true;
    setSel(null);
    if (files[active]) void waveformPeaks(files[active]).then((p) => { if (live) setPeaks(p); });
    else setPeaks([]);
    return () => { live = false; };
  }, [files, active]);

  useEffect(() => () => {
    if (preview) { URL.revokeObjectURL(preview.before); URL.revokeObjectURL(preview.after); }
  }, [preview]);

  // 波形绘制：选区高亮
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !peaks.length) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = 96;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const g = canvas.getContext("2d");
    if (!g) return;
    g.scale(dpr, dpr);
    const barW = w / peaks.length;
    peaks.forEach((peak, i) => {
      const t = duration ? (i / peaks.length) * duration : 0;
      const inSel = sel && t >= sel.start && t <= sel.end;
      g.fillStyle = inSel ? "#0ea5e9" : "rgba(120,130,150,.55)";
      const bh = Math.max(2, peak * (h - 8));
      g.fillRect(i * barW, (h - bh) / 2, Math.max(1, barW - 1), bh);
    });
  }, [peaks, sel, duration]);

  const posToTime = (clientX: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || !duration) return 0;
    return Math.min(duration, Math.max(0, ((clientX - rect.left) / rect.width) * duration));
  };

  const effectiveSegments: Segment[] = useMemo(() => {
    if (segments.length) return segments;
    if (sel && sel.end - sel.start > 0.05) return [{ fileIndex: active, start: sel.start, end: sel.end }];
    return files.map((_, i) => ({ fileIndex: i, start: 0, end: 0 }));
  }, [segments, sel, active, files]);

  const totalOut = useMemo(() => {
    const raw = effectiveSegments.reduce((sum, s) => {
      const d = durations[s.fileIndex] || 0;
      return sum + Math.max(0, (s.end > s.start ? s.end : d) - s.start);
    }, 0);
    return raw / opts.speed;
  }, [effectiveSegments, durations, opts.speed]);

  async function runFfmpeg(args: string[], inputs: File[], outputName: string): Promise<Blob> {
    const ffmpeg = await createFfmpegRuntime((p) => setStage(`${Math.round(p * 100)}%`));
    try {
      for (let i = 0; i < inputs.length; i++) {
        const ext = inputs[i].name.split(".").pop() || "bin";
        await ffmpeg.writeFile(`in-${i}.${ext}`, await fetchFile(inputs[i]));
      }
      const code = await ffmpeg.exec(args);
      if (code !== 0) throw new Error(`AUDIO_EDITOR_${code}`);
      const data = copyBytes(await ffmpeg.readFile(outputName));
      return new Blob([data.buffer], { type: FORMAT_SPECS[format].mime });
    } finally {
      try { ffmpeg.terminate(); } catch { /* noop */ }
    }
  }

  const inputNames = () => files.map((f, i) => `in-${i}.${f.name.split(".").pop() || "bin"}`);

  async function previewAB() {
    if (!files.length || busy) return;
    setBusy(true); setError("");
    try {
      const out = `preview.${FORMAT_SPECS[format].ext}`;
      const segs = effectiveSegments.slice(0, 1).map((s) => ({
        ...s, end: Math.min(s.end > s.start ? s.end : s.start + 30, s.start + 30),
      }));
      const blob = await runFfmpeg(
        buildEditArgs(inputNames(), segs, { ...opts, totalDuration: 30 }, format, bitrate, out),
        files, out,
      );
      setPreview({ before: URL.createObjectURL(files[active]), after: URL.createObjectURL(blob) });
      setAbSide("after");
    } catch {
      setError(copy("处理失败，请换一个文件重试，或降低降噪强度。"));
    } finally { setBusy(false); setStage(""); }
  }

  async function run() {
    if (!files.length || busy) return;
    setBusy(true); setError(""); setResults([]);
    try {
      const output: ToolResultFile[] = [];
      if (mode === "batch") {
        for (let i = 0; i < files.length; i++) {
          setStage(`${i + 1}/${files.length}`);
          const out = `out-${i}.${FORMAT_SPECS[format].ext}`;
          const blob = await runFfmpeg(
            buildConvertArgs(inputNames()[i].replace(`in-${i}`, "in-0"), opts, format, bitrate, out),
            [files[i]], out,
          );
          output.push({ name: outputNameFor(files[i].name, format, ""), blob, mime: FORMAT_SPECS[format].mime, size: blob.size });
        }
      } else {
        const out = `edited.${FORMAT_SPECS[format].ext}`;
        const blob = await runFfmpeg(
          buildEditArgs(inputNames(), effectiveSegments, { ...opts, totalDuration: totalOut }, format, bitrate, out),
          files, out,
        );
        output.push({
          name: outputNameFor(files[0].name, format), blob,
          mime: FORMAT_SPECS[format].mime, size: blob.size,
        });
      }
      setResults(output);
    } catch {
      setError(copy("处理失败，请确认文件完整后重试；大文件建议先裁剪再处理。"));
    } finally { setBusy(false); setStage(""); }
  }

  const slider = (
    label: string, value: number, min: number, max: number, step: number,
    onChange: (v: number) => void, display: string,
  ) => (
    <label className="block text-sm">
      <span className="mb-1 flex justify-between">
        <ToolUiText text={label} /><span className="text-[var(--lx-muted)]">{display}</span>
      </span>
      <input type="range" className="w-full" min={min} max={max} step={step} value={value}
        disabled={busy} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );

  return (
    <div className="space-y-4">
      <p className="rounded-xl border border-[var(--lx-line)] p-3 text-sm leading-6">
        <ToolUiText text="免费规则：每个工具每账户每 IP 免费 1 次（管理员每天每工具 10 次）；超出后开通全场工具包更划算，7 天 29 元 / 30 天 99 元，100+ 工具随便用。音频只在你的浏览器里剪辑转换，不上传服务器。支持 MP3、WAV、M4A、FLAC、OGG 等，单文件上限 500MB，最多 20 个。" />
      </p>

      <FileDropzone accept="audio/*,video/*" multiple append maxFiles={20} maxSizeMB={500}
        files={files} disabled={busy} kind="media"
        onChange={(next) => { setFiles(next); setSegments([]); setResults([]); setActive(0); }} />

      {!!files.length && (
        <>
          <div className="flex flex-wrap gap-2">
            {([["edit", "剪辑拼接"], ["batch", "批量转换格式"]] as const).map(([v, label]) => (
              <button key={v} type="button" disabled={busy} onClick={() => setMode(v)}
                className={`rounded-xl border px-4 py-2 text-sm ${mode === v ? "border-[var(--lx-line-strong)] bg-[var(--lx-soft)]" : "border-[var(--lx-line)]"}`}>
                <ToolUiText text={label} />
              </button>
            ))}
            {files.map((f, i) => (
              <button key={`${f.name}-${i}`} type="button" disabled={busy} onClick={() => setActive(i)}
                className={`max-w-44 truncate rounded-xl border px-3 py-2 text-xs ${active === i ? "border-[var(--lx-line-strong)] bg-[var(--lx-soft)]" : "border-[var(--lx-line)]"}`}>
                {f.name} {durations[i] ? `· ${formatTime(durations[i])}` : ""}
              </button>
            ))}
          </div>

          {mode === "edit" && (
            <div className="rounded-xl border border-[var(--lx-line)] p-3">
              <p className="mb-2 text-xs text-[var(--lx-muted)]">
                <ToolUiText text="在波形上拖拽选一段，点「加入拼接」；不选则整段使用。多个文件、多个片段按顺序拼成一条。" />
              </p>
              <canvas ref={canvasRef} className="h-24 w-full cursor-crosshair touch-none rounded-lg bg-[var(--lx-soft)]"
                onPointerDown={(e) => { dragRef.current = posToTime(e.clientX); setSel(null); }}
                onPointerMove={(e) => {
                  if (dragRef.current === null) return;
                  const t = posToTime(e.clientX);
                  setSel({ start: Math.min(dragRef.current, t), end: Math.max(dragRef.current, t) });
                }}
                onPointerUp={() => { dragRef.current = null; }} />
              <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                <span className="text-[var(--lx-muted)]">
                  {sel ? `${formatTime(sel.start)} – ${formatTime(sel.end)}` : copy("未选区（整段）")}
                  {duration ? ` / ${formatTime(duration)}` : ""}
                </span>
                <button type="button" disabled={!sel || busy}
                  className="rounded-lg border border-[var(--lx-line)] px-3 py-1.5 disabled:opacity-40"
                  onClick={() => { if (sel) { setSegments((s) => [...s, { fileIndex: active, ...sel }]); setSel(null); } }}>
                  <ToolUiText text="加入拼接" />
                </button>
                {!!segments.length && (
                  <button type="button" disabled={busy} className="text-[var(--lx-muted)] underline"
                    onClick={() => setSegments([])}>
                    <ToolUiText text="清空片段" />
                  </button>
                )}
              </div>
              {!!segments.length && (
                <ol className="mt-2 space-y-1 text-sm">
                  {segments.map((s, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate">
                        {i + 1}. {files[s.fileIndex]?.name} {formatTime(s.start)}–{formatTime(s.end)}
                      </span>
                      <button type="button" disabled={i === 0 || busy} aria-label="上移"
                        onClick={() => setSegments((arr) => { const n = [...arr]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; return n; })}>↑</button>
                      <button type="button" disabled={i === segments.length - 1 || busy} aria-label="下移"
                        onClick={() => setSegments((arr) => { const n = [...arr]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; return n; })}>↓</button>
                      <button type="button" disabled={busy} aria-label="删除"
                        onClick={() => setSegments((arr) => arr.filter((_, j) => j !== i))}>✕</button>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {slider("降噪强度", opts.denoise, 0, 100, 1, (v) => set({ denoise: v }),
              opts.denoise === 0 ? copy("关闭") : `${opts.denoise}`)}
            {mode === "edit" && slider("速度（不变调）", opts.speed, 0.5, 2, 0.05, (v) => set({ speed: v }), `${opts.speed.toFixed(2)}×`)}
            {mode === "edit" && slider("音调（半音）", opts.pitchSemitones, -12, 12, 1, (v) => set({ pitchSemitones: v }),
              opts.pitchSemitones > 0 ? `+${opts.pitchSemitones}` : `${opts.pitchSemitones}`)}
            {slider("音量", opts.volumeDb, -20, 20, 1, (v) => set({ volumeDb: v }),
              opts.volumeDb > 0 ? `+${opts.volumeDb}dB` : `${opts.volumeDb}dB`)}
            {mode === "edit" && slider("淡入", opts.fadeIn, 0, 10, 0.5, (v) => set({ fadeIn: v }), `${opts.fadeIn}s`)}
            {mode === "edit" && slider("淡出", opts.fadeOut, 0, 10, 0.5, (v) => set({ fadeOut: v }), `${opts.fadeOut}s`)}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={opts.normalize} disabled={busy}
                onChange={(e) => set({ normalize: e.target.checked })} />
              <ToolUiText text="响度标准化" />
            </label>
            <label className="flex items-center gap-2">
              <ToolUiText text="导出格式" />
              <select value={format} disabled={busy} onChange={(e) => setFormat(e.target.value as AudioFormat)}
                className="rounded-lg border border-[var(--lx-line)] bg-transparent px-2 py-1.5">
                {(Object.keys(FORMAT_SPECS) as AudioFormat[]).map((f) => (
                  <option key={f} value={f}>{f.toUpperCase()}{FORMAT_SPECS[f].lossless ? copy("（无损）") : ""}</option>
                ))}
              </select>
            </label>
            {!FORMAT_SPECS[format].lossless && (
              <label className="flex items-center gap-2">
                <ToolUiText text="码率" />
                <select value={bitrate} disabled={busy} onChange={(e) => setBitrate(Number(e.target.value))}
                  className="rounded-lg border border-[var(--lx-line)] bg-transparent px-2 py-1.5">
                  {BITRATE_OPTIONS.map((b) => <option key={b} value={b}>{b} kbps</option>)}
                </select>
              </label>
            )}
            {mode === "edit" && totalOut > 0 && (
              <span className="text-[var(--lx-muted)]">
                <ToolUiText text="预计时长" /> {formatTime(totalOut)}
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <button type="button" disabled={busy} onClick={() => void previewAB()}
              className="rounded-xl border border-[var(--lx-line)] px-5 py-2.5 text-sm disabled:opacity-40">
              <ToolUiText text="试听对比（前 30 秒）" />
            </button>
            <button type="button" disabled={busy} onClick={() => void run()} data-testid="audio-editor-process"
              className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-40">
              <ToolUiText text={mode === "batch" ? "批量转换并保存" : "导出剪辑结果"} />
            </button>
            {stage && <span className="self-center text-sm text-[var(--lx-muted)]">{stage}</span>}
          </div>

          {preview && (
            <div className="rounded-xl border border-[var(--lx-line)] p-3">
              <div className="mb-2 flex gap-2 text-sm">
                {([["before", "处理前"], ["after", "处理后"]] as const).map(([v, label]) => (
                  <button key={v} type="button" onClick={() => setAbSide(v)}
                    className={`rounded-lg border px-3 py-1.5 ${abSide === v ? "border-[var(--lx-line-strong)] bg-[var(--lx-soft)]" : "border-[var(--lx-line)]"}`}>
                    <ToolUiText text={label} />
                  </button>
                ))}
              </div>
              <audio ref={audioRef} controls className="w-full"
                src={abSide === "before" ? preview.before : preview.after} />
            </div>
          )}
        </>
      )}

      {!!results.length && (
        <ResultPanel sourceSlug="audio-editor" files={results}
          messageZh={`已生成 ${results.length} 个音频文件。`}
          messageEn={`Generated ${results.length} audio file(s).`} />
      )}
      {error && <p className="text-sm text-[var(--lx-danger)]">{error}</p>}
    </div>
  );
}
