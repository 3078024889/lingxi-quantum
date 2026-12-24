"use client";

import ToolUiText,{useToolUiCopy} from "@/components/tools/ToolUiText";
import { useMemo, useState } from "react";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import type { ToolResultFile } from "@/lib/tools/types";
import { openPdf } from "@/lib/tools/pdf-render-client";
import { spreadsheetText } from "@/lib/tools/shared/calendar-contact";
import Link from "next/link";
import { pageToBlocks } from "@/lib/tools/shared/pdf-layout";
import { blocksToText, classifyDocError } from "@/lib/tools/shared/doc-extract";

type Hit = {
  file: string;
  page: number;
  count: number;
  snippet: string;
};

function csvCell(value: string | number) {
  return `"${spreadsheetText(String(value).replace(/\r?\n/g, " ")).replace(/"/g, '""')}"`;
}

async function findHits(text: string, query: string, caseSensitive: boolean, regexMode: boolean, wholeWord = false) {
  if (!query) return { count: 0, index: -1 };

  if (regexMode) {
    // Keep expensive expressions off the UI thread and terminate them if needed.
    const worker = new Worker(new URL("../../lib/tools/workers/pdf-search.worker.ts", import.meta.url));
    try {
      return await new Promise<{count:number;index:number}>((resolve,reject)=>{
        const timer=setTimeout(()=>{worker.terminate();reject(new Error("SEARCH_TIMEOUT"));},1500);
        worker.onmessage=event=>{clearTimeout(timer);event.data.error?reject(new Error("SEARCH_EXPRESSION")):resolve(event.data);};
        worker.onerror=()=>{clearTimeout(timer);reject(new Error("SEARCH_WORKER"));};
        worker.postMessage({text,query,caseSensitive});
      });
    } finally { worker.terminate(); }
  }

  if (wholeWord) {
    const esc = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(?<![\\p{L}\\p{N}_])${esc}(?![\\p{L}\\p{N}_])`, caseSensitive ? "gu" : "giu");
    let count = 0, first = -1;
    for (const m of text.matchAll(re)) { if (first < 0) first = m.index ?? 0; count++; }
    return { count, index: first };
  }
  const haystack = caseSensitive ? text : text.toLocaleLowerCase();
  const needle = caseSensitive ? query : query.toLocaleLowerCase();
  let count = 0;
  let cursor = 0;
  let first = -1;

  while (needle && cursor <= haystack.length) {
    const index = haystack.indexOf(needle, cursor);
    if (index < 0) break;
    if (first < 0) first = index;
    count++;
    cursor = index + Math.max(1, needle.length);
  }

  return { count, index: first };
}

function snippetAround(text: string, index: number, length: number) {
  if (index < 0) return "";
  const start = Math.max(0, index - 80);
  const end = Math.min(text.length, index + Math.max(1, length) + 120);
  return (start > 0 ? "…" : "") + text.slice(start, end).replace(/\s+/g, " ").trim() + (end < text.length ? "…" : "");
}

function highlight(snippet: string, query: string, caseSensitive: boolean, regexMode: boolean) {
  if (!query.trim()) return snippet;
  try {
    const pattern = regexMode ? query : query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const parts = snippet.split(new RegExp(`(${pattern})`, caseSensitive ? "g" : "gi"));
    return parts.map((part, i) => i % 2 === 1
      ? <mark key={i} className="rounded bg-yellow-200 px-0.5 text-inherit dark:bg-yellow-500/40">{part}</mark>
      : <span key={i}>{part}</span>);
  } catch { return snippet; }
}

export default function PdfSearchWorkbench() {
 const toolUiCopy=useToolUiCopy();

  const [files, setFiles] = useState<File[]>([]);
  const [query, setQuery] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [regexMode, setRegexMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [searched, setSearched] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [noTextFiles, setNoTextFiles] = useState<string[]>([]);
  const [failedFiles, setFailedFiles] = useState<string[]>([]);
  const cancelRef = useMemo(() => ({ current: false }), []);
  function clearSearch() { setHits([]); setError(""); setStage(""); setSearched(false); setNoTextFiles([]); setFailedFiles([]); }

  const totalMatches = useMemo(
    () => hits.reduce((sum, hit) => sum + hit.count, 0),
    [hits],
  );

  const exportFiles = useMemo<ToolResultFile[]>(() => {
    if (!hits.length) return [];
    const rows = [
      ["file", "page", "matches", "snippet"],
      ...hits.map((hit) => [hit.file, hit.page, hit.count, hit.snippet]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const txt = hits.map((h) => `${h.file} · p.${h.page} · ${h.count}\n${h.snippet}`).join("\n\n");
    const txtBlob = new Blob([txt], { type: "text/plain;charset=utf-8" });
    return [
      { name: "pdf-search-results.csv", blob, mime: "text/csv", size: blob.size },
      { name: "pdf-search-results.txt", blob: txtBlob, mime: "text/plain", size: txtBlob.size },
    ];
  }, [hits]);

  async function run() {
    if (!query.trim()) return;
    setBusy(true); setError(""); setHits([]); setSearched(false);
    setNoTextFiles([]); setFailedFiles([]); cancelRef.current = false;
    const output: Hit[] = [], noText: string[] = [], failed: string[] = [];
    try {
      if (regexMode) new RegExp(query, caseSensitive ? "g" : "gi");
    } catch {
      setBusy(false);
      setError(toolUiCopy("搜索表达式写错了，请检查括号和符号，或关掉「正则表达式」按普通关键词搜。"));
      return;
    }
    for (let fileIndex = 0; fileIndex < files.length && !cancelRef.current; fileIndex++) {
      let pdf: any;
      try {
        pdf = await openPdf(files[fileIndex]);
        let fileChars = 0;
        for (let pageNumber = 1; pageNumber <= pdf.numPages && !cancelRef.current; pageNumber++) {
          setStage(`${fileIndex + 1}/${files.length} · ${files[fileIndex].name} · page ${pageNumber}/${pdf.numPages}`);
          const page = await pdf.getPage(pageNumber);
          const content = await page.getTextContent();
          const text = blocksToText(pageToBlocks(content, page.getViewport({ scale: 1 }).width).blocks)
            .replace(/\s+/g, " ").trim();
          fileChars += text.length;
          const result = await findHits(text, query, caseSensitive, regexMode, wholeWord);
          if (result.count > 0) output.push({ file: files[fileIndex].name, page: pageNumber, count: result.count, snippet: snippetAround(text, result.index, query.length) });
        }
        if (fileChars < 20) noText.push(files[fileIndex].name);
      } catch (e) {
        const kind = classifyDocError(e);
        failed.push(files[fileIndex].name + (kind === "encrypted" ? toolUiCopy("（有打开密码，先解锁再搜）") : toolUiCopy("（读不了，可能已损坏）")));
      } finally { pdf?.destroy?.(); }
    }
    setHits(output); setNoTextFiles(noText); setFailedFiles(failed);
    setSearched(true); setStage(""); setBusy(false);
  }

  return (
    <div className="space-y-4">
      <FileDropzone
        accept="application/pdf,.pdf"
        multiple
        append
        maxFiles={50}
        maxSizeMB={200}
        files={files}
        onChange={(next) => {
          setFiles(next);
          clearSearch();
        }}
        disabled={busy}
        authorize={false}
        normalizeDocuments={false}
        kind="pdf"
      />

      <input
        value={query}
        disabled={busy}
        onChange={(event) => { setQuery(event.target.value); clearSearch(); }}
        placeholder={toolUiCopy("输入姓名、合同编号、关键词或正则表达式…")}
        onKeyDown={(e) => { if (e.key === "Enter" && files.length && query.trim() && !busy) void run(); }}
        className="w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-4 py-3"
      />

      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={caseSensitive}
            disabled={busy}
            onChange={(event) => { setCaseSensitive(event.target.checked); clearSearch(); }}
          />
          <ToolUiText text="区分大小写" />
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={regexMode}
            disabled={busy}
            onChange={(event) => { setRegexMode(event.target.checked); clearSearch(); }}
          />
          <ToolUiText text="正则表达式" />
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={wholeWord} disabled={busy || regexMode}
            onChange={(event) => { setWholeWord(event.target.checked); clearSearch(); }} />
          <ToolUiText text="整词匹配" />
        </label>
      </div>

      <button
        disabled={!files.length || !query.trim() || busy}
        onClick={run}
        className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-40"
      >
        <ToolUiText text={busy ? "正在搜索…" : "搜索所有 PDF"} />
      </button>
      {busy && <button type="button" onClick={() => { cancelRef.current = true; }}
        className="ml-3 min-h-11 rounded-xl border border-[var(--lx-line)] px-4 py-2.5 text-sm">
        <ToolUiText text="停止搜索" /></button>}

      {stage && <p className="text-sm text-[var(--lx-muted)]">{stage}</p>}

      {hits.length > 0 && (
        <>
          <div className="rounded-xl bg-[var(--lx-soft)] p-4 text-sm">
            <ToolUiText text="找到" /> <b>{totalMatches}</b> <ToolUiText text="处匹配，分布在" /> <b>{hits.length}</b> <ToolUiText text="个页面。" />
          </div>

          <div className="space-y-2">
            {hits.slice(0, 200).map((hit, index) => (
              <article
                key={`${hit.file}-${hit.page}-${index}`}
                className="rounded-xl border border-[var(--lx-line)] p-3"
              >
                <div className="text-sm font-medium">
                  {hit.file} <ToolUiText text="· 第" /> {hit.page} <ToolUiText text="页 ·" /> {hit.count} <ToolUiText text="处" />
                </div>
                <p className="mt-1 text-xs leading-5 text-[var(--lx-muted)]">
                  {highlight(hit.snippet, query, caseSensitive, regexMode)}
                </p>
              </article>
            ))}
          </div>

          <ResultPanel
            sourceSlug="pdf-search"
            files={exportFiles}
            messageZh="搜索结果可导出为 CSV。"
            messageEn="Search results can be exported as CSV."
          />
        </>
      )}

      {searched && !busy && query.trim() && files.length > 0 && hits.length === 0 && !error && (
        <p className="text-sm text-[var(--lx-muted)]">
          <ToolUiText text="没有找到匹配。如果是扫描件，请先用 PDF OCR 识别文字。" />
        </p>
      )}

      {noTextFiles.length > 0 && <p className="text-sm text-[var(--lx-muted)]">
        <ToolUiText text="这些文件几乎没有文字层，像是扫描件，搜不到内容：" />{noTextFiles.join("、")}{" "}
        <Link href="/tools/pdf-ocr" className="underline underline-offset-2">PDF OCR</Link></p>}
      {failedFiles.length > 0 && <p className="text-sm text-[var(--lx-danger)]">
        <ToolUiText text="这些文件没搜成，其余结果不受影响：" />{failedFiles.join("、")}{" "}
        <Link href="/tools/pdf-unlock" className="underline underline-offset-2"><ToolUiText text="PDF 解锁" /></Link></p>}
      {hits.length > 200 && <p className="text-sm text-[var(--lx-muted)]"><ToolUiText text="命中太多，页面只显示前 200 个页面，完整结果在导出的 CSV/TXT 里。" /></p>}
      {error && <p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}
    </div>
  );
}
