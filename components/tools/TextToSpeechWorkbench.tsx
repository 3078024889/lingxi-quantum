"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useLingxiLang } from "@/lib/lingxi-i18n";
import { downloadBlob } from "@/lib/tools/shared/download";
import {
  claimToolStart, ToolAccessError, toolAccessMessage,
} from "@/lib/tools/commerce/tool-start-client";
import {
  TTS_MAX_CHARS, TTS_VOICES, buildSrt, polyphoneHints, samplesToMp3,
  splitTtsSegments, synthesizeSegments, type TtsLang, type TtsResult,
} from "@/lib/tools/tts/tts-engine";

/**
 * 文字转语音 — paste text, pick a Chinese/English male or female voice,
 * preview instantly with the system voice, then synthesize locally with
 * Kokoro-82M ONNX and export MP3/WAV + timed SRT. Long text is segmented
 * automatically; [停顿1秒] markers become real silence. Text never uploads.
 */
export default function TextToSpeechWorkbench() {
  const { lang } = useLingxiLang();
  const t = useCallback((zh: string, en: string) => (lang === "zh" ? zh : en), [lang]);
  const [text, setText] = useState("");
  const [voiceLang, setVoiceLang] = useState<TtsLang>("zh");
  const [voice, setVoice] = useState("zm_yunxi");
  const [speed, setSpeed] = useState(1);
  const [pitch, setPitch] = useState(0);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [passRequired, setPassRequired] = useState(false);
  const [result, setResult] = useState<TtsResult | null>(null);
  const [audioUrl, setAudioUrl] = useState("");
  const [previewing, setPreviewing] = useState(false);
  const claimedRef = useRef(false);

  const segments = useMemo(() => splitTtsSegments(text), [text]);
  const hints = useMemo(() => (voiceLang === "zh" ? polyphoneHints(text) : []), [text, voiceLang]);
  const estSeconds = Math.round(text.replace(/\s/g, "").length / (voiceLang === "zh" ? 4.2 : 13) / speed);

  useEffect(() => () => { if (audioUrl) URL.revokeObjectURL(audioUrl); }, [audioUrl]);
  useEffect(() => () => { window.speechSynthesis?.cancel(); }, []);

  const pickLang = (next: TtsLang) => {
    setVoiceLang(next);
    setVoice(TTS_VOICES.find((v) => v.lang === next)?.id ?? voice);
    setResult(null);
  };

  /** Instant preview with the device voice — no model download, no quota. */
  const preview = () => {
    if (!text.trim() || !("speechSynthesis" in window)) return;
    if (previewing) { window.speechSynthesis.cancel(); setPreviewing(false); return; }
    const utter = new SpeechSynthesisUtterance(text.replace(/\[(?:停顿|pause)[^\]]*\]/gi, "。").slice(0, 600));
    utter.lang = voiceLang === "zh" ? "zh-CN" : "en-US";
    utter.rate = speed;
    utter.pitch = Math.min(2, Math.max(0, 1 + pitch / 12));
    const wantFemale = TTS_VOICES.find((v) => v.id === voice)?.gender === "female";
    const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith(voiceLang));
    utter.voice = voices.find((v) => /female|woman|女|xiaoxiao|ting|mei/i.test(v.name) === wantFemale) ?? voices[0] ?? null;
    utter.onend = utter.onerror = () => setPreviewing(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
    setPreviewing(true);
  };

  const generate = async () => {
    if (!segments.length || busy) return;
    setBusy(true); setError(""); setPassRequired(false); setResult(null);
    try {
      if (!claimedRef.current) {
        await claimToolStart("text-to-speech", 1);
        claimedRef.current = true;
      }
      setStage(t("正在准备语音模型（首次需下载约 86MB，之后浏览器缓存）…",
        "Preparing the voice model (first use downloads ~86MB, then cached)…"));
      const out = await synthesizeSegments(segments, { voice, speed, pitch }, (done, total) =>
        setStage(t(`正在合成第 ${done}/${total} 段…`, `Synthesizing segment ${done}/${total}…`)));
      setResult(out);
      setAudioUrl(URL.createObjectURL(out.wav));
      setStage(t("配音已生成，可以试听和下载。", "Voiceover is ready to play and download."));
    } catch (e) {
      if (e instanceof ToolAccessError) {
        setError(toolAccessMessage(lang, e.code));
        setPassRequired(["DAILY_TOOL_FREE_USED", "TOOL_PASS_REQUIRED", "LOGIN_REQUIRED"].includes(e.code));
      } else {
        setError(t("本地合成未完成。首次使用需要下载语音模型，请检查网络后重试；文字没有上传。",
          "Local synthesis did not finish. The voice model downloads on first use — check your connection and retry. Your text was not uploaded."));
      }
      setStage("");
    } finally { setBusy(false); }
  };

  const save = async (kind: "mp3" | "wav" | "srt") => {
    if (!result) return;
    const base = `lingxifield-tts-${voice}`;
    if (kind === "wav") await downloadBlob(result.wav, `${base}.wav`);
    else if (kind === "srt") await downloadBlob(new Blob([buildSrt(result)], { type: "text/plain;charset=utf-8" }), `${base}.srt`);
    else {
      setStage(t("正在编码 MP3…", "Encoding MP3…"));
      await downloadBlob(await samplesToMp3(result.samples), `${base}.mp3`);
      setStage(t("配音已生成，可以试听和下载。", "Voiceover is ready to play and download."));
    }
  };

  const insertPause = () => setText((prev) => `${prev}${prev && !/\s$/.test(prev) ? " " : ""}[停顿1秒] `);

  return (
    <div className="space-y-4">
      <p className="rounded-2xl border border-[var(--lx-line)] p-4 text-sm leading-6">
        {t("免费规则：每个工具每账户每 IP 免费 1 次（管理员每天每工具 10 次）；超出后开通全场工具包更划算，7 天 29 元 / 30 天 99 元，100+ 工具随便用。试听不扣次数。文字只在你的浏览器里合成语音，不上传服务器。",
          "Free rule: 1 free use per tool per account/IP (admins 10/day); after that the all-tools pass is better value — 7 days ¥29 / 30 days ¥99. Preview is free. Text is synthesized locally, never uploaded.")}
        {" "}<Link className="underline" href="/tools/pass">{t("查看工具包", "See the pass")}</Link>
      </p>

      <label className="block text-sm">
        {t("要朗读的文字", "Text to read aloud")}
        <textarea
          value={text} maxLength={TTS_MAX_CHARS} rows={8} disabled={busy}
          onChange={(e) => { setText(e.target.value); setResult(null); }}
          placeholder={t("粘贴文案、稿件或短视频脚本。长文本会自动分段；需要停顿时插入 [停顿1秒]。",
            "Paste your script. Long text is segmented automatically; insert [pause 1s] where you need a breath.")}
          className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-3 text-sm"
        />
      </label>
      <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--lx-muted)]">
        <span>{text.length}/{TTS_MAX_CHARS} {t("字", "chars")} · {segments.length} {t("段", "segments")} · {t("预计约", "about")} {estSeconds} {t("秒", "s")}</span>
        <button type="button" onClick={insertPause} disabled={busy} className="underline">{t("插入停顿", "Insert pause")}</button>
        <button type="button" onClick={() => setText("")} disabled={busy || !text} className="underline">{t("清空", "Clear")}</button>
      </div>
      {hints.length > 0 && (
        <p className="rounded-xl border border-[var(--lx-line)] p-3 text-xs leading-5">
          {t("多音字提示：文中含 ", "Polyphone check: ")}
          {hints.map((h) => `${h.char}（${h.readings}${h.count > 1 ? ` ×${h.count}` : ""}）`).join("、")}
          {t("。读音拿不准时，可换成同音字或补上上下文再生成。", ". Swap in a homophone or add context if a reading matters.")}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">{t("语言", "Language")}
          <select value={voiceLang} disabled={busy} onChange={(e) => pickLang(e.target.value as TtsLang)}
            className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2">
            <option value="zh">中文</option><option value="en">English</option>
          </select>
        </label>
        <label className="text-sm">{t("音色", "Voice")}
          <select value={voice} disabled={busy} onChange={(e) => { setVoice(e.target.value); setResult(null); }}
            className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2">
            {TTS_VOICES.filter((v) => v.lang === voiceLang).map((v) =>
              <option key={v.id} value={v.id}>{lang === "zh" ? v.zh : v.en}</option>)}
          </select>
        </label>
        <label className="text-sm">{t("语速", "Speed")} {speed.toFixed(2)}×
          <input type="range" min={0.6} max={1.6} step={0.05} value={speed} disabled={busy}
            onChange={(e) => setSpeed(Number(e.target.value))} className="mt-2 w-full" />
        </label>
        <label className="text-sm">{t("音调", "Pitch")} {pitch > 0 ? `+${pitch}` : pitch}
          <input type="range" min={-4} max={4} step={1} value={pitch} disabled={busy}
            onChange={(e) => setPitch(Number(e.target.value))} className="mt-2 w-full" />
        </label>
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={preview} disabled={!text.trim() || busy}
          className="rounded-xl border border-[var(--lx-line)] px-4 py-2 text-sm disabled:opacity-50">
          {previewing ? t("停止试听", "Stop preview") : t("试听（系统语音）", "Preview (system voice)")}
        </button>
        <button type="button" onClick={generate} disabled={!segments.length || busy}
          className="rounded-xl bg-[var(--lx-accent,#2563eb)] px-5 py-2 text-sm font-medium text-white disabled:opacity-50">
          {busy ? t("正在生成…", "Generating…") : t("生成配音", "Generate voiceover")}
        </button>
      </div>
      {stage && <p className="text-sm text-[var(--lx-muted)]">{stage}</p>}
      {error && (
        <p role="alert" className="rounded-xl border border-[var(--lx-danger)] p-4 text-sm text-[var(--lx-danger)]">
          {error}{passRequired && <> <Link className="underline" href="/tools/pass">{t("开通工具包", "Get the pass")}</Link></>}
        </p>
      )}

      {result && audioUrl && (
        <div className="space-y-3 rounded-2xl border border-[var(--lx-line)] p-4">
          <audio controls src={audioUrl} className="w-full" />
          <p className="text-xs text-[var(--lx-muted)]">
            {t(`共 ${result.segments.length} 段，时长约 ${Math.round(result.totalMs / 1000)} 秒。字幕按每段实际合成时长同步。`,
              `${result.segments.length} segments, about ${Math.round(result.totalMs / 1000)}s. Subtitles are timed to the actual audio.`)}
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => save("mp3")} className="rounded-xl border border-[var(--lx-line)] px-4 py-2 text-sm">{t("下载 MP3", "Download MP3")}</button>
            <button type="button" onClick={() => save("wav")} className="rounded-xl border border-[var(--lx-line)] px-4 py-2 text-sm">{t("下载 WAV", "Download WAV")}</button>
            <button type="button" onClick={() => save("srt")} className="rounded-xl border border-[var(--lx-line)] px-4 py-2 text-sm">{t("下载字幕 SRT", "Download SRT")}</button>
          </div>
          <ol className="max-h-40 space-y-1 overflow-auto text-xs leading-5 text-[var(--lx-muted)]">
            {result.segments.map((s, i) => <li key={i}>{i + 1}. {s.text}</li>)}
          </ol>
        </div>
      )}
      <p className="text-xs leading-5 text-[var(--lx-faint)]">
        {t("配音由 AI 合成，请勿冒充真人声音用于欺诈或未授权的商业代言。导出音频可用于自己的视频、课件和有声内容。",
          "Voices are AI-generated. Do not use them to impersonate real people. Exported audio suits your own videos, courses and audio content.")}
      </p>
    </div>
  );
}
