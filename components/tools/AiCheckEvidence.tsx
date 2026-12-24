"use client";
import { useEffect, useRef, useState } from "react";
import type { LingxiLang } from "@/lib/lingxi-i18n";
import { inspectExif, type ExifReport } from "@/lib/tools/shared/exif";
import { scanMetadataEvidence, type MetadataEvidence } from "@/lib/media/ai-check-evidence";
import { loadClassifier } from "@/components/tools/OptionalAIImageAnalysis";
import { syntheticScore, indicatorText, indicatorPercent } from "@/lib/media/ai-indicator-bands";

/**
 * 特征依据面板：EXIF 摘要 + 生成工具线索 + 区域热力 + 报告导出。
 * 全部本地完成；线索与热力都是参考依据，不构成真伪证明。
 */
export default function AiCheckEvidence({ file, lang, score, c2paStatus }: {
  file: File; lang: LingxiLang; score: number | null; c2paStatus?: string;
}) {
  const zh = lang === "zh";
  const [exif, setExif] = useState<ExifReport | null>(null);
  const [evidence, setEvidence] = useState<MetadataEvidence | null>(null);
  const [tiles, setTiles] = useState<number[] | null>(null);
  const [heatBusy, setHeatBusy] = useState(false);
  const [heatError, setHeatError] = useState("");
  const [thumb, setThumb] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let alive = true;
    const url = URL.createObjectURL(file);
    setThumb(url);
    void (async () => {
      try {
        const bytes = new Uint8Array(await file.slice(0, 4 * 1024 * 1024).arrayBuffer());
        if (alive) setExif(inspectExif(bytes));
      } catch { if (alive) setExif(null); }
      try { const ev = await scanMetadataEvidence(file); if (alive) setEvidence(ev); }
      catch { if (alive) setEvidence(null); }
    })();
    return () => { alive = false; URL.revokeObjectURL(url); };
  }, [file]);

  async function runHeatmap() {
    setHeatBusy(true); setHeatError(""); setTiles(null);
    try {
      const bmp = await createImageBitmap(file);
      const model = await loadClassifier();
      const scores: number[] = [];
      const cell = document.createElement("canvas");
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        const sw = bmp.width / 3, sh = bmp.height / 3;
        cell.width = Math.min(512, Math.round(sw)); cell.height = Math.min(512, Math.round(sh));
        const ctx = cell.getContext("2d")!;
        ctx.drawImage(bmp, c * sw, r * sh, sw, sh, 0, 0, cell.width, cell.height);
        const blob = await new Promise<Blob | null>((res) => cell.toBlob(res, "image/jpeg", 0.92));
        if (!blob) { scores.push(0); continue; }
        const out = await model(blob);
        scores.push(syntheticScore(Array.isArray(out) ? out : [out]) ?? 0);
      }
      bmp.close();
      setTiles(scores);
    } catch (e) {
      setHeatError(e instanceof Error ? e.message : String(e));
    } finally { setHeatBusy(false); }
  }

  function clueLines(): string[] {
    const lines: string[] = [];
    if (score !== null) lines.push(`${indicatorText(score, lang)} · ${indicatorPercent(score)}`);
    if (c2paStatus) lines.push(`${zh ? "来源签名" : "Provenance"}: ${c2paStatus}`);
    evidence?.clues.forEach((c) => lines.push(`${zh ? c.labelZh : c.labelEn}: ${c.detail}`));
    if (exif?.hasExif) {
      const cam = exif.fields.filter((f) => f.group === "camera").map((f) => f.value).join(" ");
      lines.push(cam ? `${zh ? "拍摄设备" : "Camera"}: ${cam}` : (zh ? "含相机 EXIF 信息" : "Camera EXIF present"));
      if (exif.gps) lines.push(zh ? "含 GPS 位置信息（报告不显示坐标）" : "GPS present (coordinates hidden)");
    } else if (exif) lines.push(zh ? "未发现相机 EXIF（分享/编辑常会剥离）" : "No camera EXIF (often stripped when shared)");
    return lines;
  }

  async function renderReport(): Promise<HTMLCanvasElement> {
    const W = 1080, H = 1350;
    const canvas = canvasRef.current ?? document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#101418"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#f5f7fa"; ctx.font = "bold 52px system-ui, sans-serif";
    ctx.fillText(zh ? "AI 图片检测报告" : "AI Image Check Report", 64, 110);
    ctx.font = "30px system-ui, sans-serif"; ctx.fillStyle = "#9fb0c3";
    ctx.fillText(`${file.name.slice(0, 42)} · ${new Date().toLocaleDateString()}`, 64, 160);
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(952 / bmp.width, 620 / bmp.height);
      const w = bmp.width * scale, h = bmp.height * scale;
      ctx.drawImage(bmp, (W - w) / 2, 200, w, h);
      if (tiles) for (let i = 0; i < 9; i++) {
        const r = Math.floor(i / 3), c = i % 3;
        ctx.fillStyle = `rgba(255,70,50,${(tiles[i] * 0.55).toFixed(2)})`;
        ctx.fillRect((W - w) / 2 + (c * w) / 3, 200 + (r * h) / 3, w / 3, h / 3);
      }
      bmp.close();
    } catch { /* 图片不可解码时报告仍出文字部分 */ }
    ctx.fillStyle = "#f5f7fa"; ctx.font = "34px system-ui, sans-serif";
    clueLines().slice(0, 8).forEach((line, i) => ctx.fillText(line.slice(0, 46), 64, 900 + i * 52));
    ctx.fillStyle = "#9fb0c3"; ctx.font = "26px system-ui, sans-serif";
    ctx.fillText(zh ? "分数与线索仅供参考，不构成真伪证明 · 灵犀场 lingxifield.cn" :
      "Indicators only — not proof of authenticity · lingxifield.cn", 64, H - 56);
    return canvas;
  }

  async function download(kind: "png" | "pdf") {
    const canvas = await renderReport();
    const base = `ai-check-${file.name.replace(/\.[^.]+$/, "")}`;
    if (kind === "png") {
      canvas.toBlob((blob) => {
        if (!blob) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob); a.download = `${base}.png`; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }, "image/png");
    } else {
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF({ unit: "px", format: [canvas.width, canvas.height] });
      pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, canvas.width, canvas.height);
      pdf.save(`${base}.pdf`);
    }
  }

  async function share() {
    const canvas = await renderReport();
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const report = new File([blob], "ai-check-report.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [report] })) {
        try { await navigator.share({ files: [report], title: zh ? "AI 图片检测报告" : "AI Image Check Report" }); return; }
        catch { /* 用户取消则回落下载 */ }
      }
      void download("png");
    }, "image/png");
  }

  const cameraFields = exif?.fields.filter((f) => ["camera", "capture", "time", "software"].includes(f.group)) ?? [];
  return (
    <div className="mt-3 space-y-3 border-t pt-3 text-sm">
      <p className="font-semibold">{zh ? "特征依据" : "Evidence"}</p>
      {evidence && (evidence.clues.length
        ? <ul className="space-y-1">{evidence.clues.map((c, i) =>
            <li key={i}>• {zh ? c.labelZh : c.labelEn}：<span className="font-medium">{c.detail}</span></li>)}</ul>
        : <p className="opacity-75">{zh ? "元数据中未发现生成工具线索（线索可被剥离，缺失不证明是实拍）。" :
            "No generator clues in metadata (clues can be stripped; absence proves nothing)."}</p>)}
      {exif && (exif.hasExif
        ? <div className="space-y-1">
            <p>{zh ? "EXIF 摘要" : "EXIF summary"}{exif.gps ? (zh ? "（含 GPS 位置）" : " (GPS present)") : ""}：</p>
            <ul className="opacity-85">{cameraFields.slice(0, 6).map((f, i) =>
              <li key={i}>{zh ? f.labelZh : f.labelEn}：{f.value}</li>)}</ul>
          </div>
        : <p className="opacity-75">{zh ? "未发现相机 EXIF 信息。" : "No camera EXIF found."}</p>)}
      <p className="flex flex-wrap gap-3">
        <a className="underline" href="/tools/remove-exif">{zh ? "在 EXIF 查看与清除中细看 →" : "Inspect in EXIF viewer →"}</a>
      </p>
      <div>
        <button type="button" disabled={heatBusy} onClick={() => void runHeatmap()}
          className="rounded-lg border px-3 py-2 disabled:opacity-60">
          {heatBusy ? (zh ? "区域分析中…" : "Analyzing regions…") : (zh ? "可疑区域热力标注" : "Suspicious-region heatmap")}
        </button>
        <p className="mt-1 opacity-70">{zh ? "把图片分 3×3 区域逐块分析，颜色越红该区域 AI 特征越强；仅看相对分布。" :
          "Analyzes a 3×3 grid; redder cells show stronger AI indicators. Relative only."}</p>
        {heatError && <p role="alert">{heatError}</p>}
        {tiles && thumb && (
          <div className="relative mt-2 inline-block max-w-full">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumb} alt="" className="max-h-80 w-auto rounded" />
            <div className="absolute inset-0 grid grid-cols-3 grid-rows-3">
              {tiles.map((s, i) => (
                <div key={i} className="flex items-center justify-center border border-white/40 text-xs font-semibold text-white"
                  style={{ background: `rgba(255,70,50,${(s * 0.55).toFixed(2)})`, textShadow: "0 1px 3px #000" }}>
                  {indicatorPercent(s)}
                </div>))}
            </div>
          </div>)}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void download("png")} className="rounded-lg border px-3 py-2">{zh ? "导出报告图片" : "Export report image"}</button>
        <button type="button" onClick={() => void download("pdf")} className="rounded-lg border px-3 py-2">{zh ? "导出报告 PDF" : "Export report PDF"}</button>
        <button type="button" onClick={() => void share()} className="rounded-lg border px-3 py-2">{zh ? "分享报告" : "Share report"}</button>
      </div>
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
