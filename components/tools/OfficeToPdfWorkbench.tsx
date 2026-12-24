"use client";
import { useState } from "react";
import Link from "next/link";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import type { ToolResultFile } from "@/lib/tools/types";
import { OFFICE_ACCEPT, convertOfficeFile } from "@/lib/tools/office-to-pdf/convert";

/* Office 转 PDF：浏览器本地转换，文件不上传。
   免费规则人话明示；批量打包 ZIP；页面预览所见即所得。 */
export default function OfficeToPdfWorkbench() {
  const [files, setFiles] = useState<File[]>([]);
  const [landscape, setLandscape] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [results, setResults] = useState<ToolResultFile[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);

  async function run() {
    if (!files.length || busy) return;
    setBusy(true); setError(""); setResults([]); setPreviews([]); setWarnings([]);
    try {
      const outs: ToolResultFile[] = []; const warns: string[] = []; let firstPreviews: string[] = [];
      for (const file of files) {
        const r = await convertOfficeFile(file, landscape, setStage);
        outs.push({ name: r.name, blob: r.blob, mime: "application/pdf", size: r.blob.size });
        if (r.warning) warns.push(`${file.name}：${r.warning}`);
        if (!firstPreviews.length) firstPreviews = r.previewUrls;
      }
      if (outs.length > 1) {
        setStage("正在打包 ZIP…");
        const JSZip = (await import("jszip")).default as any;
        const zip = new JSZip();
        for (const o of outs) zip.file(o.name, o.blob);
        const blob = await zip.generateAsync({ type: "blob" });
        outs.push({ name: "office-to-pdf.zip", blob, mime: "application/zip", size: blob.size });
      }
      setResults(outs); setWarnings(warns); setPreviews(firstPreviews);
      setStage(`完成，共 ${files.length} 个文件。下载前可先看下方页面预览。`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "转换失败，请确认文件完整后重试。");
      setStage("");
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-[var(--lx-soft)] p-3 text-sm leading-6 text-[var(--lx-muted)]">
        免费规则：每个工具每账户每 IP 免费 1 次（管理员每天每工具 10 次）；超出后开通全场工具包更划算，
        7 天 29 元 / 30 天 99 元，100+ 工具随便用。文件只在你的浏览器里转换，不上传服务器。
        支持 DOCX、PPTX、XLSX、ODT/ODS/ODP、CSV、TXT、RTF，最多 20 个批量打包 ZIP；
        旧版 DOC/PPT/XLS 可提取文字，另存为新版格式后版式更完整。
      </div>
      <FileDropzone accept={OFFICE_ACCEPT} multiple append maxFiles={20} maxSizeMB={50}
        files={files} onChange={f => { setFiles(f); setResults([]); setError(""); }} disabled={busy} kind="file" />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" disabled={busy} checked={landscape} onChange={e => setLandscape(e.target.checked)} />
        横向 A4（宽表格、演示文稿更合适；PPTX 默认横向）
      </label>
      <div className="rounded-xl bg-[var(--lx-soft)] p-3 text-xs leading-5 text-[var(--lx-muted)]">
        版式说明：浏览器本地排版，标题、段落、表格、图片尽量保留；复杂分栏、浮动图文和特殊字体不保证与原稿 1:1，
        重要文件请对照预览核对。转换后需要签名，可直接去
        <Link href="/tools/e-sign-pdf" className="underline"> PDF 电子签名</Link>，
        需要合并多个 PDF 可去<Link href="/tools/pdf-merge-split" className="underline"> PDF 合并</Link>。
      </div>
      <button type="button" disabled={busy || !files.length} onClick={() => void run()}
        className="min-h-11 rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-[var(--lx-bg)] disabled:opacity-40">
        {busy ? "转换中…" : `开始转换${files.length ? `（${files.length} 个文件）` : ""}`}
      </button>
      {stage && <p className="text-sm text-[var(--lx-muted)]">{stage}</p>}
      {warnings.map(w => <p key={w} className="text-sm text-[var(--lx-muted)]">⚠ {w}</p>)}
      {previews.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium">页面预览（第一个文件前 {previews.length} 页）</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {previews.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={src} alt={`第 ${i + 1} 页预览`} className="w-full rounded-lg border border-[var(--lx-line)]" />
            ))}
          </div>
        </div>
      )}
      {results.length > 0 && (
        <ResultPanel sourceSlug="office-to-pdf" files={results}
          messageZh="PDF 已生成；批量转换可下载 ZIP 打包文件。"
          messageEn="PDF ready. Batch conversions include a ZIP package." />
      )}
      {error && <p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}
    </div>
  );
}
