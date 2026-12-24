"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import { useLingxiLang, type LingxiLang } from "@/lib/lingxi-i18n";
import type { ToolResultFile } from "@/lib/tools/types";
import { inspectExif, stripExif, type ExifReport } from "@/lib/tools/shared/exif";
import { cleanPdfMetadata, inspectPdfMetadata } from "@/lib/tools/shared/pdf-metadata";
import { PDFDocument } from "pdf-lib";
import { claimToolStart, ToolAccessError, toolAccessMessage } from "@/lib/tools/commerce/tool-start-client";

// 首屏九语言：本地不上传 + 配额（扫描免费不限次引流，清理整批算 1 次）
const BANNER: Record<LingxiLang, string> = {
  zh: "文件只在你的浏览器里处理，不上传服务器。扫描免费不限次；清理每天免费 1 次（整批算 1 次，每账户每 IP，管理员每天 10 次），超出后开通工具包更划算（7 天 29 元，100+ 工具不限次）。",
  en: "Files are processed only in your browser — never uploaded. Scanning is free and unlimited; cleaning is 1 free use per day (whole batch counts once, per account & IP; admins 10/day). Beyond that, the ToolPass is better value (¥29 / 7 days, 100+ tools unlimited).",
  ja: "ファイルはブラウザ内でのみ処理され、アップロードされません。スキャンは無料・無制限、クリーニングは1日1回無料（バッチ全体で1回、管理者は1日10回）。以降はツールパス（7日29元、100以上のツール無制限）がお得です。",
  ko: "파일은 브라우저에서만 처리되며 업로드되지 않습니다. 검사는 무료 무제한, 정리는 하루 1회 무료(전체 묶음 1회, 관리자 하루 10회)입니다. 이후에는 도구 이용권(7일 29위안, 100개 이상 도구 무제한)이 유리합니다.",
  fr: "Les fichiers sont traités uniquement dans votre navigateur, sans envoi. L'analyse est gratuite et illimitée ; le nettoyage est gratuit 1 fois par jour (lot entier = 1 fois, admins 10/jour). Ensuite, le pass (29 ¥ / 7 jours, 100+ outils illimités) est plus avantageux.",
  de: "Dateien werden nur im Browser verarbeitet und nie hochgeladen. Prüfen ist kostenlos und unbegrenzt; Bereinigen 1× täglich gratis (ganzer Stapel zählt einmal, Admins 10/Tag). Danach lohnt sich der Pass (29 ¥ / 7 Tage, 100+ Werkzeuge unbegrenzt).",
  es: "Los archivos se procesan solo en tu navegador, sin subirlos. El análisis es gratis e ilimitado; la limpieza es 1 vez gratis al día (todo el lote cuenta una vez, administradores 10/día). Después conviene el pase (29 ¥ / 7 días, más de 100 herramientas ilimitadas).",
  pt: "Os arquivos são processados apenas no navegador, sem envio. A análise é grátis e ilimitada; a limpeza é 1 vez grátis por dia (lote inteiro conta uma vez, administradores 10/dia). Depois vale o passe (29 ¥ / 7 dias, mais de 100 ferramentas ilimitadas).",
  ar: "تُعالج الملفات في متصفحك فقط ولا تُرفع أبداً. الفحص مجاني وغير محدود؛ والتنظيف مجاني مرة واحدة يومياً (الدفعة كاملة تُحسب مرة، والمسؤولون 10 مرات يومياً). بعد ذلك تكون الباقة أوفر (29 يواناً / 7 أيام، أكثر من 100 أداة بلا حدود).",
};

type Scan = {
  file: File; kind: "image" | "pdf" | "other"; risks: string[];
  gps?: { lat: number; lon: number }; clean: boolean; note?: string;
};
type Done = { name: string; removed: string[]; verified: boolean };

const PDF_LABEL: Record<string, [string, string]> = {
  Title: ["标题", "Title"], Author: ["作者", "Author"], Subject: ["主题", "Subject"],
  Keywords: ["关键词", "Keywords"], Creator: ["创建应用", "Creator app"],
  Producer: ["生成应用", "Producer app"], CreationDate: ["创建时间", "Created"], ModDate: ["修改时间", "Modified"],
};

export default function PrivacyCleanerWorkbench() {
  const { lang } = useLingxiLang();
  const zh = lang === "zh";
  const t = (a: string, b: string) => (zh ? a : b);
  const [scans, setScans] = useState<Scan[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<ToolResultFile[]>([]);
  const [done, setDone] = useState<Done[]>([]);
  const [failed, setFailed] = useState<string[]>([]);
  const request = useRef<string | null>(null);

  // 选文件即自动扫描（本地、免费不限次），先看清藏了什么再决定清不清
  async function choose(files: File[]) {
    setResults([]); setDone([]); setFailed([]); setError(""); request.current = null;
    const out: Scan[] = [];
    for (const file of files) {
      try {
        if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
          const doc = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
          const meta = inspectPdfMetadata(doc);
          const risks = Object.entries(meta.fields)
            .filter(([, v]) => v.trim())
            .map(([k, v]) => `${(PDF_LABEL[k] || [k, k])[zh ? 0 : 1]}: ${v.slice(0, 60)}`);
          if (meta.xmpStreams) risks.push(t(`附加文档信息 ${meta.xmpStreams} 处`, `${meta.xmpStreams} extra metadata block(s)`));
          out.push({ file, kind: "pdf", risks, clean: risks.length === 0,
            note: t(`${doc.getPageCount()} 页`, `${doc.getPageCount()} pages`) });
        } else if (file.type.startsWith("image/")) {
          const report: ExifReport = inspectExif(new Uint8Array(await file.arrayBuffer()));
          const risks = report.fields.map((f) => `${zh ? f.labelZh : f.labelEn}: ${f.value.slice(0, 60)}`);
          for (const s of report.segments) if (!risks.length) risks.push(s);
          out.push({ file, kind: "image", risks, gps: report.gps,
            clean: !report.hasExif && report.segments.length === 0,
            note: report.width ? `${report.width}×${report.height}` : undefined });
        } else {
          out.push({ file, kind: "other", risks: [], clean: false,
            note: t("暂不支持此格式，已跳过", "Unsupported format — skipped") });
        }
      } catch {
        out.push({ file, kind: "other", risks: [], clean: false,
          note: t("无法读取，可能已损坏或加密，已跳过", "Unreadable (damaged or encrypted) — skipped") });
      }
    }
    setScans(out);
  }

  const cleanable = scans.filter((s) => s.kind !== "other");

  async function clean() {
    if (!cleanable.length || busy) return;
    setBusy(true); setError(""); setResults([]); setDone([]); setFailed([]);
    try {
      request.current ??= crypto.randomUUID();
      await claimToolStart("privacy-cleaner", 1, request.current); // 整批只算 1 次
      const files: ToolResultFile[] = [], reports: Done[] = [], fails: string[] = [];
      for (const s of cleanable) { // 单个失败不拖垮整批
        try {
          const name = s.file.name.replace(/(\.[^.]+)$/, "-clean$1");
          if (s.kind === "pdf") {
            const { bytes, before, after } = await cleanPdfMetadata(await s.file.arrayBuffer());
            files.push({ name, blob: new Blob([bytes as BlobPart], { type: "application/pdf" }),
              mime: "application/pdf", size: bytes.length });
            reports.push({ name, verified: Object.keys(after.fields).length === 0 && !after.xmpStreams,
              removed: Object.keys(before.fields).map((k) => (PDF_LABEL[k] || [k, k])[zh ? 0 : 1]) });
          } else {
            // 无损清除：只删信息段、不重编码，画质与原格式（PNG/JPG/WebP）不变
            const r = stripExif(new Uint8Array(await s.file.arrayBuffer()), "all");
            const verify = inspectExif(r.bytes);
            files.push({ name, blob: new Blob([r.bytes as BlobPart], { type: s.file.type }),
              mime: s.file.type, size: r.bytes.length });
            reports.push({ name, removed: r.removed, verified: !verify.gps && !verify.hasExif });
          }
        } catch { fails.push(s.file.name); }
      }
      if (files.length > 1) {
        const JSZip = (await import("jszip")).default;
        const zip = new JSZip();
        for (const f of files) zip.file(f.name, f.blob);
        const blob = await zip.generateAsync({ type: "blob" });
        files.unshift({ name: "privacy-cleaned.zip", blob, mime: "application/zip", size: blob.size });
      }
      setResults(files); setDone(reports); setFailed(fails);
      if (!files.length) setError(t("没有文件清理成功，原文件未修改。请确认文件能正常打开后重试。",
        "Nothing was cleaned; originals are unchanged. Check the files open normally and retry."));
      request.current = null;
    } catch (e) {
      setError(e instanceof ToolAccessError ? toolAccessMessage(lang, e.code)
        : t("暂时无法清理，请稍后重试。原文件未修改。", "Could not clean right now. Try again shortly; originals are unchanged."));
    } finally { setBusy(false); }
  }

  const gpsScan = scans.find((s) => s.gps);
  return (
    <div dir={lang === "ar" ? "rtl" : "ltr"} className="space-y-4">
      <div className="rounded-xl border border-[var(--lx-line)] p-4 text-sm leading-6">
        <p>{BANNER[lang] || BANNER.en}</p>
        <p className="mt-1 text-[var(--lx-muted)]">
          {t("支持 JPG、PNG、WebP 图片和 PDF，一次最多 50 个、单个 50MB 内。图片无损清除拍摄位置、相机与时间信息，画质不变；PDF 清除标题、作者等文档属性。页面上的文字、附件和可见签名会保留——要遮住看得见的内容请用「PDF 涂黑」；只清照片信息可用「EXIF 查看与清除」。",
             "JPG, PNG, WebP and PDF, up to 50 files / 50MB each. Images lose location, camera and time data losslessly; PDFs lose title/author properties. Visible text, attachments and signatures stay — use PDF Redact to hide visible content, or the EXIF tool for photos only.")}
        </p>
      </div>

      <FileDropzone accept="image/png,image/jpeg,image/webp,application/pdf,.png,.jpg,.jpeg,.webp,.pdf"
        multiple maxFiles={50} maxSizeMB={50} files={scans.map((s) => s.file)}
        authorize={false} normalizeDocuments={false} onChange={choose} disabled={busy} />

      {gpsScan?.gps && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm leading-6 text-red-800">
          <b>{t("⚠ 有图片含有拍摄位置", "⚠ A photo contains a GPS location")}</b>
          {t(`（${gpsScan.file.name}）。发给陌生人或发到网上前，建议先清理。`,
             ` (${gpsScan.file.name}). Clean it before sharing publicly.`)}
        </div>
      )}

      {scans.map((s, i) => (
        <div key={i} className="rounded-xl border border-[var(--lx-line)] p-4 text-sm">
          <b className="break-all">{s.file.name}</b>
          <span className="ml-2 text-xs text-[var(--lx-faint)]">
            {s.kind === "pdf" ? "PDF" : s.kind === "image" ? t("图片", "Image") : ""}{s.note ? ` · ${s.note}` : ""}
          </span>
          {s.kind === "other" ? null : s.clean ? (
            <p className="mt-1 text-[var(--lx-muted)]">{t("✓ 未发现常见隐藏信息，可以放心分享。", "✓ No common hidden metadata found.")}</p>
          ) : (
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[var(--lx-muted)]">
              {s.risks.slice(0, 12).map((r, j) => <li key={j} className="break-all">{r}</li>)}
              {s.risks.length > 12 && <li>{t(`等共 ${s.risks.length} 项`, `${s.risks.length} items in total`)}</li>}
            </ul>
          )}
        </div>
      ))}

      {!!cleanable.length && (
        <button type="button" disabled={busy} onClick={clean}
          className="min-h-[44px] rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-40">
          {busy ? t("清理中…", "Cleaning…")
            : t(`清除隐藏信息并导出（${cleanable.length} 个，整批算 1 次）`,
                `Clean & export (${cleanable.length} file(s), counts as one use)`)}
        </button>
      )}

      {done.map((d, i) => (
        <p key={i} className="text-sm text-[var(--lx-muted)]">
          {d.verified ? "✓ " : ""}<b className="break-all">{d.name}</b>
          {d.removed.length ? t(`：已清除 ${d.removed.join("、")}`, `: removed ${d.removed.join(", ")}`)
            : t("：本就没有隐藏信息，原样导出", ": nothing to remove, exported as-is")}
          {d.verified && t("；复查确认已清除", "; verified clean")}
        </p>
      ))}
      {!!failed.length && (
        <p role="alert" className="text-sm text-[var(--lx-danger)]">
          {t(`以下文件未能清理（原文件未修改）：${failed.join("、")}`,
             `Could not clean (originals unchanged): ${failed.join(", ")}`)}
        </p>
      )}
      {!!results.length && (
        <ResultPanel files={results}
          messageZh="清理完成，下载前可再打开核对；原文件没有被修改。"
          messageEn="Done. Review before downloading; originals are unchanged."
          details={{ files: results.length }} />
      )}
      {error && <p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}

      <p className="text-sm text-[var(--lx-muted)]">
        <Link className="underline" href="/tools/remove-exif">{t("只清照片拍摄信息 →", "Photos only: EXIF remover →")}</Link>
        {" · "}
        <Link className="underline" href="/tools/pdf-redact">{t("遮住 PDF 里看得见的内容 →", "Hide visible PDF content →")}</Link>
        {" · "}
        <Link className="underline" href="/tools/temp-mail">{t("临时邮箱防骚扰 →", "Temporary email →")}</Link>
      </p>
    </div>
  );
}
