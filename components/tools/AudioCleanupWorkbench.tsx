"use client";

import ToolUiText from "@/components/tools/ToolUiText";
import { useEffect, useMemo, useState } from "react";
import { fetchFile } from "@ffmpeg/util";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import PaidActionButton from "@/components/tools/PaidActionButton";
import { localMediaDuration } from "@/lib/tools/autonomous/transcribe-local";
import type { ToolResultFile } from "@/lib/tools/types";
import { createFfmpegRuntime } from "@/lib/tools/media/runtime";
import { isFreeLocalAcceptanceTool } from "@/lib/tools/commerce/free-acceptance";
import {TOOL_PASS_ENFORCED} from "@/lib/tools/commerce/tool-start-client";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {plainText} from "@/lib/tools/plain-copy";
import {useToolUiCopy} from "@/components/tools/ToolUiText";
import {denoiseFilter} from "@/lib/tools/audio-editor/filters";

const PROCESS_AUTHORIZED_INPUT = TOOL_PASS_ENFORCED || isFreeLocalAcceptanceTool("audio-cleanup");

type Preset = "voice" | "noise" | "normalize" | "hum";

function copyBytes(data: Uint8Array | string) {
  const bytes = data instanceof Uint8Array ? data : new TextEncoder().encode(String(data));
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy;
}

export default function AudioCleanupWorkbench() {
  const {lang}=useLingxiLang();const copy=useToolUiCopy();
  const [files, setFiles] = useState<File[]>([]);
  const [preset, setPreset] = useState<Preset>("voice");
  const [strength, setStrength] = useState(50);
  const [abSide, setAbSide] = useState<"before"|"after">("after");
  const [beforeUrl, setBeforeUrl] = useState("");
  const [durations,setDurations]=useState<number[]>([]);
  const [previewUrl,setPreviewUrl]=useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [results, setResults] = useState<ToolResultFile[]>([]);
  const [basicFallback,setBasicFallback]=useState(false);
  function clearOutput(){setResults([]);setError("");setStage("");setBasicFallback(false);setPreviewUrl("");}

  useEffect(()=>{let active=true;void(async()=>{const next:number[]=[];for(const file of files)next.push(await localMediaDuration(file).catch(()=>60));if(active)setDurations(next)})();return()=>{active=false}},[files]);
  useEffect(()=>()=>{if(previewUrl)URL.revokeObjectURL(previewUrl)},[previewUrl]);
  const billableMinutes=useMemo(()=>durations.reduce((sum,seconds)=>sum+Math.max(1,Math.ceil(seconds/60)),0),[durations]);
  async function run(previewOnly=false) {
    if(!files.length){if(!previewOnly)throw Error('PROCESSING_INPUT_MISSING');return}
    setBusy(true);
    setError("");
    setResults([]);
    setPreviewUrl("");
    setBasicFallback(false);
    setStage(copy("正在准备音频处理，请保持页面打开…"));

    try {
      const output: ToolResultFile[] = [];

      const inputs=previewOnly?files.slice(0,1):files;
      for (let index = 0; index < inputs.length; index++) {
        const file = inputs[index];
        const ffmpeg = await createFfmpegRuntime((progress) =>
          setStage(`${index + 1}/${inputs.length} · ${Math.round(progress * 100)}%`),
        );

        try {
          const ext = file.name.split(".").pop() || "bin";
          const input = `audio-${index}.${ext}`;
          const out = `clean-${index}.mp3`;
          await ffmpeg.writeFile(input, await fetchFile(file));

          const dn = denoiseFilter(strength) || "afftdn=nf=-25";
          const filters: Record<Preset, string> = {
            voice: `highpass=f=80,lowpass=f=12000,${dn},dynaudnorm=f=150:g=15`,
            noise: `${dn},highpass=f=60,lowpass=f=15000`,
            normalize: "loudnorm=I=-16:LRA=11:TP=-1.5",
            hum: "highpass=f=80,equalizer=f=50:t=q:w=1:g=-18,equalizer=f=60:t=q:w=1:g=-18,dynaudnorm",
          };

          let code = await ffmpeg.exec([
            "-y", "-i", input,
            ...(previewOnly?["-t","30"]:[]),
            "-vn",
            "-af", filters[preset],
            "-c:a", "libmp3lame",
            "-b:a", "192k",
            out,
          ]);

          if (code !== 0 && (preset === "voice" || preset === "noise")) {
            setBasicFallback(true);
            code = await ffmpeg.exec([
              "-y", "-i", input,
              ...(previewOnly?["-t","30"]:[]),
              "-vn",
              "-af", "highpass=f=80,lowpass=f=12000,dynaudnorm",
              "-c:a", "libmp3lame",
              "-b:a", "192k",
              out,
            ]);
          }

          if (code !== 0) throw new Error(`AUDIO_CLEANUP_${code}`);

          const data = copyBytes(await ffmpeg.readFile(out));
          const blob = new Blob([data.buffer], { type: "audio/mpeg" });
          if(previewOnly){if(index===0){if(previewUrl)URL.revokeObjectURL(previewUrl);setPreviewUrl(URL.createObjectURL(blob));if(beforeUrl)URL.revokeObjectURL(beforeUrl);setBeforeUrl(URL.createObjectURL(file));setAbSide("after");}}else{output.push({name:file.name.replace(/\.[^.]+$/,"")+"-clean.mp3",blob,mime:"audio/mpeg",size:blob.size});}
        } finally {
          try {
            ffmpeg.terminate();
          } catch {}
        }
      }

      setResults(output);
      setStage("");
    } catch (cause) {
      setStage("");
      setError(plainText(lang,"fileError"));
      if(!previewOnly)throw cause;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="rounded-xl border border-[var(--lx-line)] p-3 text-sm leading-6">
        <ToolUiText text="免费规则：每个工具每账户每 IP 免费 1 次（管理员每天每工具 10 次）；超出后开通全场工具包更划算，7 天 29 元 / 30 天 99 元，100+ 工具随便用。音频只在你的浏览器里降噪，不上传服务器。" />
      </p>
      <FileDropzone
        accept="audio/*,video/*"
        multiple
        append
        maxFiles={20}
        maxSizeMB={500}
        files={files}
        onChange={(next) => {
          setFiles(next);
          clearOutput();
        }}
        disabled={busy}
        kind="media"
      />

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {(
          [
            ["voice", "人声清晰"],
            ["noise", "背景噪声降低"],
            ["normalize", "响度标准化"],
            ["hum", "低频嗡声抑制"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            disabled={busy}
            onClick={() => {setPreset(value);clearOutput();}}
            className={`rounded-xl border p-3 text-left text-sm ${
              preset === value
                ? "border-[var(--lx-line-strong)] bg-[var(--lx-soft)]"
                : "border-[var(--lx-line)]"
            }`}
          >
            <ToolUiText text={label}/>
          </button>
        ))}
      </div>

      {(preset==="voice"||preset==="noise")&&(
        <label className="block text-sm">
          <span className="mb-1 flex justify-between">
            <ToolUiText text="降噪强度" />
            <span className="text-[var(--lx-muted)]">{strength===0?copy("关闭"):strength}</span>
          </span>
          <input type="range" className="w-full" min={0} max={100} step={1} value={strength}
            disabled={busy} onChange={(e)=>{setStrength(Number(e.target.value));clearOutput();}} />
          <span className="text-xs text-[var(--lx-muted)]">
            <ToolUiText text="强度越高背景噪声压得越干净，但人声可能变闷；先试听对比再处理完整音频。" />
          </span>
        </label>
      )}

      <p className="text-xs leading-5 text-[var(--lx-muted)]">
        <ToolUiText text="先试听降噪效果，再处理完整音频。强风、多人重叠说话或严重爆音可能无法完整恢复。" />
      </p>

      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={!files.length||busy} onClick={()=>void run(true)}
          className="rounded-xl border border-[var(--lx-line)] px-5 py-2.5 text-sm disabled:opacity-40">
          <ToolUiText text="免费试听前 30 秒" />
        </button>
        {PROCESS_AUTHORIZED_INPUT
          ? <button type="button" disabled={!files.length||busy} onClick={()=>void run().catch(()=>{})}
              data-testid="audio-cleanup-process"
              className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-40">
              <ToolUiText text="处理完整音频" />
            </button>
          : files.length>0&&billableMinutes>0&&<PaidActionButton toolId="audio-cleanup" quantity={billableMinutes}
              draftReady={!busy} metadata={{minutes:billableMinutes,files:files.length,preset,strength}} onPaid={()=>run()}
              label="处理完整音频"/>}
      </div>
      {previewUrl&&<div className="rounded-xl border border-[var(--lx-line)] p-3">
        <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
          {([["before","降噪前"],["after","降噪后"]] as const).map(([v,label])=>(
            <button key={v} type="button" onClick={()=>setAbSide(v)}
              className={`rounded-lg border px-3 py-1.5 ${abSide===v?"border-[var(--lx-line-strong)] bg-[var(--lx-soft)]":"border-[var(--lx-line)]"}`}>
              <ToolUiText text={label}/>
            </button>
          ))}
          <span className="text-xs text-[var(--lx-muted)]"><ToolUiText text="免费 30 秒试听对比，不提供试听文件导出。" /></span>
        </div>
        <audio controls src={abSide==="before"&&beforeUrl?beforeUrl:previewUrl} className="w-full"/>
      </div>}

      {stage && <p className="text-sm text-[var(--lx-muted)]">{stage}</p>}
      {basicFallback&&!busy&&<p className="text-sm text-[var(--lx-muted)]"><ToolUiText text="本次使用基础人声整理，未使用完整降噪。请先试听效果。"/></p>}

      {!!results.length && (
        <ResultPanel
          sourceSlug="audio-cleanup"
          files={results}
          messageZh={`已生成 ${results.length} 个清理后的 MP3。`}
          messageEn={`Generated ${results.length} cleaned MP3 file(s).`}
        />
      )}

      {error && <p className="text-sm text-[var(--lx-danger)]">{error}</p>}
    </div>
  );
}
