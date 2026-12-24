"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import EditableNumberInput from "@/components/ui/EditableNumberInput";
import FileDropzone from "./FileDropzone";
import styles from "./ToolWorkspace.module.css";
import { useLingxiLang } from "@/lib/lingxi-i18n";
import { toolRuntimeText } from "@/lib/tool-runtime-i18n";
import type { ToolMeta } from "@/lib/tools/types";
import { targetBytesForSlug } from "@/lib/tools/registry";
import {
  compressImageToTarget,
  type CompressFormat,
  type CompressQualityMode,
} from "@/lib/tools/shared/image-canvas";
import { downloadBlob } from "@/lib/tools/shared/download";

type FormatChoice = "keep" | "jpeg" | "png" | "webp";
type SizeMode = "original" | "width" | "percent";

type ItemResult = {
  file: File;
  ok: boolean;
  blob?: Blob;
  name?: string;
  width?: number;
  height?: number;
  sourceWidth?: number;
  sourceHeight?: number;
  quality?: number;
  errorZh?: string;
  errorEn?: string;
};

const TARGET_PRESETS = [20, 50, 100, 200, 500];
const MAX_FILES = 20;
const MAX_SIZE_MB = 40;

function formatFor(choice: FormatChoice, file: File): CompressFormat {
  if (choice === "jpeg") return "image/jpeg";
  if (choice === "png") return "image/png";
  if (choice === "webp") return "image/webp";
  if (file.type === "image/png") return "image/png";
  if (file.type === "image/webp") return "image/webp";
  return "image/jpeg";
}

function kb(bytes: number) {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(2)} MB`
    : `${(bytes / 1024).toFixed(1)} KB`;
}

export default function CompressImageWorkbench({ tool }: { tool: ToolMeta }) {
  const { lang } = useLingxiLang();
  const t = (zh: string, en: string) => toolRuntimeText(lang, zh, en);
  const defaultKb = Math.round((targetBytesForSlug(tool.slug) ?? 100 * 1024) / 1024);

  const [files, setFiles] = useState<File[]>([]);
  const [targetKb, setTargetKb] = useState(defaultKb);
  const [format, setFormat] = useState<FormatChoice>("keep");
  const [sizeMode, setSizeMode] = useState<SizeMode>("original");
  const [maxWidth, setMaxWidth] = useState(1600);
  const [percent, setPercent] = useState(80);
  const [qualityMode, setQualityMode] = useState<CompressQualityMode>("smart");
  const [results, setResults] = useState<ItemResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [compareIndex, setCompareIndex] = useState(0);
  const [comparePos, setComparePos] = useState(50);
  const runSeq = useRef(0);

  const settingsKey = useMemo(
    () => [targetKb, format, sizeMode, maxWidth, percent, qualityMode].join("|"),
    [targetKb, format, sizeMode, maxWidth, percent, qualityMode],
  );

  // Upload claims usage once in FileDropzone. Recomputing locally after a
  // parameter change costs no server quota, so it never re-claims.
  useEffect(() => {
    if (!files.length) {
      setResults([]);
      return;
    }
    const seq = ++runSeq.current;
    const timer = setTimeout(async () => {
      setBusy(true);
      const target = Math.max(5, Math.min(20000, Math.round(targetKb) || defaultKb)) * 1024;
      const out: ItemResult[] = [];
      for (const file of files) {
        if (seq !== runSeq.current) return;
        try {
          const r = await compressImageToTarget(file, target, {
            format: formatFor(format, file),
            maxWidth: sizeMode === "width" ? Math.max(16, Math.round(maxWidth) || 1600) : undefined,
            scale: sizeMode === "percent" ? Math.max(5, Math.min(100, percent || 100)) / 100 : undefined,
            qualityMode,
            nameSuffix: `-${Math.round(target / 1024)}kb`,
          });
          out.push({
            file, ok: true, blob: r.blob, name: r.name,
            width: r.width, height: r.height,
            sourceWidth: r.sourceWidth, sourceHeight: r.sourceHeight,
            quality: r.quality,
          });
        } catch (error) {
          const unreached = error instanceof Error && error.message === "IMAGE_TARGET_UNREACHED";
          const unsupported = error instanceof Error && error.message === "IMAGE_OUTPUT_FORMAT_UNSUPPORTED";
          out.push({
            file, ok: false,
            errorZh: unreached
              ? "这个目标大小暂时达不到，请调大目标大小，或改用 JPG/WebP、缩小尺寸后再试。原图未修改。"
              : unsupported
                ? "当前浏览器不支持这种输出格式，请改用 JPG。"
                : "这张图片处理失败，请确认文件完整后重试。",
            errorEn: unreached
              ? "This target could not be reached. Raise the target, switch to JPG/WebP, or reduce dimensions. Your original is unchanged."
              : unsupported
                ? "This browser cannot encode that format. Try JPG."
                : "This image could not be processed. Check the file and try again.",
          });
        }
        if (seq === runSeq.current) setResults([...out]);
      }
      if (seq === runSeq.current) setBusy(false);
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, settingsKey]);

  const okResults = results.filter((r) => r.ok && r.blob && r.name);
  const compare = okResults[Math.min(compareIndex, Math.max(0, okResults.length - 1))];
  const [compareUrls, setCompareUrls] = useState<{ before: string; after: string } | null>(null);
  useEffect(() => {
    if (!compare?.blob) {
      setCompareUrls(null);
      return;
    }
    const before = URL.createObjectURL(compare.file);
    const after = URL.createObjectURL(compare.blob);
    setCompareUrls({ before, after });
    return () => {
      URL.revokeObjectURL(before);
      URL.revokeObjectURL(after);
    };
  }, [compare]);

  async function downloadZip() {
    if (!okResults.length || zipping) return;
    setZipping(true);
    try {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      const used = new Map<string, number>();
      for (const r of okResults) {
        let name = r.name!;
        const seen = used.get(name) ?? 0;
        used.set(name, seen + 1);
        if (seen > 0) {
          const dot = name.lastIndexOf(".");
          name = dot > 0 ? `${name.slice(0, dot)}-${seen + 1}${name.slice(dot)}` : `${name}-${seen + 1}`;
        }
        zip.file(name, r.blob!);
      }
      const blob = await zip.generateAsync({ type: "blob", compression: "STORE" });
      await downloadBlob(blob, `lingxifield-compressed-${Math.round(targetKb)}kb.zip`);
    } finally {
      setZipping(false);
    }
  }

  const chip = (active: boolean) =>
    `min-h-11 rounded-full border px-4 text-sm transition ${active ? "border-[var(--lx-line-strong)] bg-[var(--lx-soft)] font-semibold text-[var(--lx-ink)]" : "border-[var(--lx-line)] text-[var(--lx-muted)]"}`;
  const labelCls = "text-sm font-medium text-[var(--lx-ink)]";
  const inputCls = "mt-1 w-full rounded-lg border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2 text-sm text-[var(--lx-ink)] outline-none";

  return (
    <div className={styles.split}>
      <div className="space-y-3">
        <FileDropzone
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          multiple
          append
          maxFiles={MAX_FILES}
          maxSizeMB={MAX_SIZE_MB}
          files={files}
          onChange={setFiles}
          kind="image"
        />
        <p className="text-xs leading-5 text-[var(--lx-muted)]">
          {t(
            `支持 JPG / PNG / WebP，单文件上限 ${MAX_SIZE_MB}MB，一次最多 ${MAX_FILES} 张。全部在浏览器本地压缩，图片不上传。上传后自动压缩，改参数自动重算。`,
            `JPG / PNG / WebP, up to ${MAX_SIZE_MB}MB each, ${MAX_FILES} images at once. Everything runs locally in your browser; images are never uploaded. Compression starts automatically and updates when you change settings.`,
          )}
        </p>
        <p className="text-xs leading-5 text-[var(--lx-muted)]">
          {t(
            "登录后可使用每日免费次数；免费次数用完后需开通全场工具通用包，价格见",
            "Sign in to use your daily free turns. After that, an all-tools pass is required; see pricing on the",
          )}{" "}
          <Link className="underline underline-offset-2" href="/tools/pass">
            {t("通用包页面", "pass page")}
          </Link>
          {t("。同一批图片调整参数重新压缩不重复计次。", ". Re-compressing the same batch with new settings does not count again.")}
        </p>

        {compare && compareUrls && (
          <div className="space-y-2">
            <div className="relative overflow-hidden rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-soft)] select-none">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={compareUrls.before} alt={t("原图", "Original")} className="block max-h-[420px] w-full object-contain" draggable={false} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={compareUrls.after}
                alt={t("压缩结果", "Compressed")}
                className="absolute inset-0 h-full w-full object-contain"
                style={{ clipPath: `inset(0 0 0 ${comparePos}%)` }}
                draggable={false}
              />
              <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] text-white">{t("原图", "Before")} {kb(compare.file.size)}</span>
              <span className="absolute right-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] text-white">{t("结果", "After")} {kb(compare.blob!.size)}</span>
              <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow" style={{ left: `${comparePos}%` }} />
            </div>
            <input
              type="range" min={0} max={100} value={comparePos}
              onChange={(e) => setComparePos(Number(e.target.value))}
              aria-label={t("原图与结果对比", "Compare original and result")}
              className="w-full"
            />
            <p className="text-xs text-[var(--lx-muted)]">
              {compare.file.name} · {compare.sourceWidth}×{compare.sourceHeight} → {compare.width}×{compare.height}
              {compare.file.size > 0 && ` · ${t("减小", "saved")} ${Math.max(0, (1 - compare.blob!.size / compare.file.size) * 100).toFixed(1)}%`}
            </p>
          </div>
        )}
      </div>

      <div className={styles.settings}>
        <h2 className="font-semibold">{t("设置与输出", "Settings and output")}</h2>

        <div className="mt-4 space-y-2">
          <p className={labelCls}>{t("目标大小", "Target size")}</p>
          <div role="group" aria-label={t("常用目标大小", "Common target sizes")} className="flex flex-wrap gap-2">
            {TARGET_PRESETS.map((size) => (
              <button key={size} type="button" aria-pressed={targetKb === size} onClick={() => setTargetKb(size)} className={chip(targetKb === size)}>
                {size} KB
              </button>
            ))}
          </div>
          <label className="block text-sm text-[var(--lx-muted)]">
            {t("自定义目标 (KB)", "Custom target (KB)")}
            <EditableNumberInput
              type="number" min={5} max={20000} value={targetKb}
              onChange={(e) => setTargetKb(Number(e.target.value))}
              className={inputCls}
            />
          </label>
        </div>

        <div className="mt-4 space-y-2">
          <p className={labelCls}>{t("输出格式", "Output format")}</p>
          <div className="flex flex-wrap gap-2">
            {([
              ["keep", t("保持原格式", "Keep original")],
              ["jpeg", "JPG"],
              ["png", "PNG"],
              ["webp", "WebP"],
            ] as [FormatChoice, string][]).map(([value, text]) => (
              <button key={value} type="button" aria-pressed={format === value} onClick={() => setFormat(value)} className={chip(format === value)}>
                {text}
              </button>
            ))}
          </div>
          {format === "png" && (
            <p className="text-xs leading-5 text-[var(--lx-muted)]">
              {t("PNG 是无损格式，压到小目标主要靠缩小尺寸；照片类图片用 JPG 或 WebP 更容易达标。", "PNG is lossless, so small targets are reached mainly by shrinking dimensions. Photos reach targets more easily as JPG or WebP.")}
            </p>
          )}
        </div>

        <div className="mt-4 space-y-2">
          <p className={labelCls}>{t("尺寸缩放", "Resize")}</p>
          <div className="flex flex-wrap gap-2">
            {([
              ["original", t("原尺寸", "Original")],
              ["width", t("按宽度", "By width")],
              ["percent", t("按百分比", "By percent")],
            ] as [SizeMode, string][]).map(([value, text]) => (
              <button key={value} type="button" aria-pressed={sizeMode === value} onClick={() => setSizeMode(value)} className={chip(sizeMode === value)}>
                {text}
              </button>
            ))}
          </div>
          {sizeMode === "width" && (
            <label className="block text-sm text-[var(--lx-muted)]">
              {t("最大宽度 (px)", "Max width (px)")}
              <EditableNumberInput type="number" min={16} max={8000} value={maxWidth} onChange={(e) => setMaxWidth(Number(e.target.value))} className={inputCls} />
            </label>
          )}
          {sizeMode === "percent" && (
            <label className="block text-sm text-[var(--lx-muted)]">
              {t("缩放百分比 (%)", "Scale (%)")}
              <EditableNumberInput type="number" min={5} max={100} value={percent} onChange={(e) => setPercent(Number(e.target.value))} className={inputCls} />
            </label>
          )}
        </div>

        <div className="mt-4 space-y-2">
          <p className={labelCls}>{t("质量模式", "Quality mode")}</p>
          <div className="flex flex-wrap gap-2">
            {([
              ["smart", t("智能", "Smart")],
              ["quality", t("优先清晰", "Sharper")],
              ["size", t("优先体积", "Smaller")],
            ] as [CompressQualityMode, string][]).map(([value, text]) => (
              <button key={value} type="button" aria-pressed={qualityMode === value} onClick={() => setQualityMode(value)} className={chip(qualityMode === value)}>
                {text}
              </button>
            ))}
          </div>
          <p className="text-xs leading-5 text-[var(--lx-muted)]">
            {t("智能：自动平衡画质与尺寸。优先清晰：宁可缩小尺寸也保细节。优先体积：先降质量、尽量保留尺寸。", "Smart balances quality and dimensions. Sharper shrinks dimensions to protect detail. Smaller lowers quality first to keep dimensions.")}
          </p>
        </div>

        <div className="mt-5 space-y-3" aria-live="polite">
          {busy && <p className="text-sm text-[var(--lx-muted)]">{t("正在本地压缩…", "Compressing locally…")}</p>}
          {!files.length && (
            <p className="text-sm leading-6 text-[var(--lx-muted)]">
              {t(`选择图片后会立刻按 ≤${defaultKb}KB 自动压缩；也可以先改上面的目标大小、格式和尺寸。`, `Pick images and they compress to ≤${defaultKb}KB right away, or adjust target, format and size first.`)}
            </p>
          )}
          {results.map((r) => (
            <div key={`${r.file.name}-${r.file.size}-${r.file.lastModified}`} className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-3 text-sm">
              <p className="break-all font-medium text-[var(--lx-ink)]">{r.ok ? r.name : r.file.name}</p>
              {r.ok ? (
                <>
                  <p className="mt-1 text-[var(--lx-muted)]">
                    {kb(r.file.size)} → <strong className="text-[var(--lx-ink)]">{kb(r.blob!.size)}</strong>
                    {r.file.size > 0 && ` · ${t("减小", "saved")} ${Math.max(0, (1 - r.blob!.size / r.file.size) * 100).toFixed(1)}%`}
                    {` · ${r.sourceWidth}×${r.sourceHeight} → ${r.width}×${r.height}`}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" onClick={() => void downloadBlob(r.blob!, r.name!)} className="min-h-11 rounded-xl bg-[#5143d6] px-4 py-2 text-sm font-semibold text-white">
                      {t("保存文件", "Save file")}
                    </button>
                    <button type="button" onClick={() => setCompareIndex(okResults.indexOf(r))} className="min-h-11 rounded-xl border border-[var(--lx-line)] px-4 py-2 text-sm text-[var(--lx-ink)]">
                      {t("对比画质", "Compare")}
                    </button>
                  </div>
                </>
              ) : (
                <p role="alert" className="mt-1 leading-6 text-[var(--lx-danger)]">{lang === "zh" ? r.errorZh : r.errorEn}</p>
              )}
            </div>
          ))}
          {okResults.length > 1 && (
            <button type="button" disabled={zipping || busy} onClick={() => void downloadZip()} className="min-h-11 w-full rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm font-semibold text-[var(--lx-bg)] disabled:opacity-40">
              {zipping ? t("正在打包…", "Packing…") : t(`全部打包 ZIP 下载（${okResults.length} 张）`, `Download all as ZIP (${okResults.length})`)}
            </button>
          )}
          {files.length > 0 && (
            <button type="button" onClick={() => { setFiles([]); setResults([]); }} className="min-h-11 rounded-xl border border-[var(--lx-line)] px-4 py-2 text-sm text-[var(--lx-muted)]">
              {t("清空重选", "Clear and restart")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
