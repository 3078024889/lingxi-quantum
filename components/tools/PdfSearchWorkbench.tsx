"use client";

import ToolUiText,{useToolUiCopy} from "@/components/tools/ToolUiText";
import { useMemo, useState } from "react";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import type { ToolResultFile } from "@/lib/tools/types";
import { openPdf } from "@/lib/tools/pdf-render-client";
import { spreadsheetText } from "@/lib/tools/shared/calendar-contact";

type Hit = {
  file: string;
  page: number;
  count: number;
  snippet: string;
};

function csvCell(value: string | number) {
  return `"${spreadsheetText(String(value).replace(/\r?\n/g, " ")).replace(/"/g, '""')}"`;
}

async function findHits(text: string, query: string, caseSensitive: boolean, regexMode: boolean) {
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

export default function PdfSearchWorkbench() {
 const toolUiCopy=useToolUiCopy();

  const [files, setFiles] = useState<File[]>([]);
  const [query, setQuery] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [regexMode, setRegexMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [unreadable, setUnreadable] = useState<string[]>([]);
  const [hits, setHits] = useState<Hit[]>([]);
  const [searched, setSearched] = useState(false);
  function clearSearch() { setHits([]); setError(""); setStage(""); setSearched(false); setUnreadable([]); }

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
    return [{ name: "pdf-search-results.csv", blob, mime: "text/csv", size: blob.size }];
  }, [hits]);

  async function run() {
    if (!query.trim()) return;

    setBusy(true);
    setError("");
    setHits([]);
    setSearched(false);
    setUnreadable([]);

    try {
      if (regexMode) new RegExp(query, caseSensitive ? "g" : "gi");
      const output: Hit[] = [];
      const skipped: string[] = [];

      for (let fileIndex = 0; fileIndex < files.length; fileIndex++) {
        const file = files[fileIndex];
        const pdf = await openPdf(file).catch(() => null);
        if (!pdf) {
          skipped.push(file.name);
          continue;
        }

        try {
          for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
            setStage(`${fileIndex + 1}/${files.length} · page ${pageNumber}/${pdf.numPages}`);
            const page = await pdf.getPage(pageNumber);
            const content = await page.getTextContent();
            const text = (content.items || [])
              .map((item: any) => String(item.str || ""))
              .join(" ")
              .replace(/\s+/g, " ")
              .trim();

            const result = await findHits(text, query, caseSensitive, regexMode);
            if (result.count > 0) {
              output.push({
                file: file.name,
                page: pageNumber,
                count: result.count,
                snippet: snippetAround(text, result.index, query.length),
              });
            }
          }
        } finally {
          await pdf.destroy();
        }
      }

      setHits(output);
      setUnreadable(skipped);
      setSearched(skipped.length < files.length);
      setStage("");
    } catch {
      setStage("");
      setError(
        regexMode
          ? toolUiCopy("搜索未完成，请检查搜索表达式或换个关键词。")
          : toolUiCopy("未能读取这个 PDF，请检查文件后重试。"),
      );
    } finally {
      setBusy(false);
    }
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
        kind="pdf"
      />

      <input
        value={query}
        disabled={busy}
        onChange={(event) => { setQuery(event.target.value); clearSearch(); }}
        placeholder={toolUiCopy("输入姓名、合同编号、关键词或正则表达式…")}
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
      </div>

      <button
        disabled={!files.length || !query.trim() || busy}
        onClick={run}
        className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-40"
      >
        <ToolUiText text={busy ? "正在搜索…" : "搜索所有 PDF"} />
      </button>

      {stage && <p className="text-sm text-[var(--lx-muted)]">{stage}</p>}
      {unreadable.length>0&&<p role="status" className="break-words text-sm text-[var(--lx-danger)]"><ToolUiText text="未能读取以下 PDF" /> · {unreadable.join(', ')}</p>}

      {hits.length > 0 && (
        <>
          <div className="rounded-xl bg-[var(--lx-soft)] p-4 text-sm">
            <ToolUiText text="找到" /> <b>{totalMatches}</b> <ToolUiText text="处匹配，分布在" /> <b>{hits.length}</b> <ToolUiText text="个页面。" />
          </div>

          <div className="space-y-2">
            {hits.map((hit, index) => (
              <article
                key={`${hit.file}-${hit.page}-${index}`}
                className="rounded-xl border border-[var(--lx-line)] p-3"
              >
                <div className="text-sm font-medium">
                  {hit.file} <ToolUiText text="· 第" /> {hit.page} <ToolUiText text="页 ·" /> {hit.count} <ToolUiText text="处" />
                </div>
                <p className="mt-1 text-xs leading-5 text-[var(--lx-muted)]">
                  {hit.snippet}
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
          <ToolUiText text="当前文本层没有找到匹配。扫描 PDF 请先使用 PDF OCR。" />
        </p>
      )}

      {error && <p className="text-sm text-[var(--lx-danger)]">{error}</p>}
    </div>
  );
}
