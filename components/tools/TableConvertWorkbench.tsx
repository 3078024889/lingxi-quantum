"use client";
/* 表格转换极致版：Excel→CSV / CSV→Excel 专属工作台。
   全免费不限次、浏览器本地处理；编码默认 UTF-8 BOM（Excel 打开不乱码并明示）、
   分隔符可选、多工作表勾选、转换前预览前 10 行。 */
import { useEffect, useState } from "react";
import { useLingxiLang, type LingxiLang } from "@/lib/lingxi-i18n";
import FileDropzone from "./FileDropzone";
import ResultPanel from "./ResultPanel";
import type { ToolMeta, ToolResultFile } from "@/lib/tools/types";
import {
  delimitedToXlsx, inspectDelimited, inspectXlsx, xlsxToCsvFiles,
  type DelimitedInspect, type XlsxSheetInfo,
} from "@/lib/tools/shared/office-convert";
import type { CsvEncoding, Delimiter } from "@/lib/tools/shared/table-convert";
import styles from "./ToolWorkspace.module.css";

const COPY: Record<string, Record<LingxiLang, string>> = {
  free: {
    zh: "免费不限次 · 在浏览器本地处理，文件不上传", en: "Free, unlimited · processed locally, nothing uploaded",
    ja: "無料・無制限 · ブラウザ内で処理、アップロードなし", ko: "무료 무제한 · 브라우저에서 처리, 업로드 없음",
    fr: "Gratuit illimité · traitement local, aucun envoi", de: "Kostenlos unbegrenzt · lokal, kein Upload",
    es: "Gratis ilimitado · proceso local, sin subir archivos", pt: "Grátis ilimitado · processo local, sem upload",
    ar: "مجاني بلا حدود · معالجة محلية دون رفع",
  },
  encoding: {
    zh: "文件编码", en: "Encoding", ja: "文字コード", ko: "인코딩", fr: "Encodage",
    de: "Kodierung", es: "Codificación", pt: "Codificação", ar: "الترميز",
  },
  bomNote: {
    zh: "默认 UTF-8（带 BOM 标记）：中文 Excel 双击打开不乱码。老系统需要时可选 GBK。",
    en: "Default UTF-8 with BOM so Excel opens it without garbled text. Choose GBK for legacy systems.",
    ja: "既定は BOM 付き UTF-8。Excel で文字化けしません。旧システム向けに GBK も選べます。",
    ko: "기본값은 BOM 포함 UTF-8로 Excel에서 깨지지 않습니다. 구형 시스템용 GBK도 선택 가능합니다.",
    fr: "UTF-8 avec BOM par défaut : Excel l’ouvre sans caractères illisibles. GBK pour les anciens systèmes.",
    de: "Standard UTF-8 mit BOM, damit Excel ohne Zeichensalat öffnet. GBK für Altsysteme.",
    es: "UTF-8 con BOM por defecto: Excel lo abre sin caracteres raros. GBK para sistemas antiguos.",
    pt: "UTF-8 com BOM por padrão: o Excel abre sem caracteres estranhos. GBK para sistemas antigos.",
    ar: "UTF-8 مع BOM افتراضيًا حتى يفتحه Excel دون تشويش. اختر GBK للأنظمة القديمة.",
  },
  delimiter: {
    zh: "分隔符", en: "Delimiter", ja: "区切り文字", ko: "구분자", fr: "Séparateur",
    de: "Trennzeichen", es: "Delimitador", pt: "Delimitador", ar: "الفاصل",
  },
  sheets: {
    zh: "选择要导出的工作表", en: "Sheets to export", ja: "書き出すシート", ko: "내보낼 시트",
    fr: "Feuilles à exporter", de: "Zu exportierende Blätter", es: "Hojas a exportar",
    pt: "Planilhas a exportar", ar: "الأوراق المراد تصديرها",
  },
  preview: {
    zh: "预览前 10 行", en: "Preview (first 10 rows)", ja: "プレビュー（先頭10行）", ko: "미리보기(처음 10행)",
    fr: "Aperçu (10 premières lignes)", de: "Vorschau (erste 10 Zeilen)", es: "Vista previa (10 primeras filas)",
    pt: "Prévia (10 primeiras linhas)", ar: "معاينة (أول 10 صفوف)",
  },
  detected: {
    zh: "识别为", en: "Detected", ja: "検出", ko: "감지됨", fr: "Détecté",
    de: "Erkannt", es: "Detectado", pt: "Detectado", ar: "تم التعرف",
  },
  infer: {
    zh: "数字、日期自动还原为真类型（编号、身份证号保持文本）",
    en: "Numbers and dates become real values (IDs and phone numbers stay text)",
    ja: "数値・日付は実型に変換（番号類は文字列のまま）", ko: "숫자·날짜는 실제 값으로 변환(번호류는 텍스트 유지)",
    fr: "Nombres et dates convertis en vraies valeurs (identifiants en texte)",
    de: "Zahlen und Daten werden echte Werte (IDs bleiben Text)",
    es: "Números y fechas como valores reales (identificadores como texto)",
    pt: "Números e datas como valores reais (identificadores como texto)",
    ar: "الأرقام والتواريخ قيم حقيقية (المعرفات تبقى نصًا)",
  },
  skipEmpty: {
    zh: "跳过空白行", en: "Skip empty rows", ja: "空行をスキップ", ko: "빈 행 건너뛰기",
    fr: "Ignorer les lignes vides", de: "Leere Zeilen überspringen", es: "Omitir filas vacías",
    pt: "Ignorar linhas vazias", ar: "تخطي الصفوف الفارغة",
  },
  run: {
    zh: "开始转换", en: "Convert", ja: "変換する", ko: "변환하기", fr: "Convertir",
    de: "Umwandeln", es: "Convertir", pt: "Converter", ar: "تحويل",
  },
  working: {
    zh: "转换中…", en: "Converting…", ja: "変換中…", ko: "변환 중…", fr: "Conversion…",
    de: "Wird umgewandelt…", es: "Convirtiendo…", pt: "Convertendo…", ar: "جارٍ التحويل…",
  },
  failed: {
    zh: "这次没有完成。请确认文件能正常打开、没有加密，再重试。",
    en: "This did not finish. Check the file opens normally and is not encrypted, then retry.",
    ja: "完了しませんでした。ファイルが開け、暗号化されていないか確認してください。",
    ko: "완료하지 못했습니다. 파일이 열리고 암호화되지 않았는지 확인하세요.",
    fr: "Échec. Vérifiez que le fichier s’ouvre et n’est pas chiffré, puis réessayez.",
    de: "Nicht abgeschlossen. Prüfen Sie, ob die Datei öffnet und nicht verschlüsselt ist.",
    es: "No se completó. Comprueba que el archivo abre y no está cifrado.",
    pt: "Não concluído. Verifique se o arquivo abre e não está criptografado.",
    ar: "لم يكتمل. تحقق من فتح الملف وعدم تشفيره ثم حاول مجددًا.",
  },
  hidden: {
    zh: "隐藏表", en: "hidden", ja: "非表示", ko: "숨김", fr: "masquée",
    de: "ausgeblendet", es: "oculta", pt: "oculta", ar: "مخفية",
  },
};
const c = (lang: LingxiLang, key: string) => COPY[key][lang] || COPY[key].en;

function PreviewTable({ rows }: { rows: string[][] }) {
  if (!rows.length) return null;
  const width = Math.min(12, Math.max(...rows.map((r) => r.length)));
  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--lx-line)]">
      <table className="min-w-full text-left text-xs">
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className={i === 0 ? "bg-[var(--lx-soft)] font-semibold" : ""}>
              {Array.from({ length: width }, (_, j) => (
                <td key={j} className="max-w-40 truncate border-b border-[var(--lx-line)] px-2 py-1.5 text-[var(--lx-ink)]">
                  {row[j] ?? ""}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function TableConvertWorkbench({ tool }: { tool: ToolMeta }) {
  const { lang } = useLingxiLang();
  const isXlsxToCsv = tool.slug === "xlsx-to-csv";
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<ToolResultFile[]>([]);
  const [encoding, setEncoding] = useState<CsvEncoding>("utf8-bom");
  const [readEncoding, setReadEncoding] = useState<"auto" | "utf8" | "gbk">("auto");
  const [delimiter, setDelimiter] = useState<"auto" | Delimiter>("auto");
  const [inferTypes, setInferTypes] = useState(true);
  const [skipEmpty, setSkipEmpty] = useState(false);
  const [sheets, setSheets] = useState<XlsxSheetInfo[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [previewSheet, setPreviewSheet] = useState("");
  const [delimitedInfo, setDelimitedInfo] = useState<DelimitedInspect | null>(null);

  // 选文件后立即解析预览（只看第一个文件；批量转换时其余文件用同一设置）
  useEffect(() => {
    let cancelled = false;
    setResults([]); setError(""); setSheets([]); setDelimitedInfo(null);
    const first = files[0];
    if (!first) return;
    (async () => {
      try {
        if (isXlsxToCsv) {
          const info = await inspectXlsx(first);
          if (cancelled) return;
          setSheets(info);
          setPicked(new Set(info.filter((s) => s.state === "visible").map((s) => s.name)));
          setPreviewSheet(info.find((s) => s.state === "visible")?.name ?? info[0]?.name ?? "");
        } else {
          const info = await inspectDelimited(first, { encoding: readEncoding, delimiter });
          if (!cancelled) setDelimitedInfo(info);
        }
      } catch {
        if (!cancelled) setError(c(lang, "failed"));
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, isXlsxToCsv, readEncoding, delimiter]);

  async function run() {
    setBusy(true); setError(""); setResults([]);
    try {
      const out: ToolResultFile[] = [];
      for (const file of files) {
        if (isXlsxToCsv) {
          const converted = await xlsxToCsvFiles(file, {
            sheets: files.length === 1 && picked.size ? [...picked] : undefined,
            delimiter: delimiter === "auto" ? "," : delimiter,
            encoding,
            skipEmptyRows: skipEmpty,
          });
          for (const item of converted) {
            out.push({ name: item.name, blob: item.blob, mime: "text/csv", size: item.blob.size });
          }
        } else {
          const item = await delimitedToXlsx(file, { encoding: readEncoding, delimiter, inferTypes });
          out.push({
            name: item.name, blob: item.blob, size: item.blob.size,
            mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          });
        }
      }
      setResults(out);
    } catch {
      setError(c(lang, "failed"));
    } finally {
      setBusy(false);
    }
  }

  const selectClass = "rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2 text-sm text-[var(--lx-ink)]";
  const previewRows = isXlsxToCsv
    ? sheets.find((s) => s.name === previewSheet)?.preview ?? []
    : delimitedInfo?.preview ?? [];

  return (
    <div className={styles.split}>
      <div className="space-y-3">
        <p className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-4 py-3 text-sm font-medium text-[var(--lx-ink)]">
          {c(lang, "free")}
        </p>
        <FileDropzone
          accept={tool.accept || "*/*"}
          multiple append
          maxFiles={tool.maxFiles || 20}
          maxSizeMB={tool.maxSizeMB || 80}
          files={files}
          onChange={setFiles}
          disabled={busy}
          authorize={false}
          normalizeDocuments={false}
        />
        {!!files.length && (
          <ul className="text-sm text-[var(--lx-muted)]">
            {files.map((f, i) => <li key={i} className="break-all">{f.name}</li>)}
          </ul>
        )}
      </div>
      <div className={`${styles.settings} space-y-4`}>
        {isXlsxToCsv ? (
          <>
            <label className="block text-sm text-[var(--lx-muted)]">
              {c(lang, "encoding")}
              <select value={encoding} disabled={busy} onChange={(e) => setEncoding(e.target.value as CsvEncoding)} className={`${selectClass} mt-1 block w-full`}>
                <option value="utf8-bom">UTF-8（BOM）</option>
                <option value="utf8">UTF-8</option>
                <option value="gbk">GBK</option>
                <option value="utf16le-bom">UTF-16LE（BOM）</option>
              </select>
            </label>
            <p className="text-xs leading-5 text-[var(--lx-muted)]">{c(lang, "bomNote")}</p>
          </>
        ) : (
          <label className="block text-sm text-[var(--lx-muted)]">
            {c(lang, "encoding")}
            <select value={readEncoding} disabled={busy} onChange={(e) => setReadEncoding(e.target.value as typeof readEncoding)} className={`${selectClass} mt-1 block w-full`}>
              <option value="auto">Auto（UTF-8 / GBK）</option>
              <option value="utf8">UTF-8</option>
              <option value="gbk">GBK</option>
            </select>
          </label>
        )}
        <label className="block text-sm text-[var(--lx-muted)]">
          {c(lang, "delimiter")}
          <select value={delimiter} disabled={busy} onChange={(e) => setDelimiter(e.target.value as typeof delimiter)} className={`${selectClass} mt-1 block w-full`}>
            <option value="auto">Auto</option>
            <option value=",">, </option>
            <option value=";">;</option>
            <option value={"\t"}>Tab</option>
            <option value="|">|</option>
          </select>
        </label>
        {delimitedInfo && (
          <p className="text-xs text-[var(--lx-muted)]">
            {c(lang, "detected")}: {delimitedInfo.encoding.toUpperCase()} ·{" "}
            {delimitedInfo.delimiter === "\t" ? "Tab" : delimitedInfo.delimiter} ·{" "}
            {delimitedInfo.rows} × {delimitedInfo.columns}
          </p>
        )}
        {isXlsxToCsv && sheets.length > 0 && (
          <fieldset className="space-y-2">
            <legend className="text-sm text-[var(--lx-muted)]">{c(lang, "sheets")}</legend>
            {sheets.map((sheet) => (
              <label key={sheet.name} className="flex items-center gap-2 text-sm text-[var(--lx-ink)]">
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={picked.has(sheet.name)}
                  onChange={(e) => {
                    setPicked((prev) => {
                      const next = new Set(prev);
                      if (e.target.checked) next.add(sheet.name); else next.delete(sheet.name);
                      return next;
                    });
                    setPreviewSheet(sheet.name);
                  }}
                />
                <button type="button" className="underline-offset-2 hover:underline" onClick={() => setPreviewSheet(sheet.name)}>
                  {sheet.name}
                </button>
                <span className="text-xs text-[var(--lx-muted)]">
                  {sheet.rows} × {sheet.columns}
                  {sheet.state !== "visible" ? ` · ${c(lang, "hidden")}` : ""}
                </span>
              </label>
            ))}
          </fieldset>
        )}
        {isXlsxToCsv ? (
          <label className="flex items-center gap-2 text-sm text-[var(--lx-ink)]">
            <input type="checkbox" checked={skipEmpty} disabled={busy} onChange={(e) => setSkipEmpty(e.target.checked)} />
            {c(lang, "skipEmpty")}
          </label>
        ) : (
          <label className="flex items-center gap-2 text-sm text-[var(--lx-ink)]">
            <input type="checkbox" checked={inferTypes} disabled={busy} onChange={(e) => setInferTypes(e.target.checked)} />
            {c(lang, "infer")}
          </label>
        )}
        {!!previewRows.length && (
          <div className="space-y-2">
            <p className="text-sm text-[var(--lx-muted)]">{c(lang, "preview")}</p>
            <PreviewTable rows={previewRows} />
          </div>
        )}
        <button
          type="button"
          disabled={busy || !files.length || (isXlsxToCsv && files.length === 1 && sheets.length > 0 && picked.size === 0)}
          onClick={run}
          className="min-h-11 rounded-lg bg-[#5143d6] px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy ? c(lang, "working") : c(lang, "run")}
        </button>
        {error && <p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}
        {!!results.length && (
          <ResultPanel
            sourceSlug={tool.slug}
            files={results}
            messageZh={`已生成 ${results.length} 个文件。`}
            messageEn={`Generated ${results.length} file(s).`}
          />
        )}
      </div>
    </div>
  );
}
