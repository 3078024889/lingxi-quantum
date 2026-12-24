"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import ToolUiText from "@/components/tools/ToolUiText";
import ToolPassUpgradeLink from "./ToolPassUpgradeLink";
import { useLingxiLang } from "@/lib/lingxi-i18n";
import type { ToolResultFile } from "@/lib/tools/types";
import { claimToolStart, TOOL_PASS_ENFORCED, ToolAccessError, toolAccessMessage } from "@/lib/tools/commerce/tool-start-client";
import { localMediaDuration, transcribeLocal } from "@/lib/tools/autonomous/transcribe-local";
import { createLocalTranslator, translateWithGlossary } from "@/lib/tools/autonomous/translation-local";
import { parseSubtitles, serializeSubtitles, bilingualCues, stripSubtitleMarkup, type SubtitleCue } from "@/lib/tools/shared/subtitle-formats";
import { SUBTITLE_PRESETS, presetStyle, assHeaderForStyle, wrapCueText, type SubtitleStyle } from "@/lib/tools/media/subtitle-style";
import { burnSubtitles, MAX_BURN_CUES } from "@/lib/tools/media/video-subtitle-client";
import { muxTranslatedVideo } from "@/lib/tools/media/video-translate-client";

const LANGS = [["zh", "中文"], ["en", "English"], ["ja", "日本語"], ["ko", "한국어"], ["fr", "Français"], ["de", "Deutsch"], ["es", "Español"], ["pt", "Português"], ["ar", "العربية"]] as const;
const QUOTA = "免费规则：每个工具每账户每 IP 免费 1 次（管理员每天每工具 10 次）；超出后开通全场工具包更划算，7 天 29 元 / 30 天 99 元，100+ 工具随便用。视频和字幕只在你的浏览器里处理，不上传服务器。单文件上限 500MB。";

function blobFile(name: string, text: string, mime: string): ToolResultFile {
  const b = new Blob([text], { type: mime });
  return { name, blob: b, mime, size: b.size };
}
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}.${Math.floor((s % 1) * 10)}`;

export default function VideoSubtitleWorkbench() {
  const { lang } = useLingxiLang();
  const zh = lang === "zh";
  const [video, setVideo] = useState<File | null>(null);
  const [cues, setCues] = useState<SubtitleCue[]>([]);
  const [source, setSource] = useState("auto");
  const [tier, setTier] = useState<"fast" | "accurate">("fast");
  const [style, setStyle] = useState<SubtitleStyle>(() => presetStyle("douyin"));
  const [bilingual, setBilingual] = useState(false);
  const [target, setTarget] = useState("en");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [passRequired, setPassRequired] = useState(false);
  const [results, setResults] = useState<ToolResultFile[]>([]);
  const [dims, setDims] = useState({ w: 1920, h: 1080 });
  const [now, setNow] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const url = useMemo(() => (video ? URL.createObjectURL(video) : ""), [video]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const current = cues.find((c) => now >= c.start && now <= c.end);
  const stem = video ? video.name.replace(/\.[^.]+$/, "") : "video";

  async function claim() {
    if (!TOOL_PASS_ENFORCED) return true;
    try { await claimToolStart("video-subtitle"); return true; }
    catch (e) {
      if (e instanceof ToolAccessError) {
        setPassRequired(["DAILY_TOOL_FREE_USED", "TOOL_PASS_REQUIRED"].includes(e.code));
        setError(toolAccessMessage(lang, e.code));
      } else setError(zh ? "额度核验没完成，请稍后再试。" : "Quota check failed, please retry.");
      return false;
    }
  }

  async function autoSubtitle() {
    if (!video || busy) return;
    setError(""); setResults([]);
    if (!(await claim())) return;
    setBusy(true);
    try {
      const local = await transcribeLocal(video, (p, m) => setStage(`${m} ${Math.round(p * 100)}%`), source, {
        tier, onPartial: (segs) => setCues(segs.map((s) => ({ ...s, text: wrapCueText(s.text) }))),
      });
      if (!local.segments.length) throw new Error("TRANSCRIPT_EMPTY");
      setCues(local.segments.map((s) => ({ ...s, text: wrapCueText(s.text) })));
      setStage(zh ? `识别完成，共 ${local.segments.length} 条字幕，可逐条修改后导出。` : `Done: ${local.segments.length} cues. Edit any line, then export.`);
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setError(code.includes("TRANSCRIPT_EMPTY")
        ? (zh ? "没识别到语音：请确认视频有人声，或改用导入已有字幕。" : "No speech recognized. Check the audio, or import an existing subtitle file.")
        : (zh ? "识别没完成：首次使用需下载语音模型（约 44MB，之后秒开），请保持页面打开重试；也可以先导入已有字幕烧录。" : "Recognition did not finish. The first run downloads a ~44MB model; keep this page open and retry, or import subtitles instead."));
      setStage("");
    } finally { setBusy(false); }
  }

  async function importSubs(file: File) {
    setError("");
    try {
      const parsed = parseSubtitles(await file.text(), file.name);
      setCues(parsed.cues.map((c) => ({ ...c, text: wrapCueText(stripSubtitleMarkup(c.text)) })));
      setStage(zh ? `已导入 ${parsed.cues.length} 条字幕（${parsed.format.toUpperCase()}），可编辑后烧录。` : `Imported ${parsed.cues.length} cues.`);
    } catch {
      setError(zh ? "这个字幕文件读不了：支持 SRT、ASS、SSA、VTT、SBV，请确认文件没损坏。" : "Could not read that subtitle file. SRT/ASS/SSA/VTT/SBV supported.");
    }
  }

  async function finalCues(): Promise<SubtitleCue[]> {
    const clean = cues.filter((c) => c.text.trim() && c.end > c.start).sort((a, b) => a.start - b.start);
    if (!bilingual) return clean;
    setStage(zh ? "正在生成双语字幕…" : "Building bilingual subtitles…");
    const engine = await createLocalTranslator(source === "auto" ? "zh" : source, target, clean.map((c) => c.text).join(" "));
    try {
      const translated: SubtitleCue[] = [];
      for (const cue of clean) {
        const text = (await translateWithGlossary(engine, cue.text.replace(/\n/g, " "), [])).trim();
        translated.push({ ...cue, text: wrapCueText(text || cue.text) });
      }
      return bilingualCues(clean, translated, "original-first");
    } finally { engine.destroy?.(); }
  }

  async function exportAll(kind: "burn" | "soft" | "files") {
    if (!video || !cues.length || busy) return;
    setError(""); setResults([]);
    if (kind !== "files" && !(await claim())) return;
    setBusy(true);
    try {
      const final = await finalCues();
      const files: ToolResultFile[] = [
        blobFile(`${stem}.srt`, serializeSubtitles(final, "srt"), "application/x-subrip;charset=utf-8"),
        blobFile(`${stem}.vtt`, serializeSubtitles(final, "vtt"), "text/vtt;charset=utf-8"),
        blobFile(`${stem}.ass`, serializeSubtitles(final, "ass", { assHeader: assHeaderForStyle(style, dims.w, dims.h) }), "text/x-ssa;charset=utf-8"),
      ];
      if (kind === "burn") {
        if (final.length > MAX_BURN_CUES) throw new Error("TOO_MANY_CUES");
        const mp4 = await burnSubtitles({ video, cues: final, style, width: dims.w, height: dims.h, onProgress: (p, s) => setStage(`${s} ${Math.round(p * 100)}%`) });
        files.unshift({ name: `${stem}-字幕版.mp4`, blob: mp4, mime: "video/mp4", size: mp4.size });
        setStage(zh ? "烧录完成：字幕已压进画面，任何播放器打开都能看到。" : "Burn-in done.");
      } else if (kind === "soft") {
        setStage(zh ? "正在合成带字幕轨的 MP4（不重编码画面）…" : "Muxing soft-subtitle MP4…");
        const duration = await localMediaDuration(video).catch(() => 0);
        const mp4 = await muxTranslatedVideo({ video, subtitles: serializeSubtitles(final, "srt"), language: source === "auto" ? "zh" : source, duration, onProgress: (p) => setStage(`合成 ${Math.round(p * 100)}%`) });
        files.unshift({ name: `${stem}-字幕轨.mp4`, blob: mp4, mime: "video/mp4", size: mp4.size });
        setStage(zh ? "完成：字幕是可开关的字幕轨，样式请用 ASS 文件在播放器/剪辑软件里看。" : "Done: toggleable subtitle track.");
      } else setStage(zh ? "字幕文件已生成（SRT/VTT/带样式 ASS）。" : "Subtitle files ready.");
      setResults(files);
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setError(code === "TOO_MANY_CUES"
        ? (zh ? `字幕超过 ${MAX_BURN_CUES} 条，浏览器烧录会很慢：请改用「字幕轨 MP4」或带样式 ASS。` : `Over ${MAX_BURN_CUES} cues: use soft-subtitle MP4 or styled ASS instead.`)
        : (zh ? "导出没完成：视频可能太长或浏览器内存不足。可以先下载字幕文件，或换「字幕轨 MP4」不用重编码。" : "Export failed. Download subtitle files, or try the soft-subtitle MP4."));
      setStage("");
    } finally { setBusy(false); }
  }

  const patchCue = (i: number, p: Partial<SubtitleCue>) => setCues((cs) => cs.map((c, j) => (j === i ? { ...c, ...p } : c)));
  const previewFont = Math.max(13, Math.round(360 * style.fontScale * 2.2));

  return (
    <div className="space-y-5">
      <p className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-4 text-sm leading-6"><ToolUiText text={QUOTA} /></p>
      {passRequired && <ToolPassUpgradeLink />}
      <FileDropzone accept="video/*" multiple={false} maxFiles={1} maxSizeMB={500} files={video ? [video] : []}
        onChange={(f) => { setVideo(f[0] || null); setResults([]); setError(""); }} disabled={busy} kind="media" />

      {video && (
        <div className="relative overflow-hidden rounded-2xl bg-black">
          <video ref={videoRef} src={url} controls className="max-h-[480px] w-full"
            onLoadedMetadata={(e) => setDims({ w: e.currentTarget.videoWidth || 1920, h: e.currentTarget.videoHeight || 1080 })}
            onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)} />
          {current && (
            <div className="pointer-events-none absolute inset-x-0 flex justify-center px-4"
              style={{ [style.position === "top" ? "top" : "bottom"]: `${style.safeMargin}%` } as React.CSSProperties}>
              <div className="whitespace-pre-line text-center font-bold leading-snug"
                style={{
                  fontSize: previewFont, color: style.color,
                  textShadow: style.outline ? `0 0 ${style.outline}px ${style.outlineColor}, 0 2px ${style.outline}px ${style.outlineColor}` : undefined,
                  background: style.barOpacity ? `rgba(0,0,0,${style.barOpacity})` : undefined,
                  borderRadius: 10, padding: style.barOpacity ? "4px 14px" : undefined,
                }}>{stripSubtitleMarkup(current.text)}</div>
            </div>
          )}
        </div>
      )}

      <section className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm"><ToolUiText text="视频语言" />
          <select value={source} disabled={busy} onChange={(e) => setSource(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2">
            <option value="auto"><ToolUiText text="自动识别" /></option>
            {LANGS.map(([v, n]) => <option key={v} value={v}><ToolUiText text={n} /></option>)}
          </select></label>
        <label className="text-sm"><ToolUiText text="识别精度" />
          <select value={tier} disabled={busy} onChange={(e) => setTier(e.target.value as "fast" | "accurate")} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2">
            <option value="fast"><ToolUiText text="快速（首次下载约 44MB）" /></option>
            <option value="accurate"><ToolUiText text="更准（首次下载约 145MB）" /></option>
          </select></label>
        <label className="text-sm"><ToolUiText text="或导入已有字幕 SRT / ASS / VTT" />
          <input type="file" accept=".srt,.ass,.ssa,.vtt,.sbv" disabled={busy}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void importSubs(f); }}
            className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2 text-sm" /></label>
      </section>

      <button type="button" disabled={!video || busy} onClick={() => void autoSubtitle()}
        className="rounded-full bg-[var(--lx-ink)] px-6 py-3 text-sm font-medium text-[var(--lx-bg)] disabled:opacity-40">
        <ToolUiText text={cues.length ? "重新自动识别字幕" : "自动识别并生成字幕"} />
      </button>

      <section className="rounded-2xl border border-[var(--lx-line)] p-4">
        <div className="text-sm font-medium"><ToolUiText text="字幕样式" /></div>
        <div className="mt-3 flex flex-wrap gap-2">
          {Object.entries(SUBTITLE_PRESETS).map(([id, p]) => (
            <button type="button" key={id} aria-pressed={style.preset === id} disabled={busy}
              onClick={() => setStyle(presetStyle(id))}
              className={`rounded-full border px-4 py-2 text-sm ${style.preset === id ? "bg-[var(--lx-ink)] text-[var(--lx-bg)]" : "border-[var(--lx-line)]"}`}>
              <ToolUiText text={p.label} /></button>
          ))}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <label className="text-sm"><ToolUiText text="字号" />
            <input type="range" min={24} max={80} value={Math.round(style.fontScale * 1000)} disabled={busy}
              onChange={(e) => setStyle({ ...style, fontScale: Number(e.target.value) / 1000 })} className="mt-2 w-full" /></label>
          <label className="text-sm"><ToolUiText text="文字颜色" />
            <input type="color" value={style.color} disabled={busy} onChange={(e) => setStyle({ ...style, color: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-[var(--lx-line)]" /></label>
          <label className="text-sm"><ToolUiText text="描边粗细" />
            <input type="range" min={0} max={10} value={style.outline} disabled={busy}
              onChange={(e) => setStyle({ ...style, outline: Number(e.target.value) })} className="mt-2 w-full" /></label>
          <label className="text-sm"><ToolUiText text="位置（避开平台按钮的安全区）" />
            <select value={style.position} disabled={busy} onChange={(e) => setStyle({ ...style, position: e.target.value as SubtitleStyle["position"] })}
              className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2">
              <option value="bottom"><ToolUiText text="底部" /></option>
              <option value="top"><ToolUiText text="顶部" /></option>
              <option value="center"><ToolUiText text="中间" /></option>
            </select></label>
          <label className="text-sm"><ToolUiText text="背景条浓淡" />
            <input type="range" min={0} max={90} value={Math.round(style.barOpacity * 100)} disabled={busy}
              onChange={(e) => setStyle({ ...style, barOpacity: Number(e.target.value) / 100 })} className="mt-2 w-full" /></label>
          <label className="text-sm"><ToolUiText text="离边缘距离" />
            <input type="range" min={2} max={30} value={style.safeMargin} disabled={busy}
              onChange={(e) => setStyle({ ...style, safeMargin: Number(e.target.value) })} className="mt-2 w-full" /></label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={bilingual} disabled={busy} onChange={(e) => setBilingual(e.target.checked)} />
            <ToolUiText text="双语字幕（原文 + 译文）" /></label>
          {bilingual && (
            <label className="text-sm"><ToolUiText text="译文语言" />
              <select value={target} disabled={busy} onChange={(e) => setTarget(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2">
                {LANGS.map(([v, n]) => <option key={v} value={v}><ToolUiText text={n} /></option>)}
              </select></label>
          )}
        </div>
      </section>

      {cues.length > 0 && (
        <section className="rounded-2xl border border-[var(--lx-line)] p-4">
          <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
            <ToolUiText text={`字幕共 ${cues.length} 条，点时间可跳到画面核对，文字直接改`} />
            <button type="button" disabled={busy} className="rounded-full border border-[var(--lx-line)] px-3 py-1 text-xs"
              onClick={() => setCues((cs) => cs.map((c) => ({ ...c, start: Math.max(0, c.start - 0.5), end: Math.max(0.1, c.end - 0.5) })))}><ToolUiText text="整体提前 0.5 秒" /></button>
            <button type="button" disabled={busy} className="rounded-full border border-[var(--lx-line)] px-3 py-1 text-xs"
              onClick={() => setCues((cs) => cs.map((c) => ({ ...c, start: c.start + 0.5, end: c.end + 0.5 })))}><ToolUiText text="整体延后 0.5 秒" /></button>
          </div>
          <div className="mt-3 max-h-96 space-y-2 overflow-auto pr-1">
            {cues.map((cue, i) => (
              <div key={i} className={`flex items-start gap-2 rounded-xl border p-2 ${current === cue ? "border-[var(--lx-ink)]" : "border-[var(--lx-line)]"}`}>
                <button type="button" className="shrink-0 rounded-lg bg-[var(--lx-soft)] px-2 py-1 text-xs"
                  onClick={() => { if (videoRef.current) { videoRef.current.currentTime = cue.start; void videoRef.current.play().catch(() => {}); } }}>
                  {fmt(cue.start)}</button>
                <textarea value={cue.text} rows={cue.text.includes("\n") ? 2 : 1} disabled={busy}
                  onChange={(e) => patchCue(i, { text: e.target.value })}
                  className="w-full rounded-lg border border-[var(--lx-line)] bg-[var(--lx-panel)] px-2 py-1 text-sm" />
                <input type="number" step={0.1} min={0} value={cue.start.toFixed(1)} disabled={busy} aria-label="start"
                  onChange={(e) => patchCue(i, { start: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-20 shrink-0 rounded-lg border border-[var(--lx-line)] bg-[var(--lx-panel)] px-2 py-1 text-xs" />
                <input type="number" step={0.1} min={0} value={cue.end.toFixed(1)} disabled={busy} aria-label="end"
                  onChange={(e) => patchCue(i, { end: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-20 shrink-0 rounded-lg border border-[var(--lx-line)] bg-[var(--lx-panel)] px-2 py-1 text-xs" />
                <button type="button" disabled={busy} aria-label="delete" className="shrink-0 px-1 text-sm text-[var(--lx-faint)]"
                  onClick={() => setCues((cs) => cs.filter((_, j) => j !== i))}>✕</button>
              </div>
            ))}
          </div>
          <button type="button" disabled={busy} className="mt-3 rounded-full border border-[var(--lx-line)] px-4 py-2 text-sm"
            onClick={() => setCues((cs) => [...cs, { start: now, end: now + 2, text: "" }].sort((a, b) => a.start - b.start))}>
            <ToolUiText text="在当前画面加一条字幕" /></button>
        </section>
      )}

      {cues.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy || !video} onClick={() => void exportAll("burn")}
            className="rounded-full bg-[var(--lx-ink)] px-6 py-3 text-sm font-medium text-[var(--lx-bg)] disabled:opacity-40">
            <ToolUiText text="烧录字幕导出 MP4（推荐发抖音/小红书）" /></button>
          <button type="button" disabled={busy || !video} onClick={() => void exportAll("soft")}
            className="rounded-full border border-[var(--lx-line)] px-6 py-3 text-sm disabled:opacity-40">
            <ToolUiText text="导出带字幕轨 MP4（可开关字幕）" /></button>
          <button type="button" disabled={busy} onClick={() => void exportAll("files")}
            className="rounded-full border border-[var(--lx-line)] px-6 py-3 text-sm disabled:opacity-40">
            <ToolUiText text="只下载字幕文件 SRT/VTT/ASS" /></button>
        </div>
      )}
      {busy && <p className="text-sm text-[var(--lx-muted)]">{stage || <ToolUiText text="正在处理…" />}</p>}
      {!busy && stage && <p className="text-sm text-[var(--lx-muted)]">{stage}</p>}
      {error && <p role="alert" className="rounded-xl border border-[var(--lx-danger)] p-4 text-sm text-[var(--lx-danger)]">{error}</p>}
      {results.length > 0 && <ResultPanel sourceSlug="video-subtitle" files={results} messageZh="字幕视频和字幕文件已生成，可以保存。" messageEn="Subtitled video and subtitle files are ready." />}
    </div>
  );
}
