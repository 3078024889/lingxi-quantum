"use client";
// First-screen quota + funnel for document extraction tools (9 languages).
// Metered converters: 1 free file/day/tool, admin 10, pass unlimited.
// Search/inspect stay free-unlimited lead-ins (PdfLongtailFunnel covers them).
import Link from "next/link";
import { useLingxiLang, type LingxiLang } from "@/lib/lingxi-i18n";

const QUOTA: Record<LingxiLang, string> = {
  zh: "每天免费转换 1 个文件（管理员每天 10 个）· 开通全场工具包 7 天 ¥29，100+ 工具不限次 · 文件只在浏览器处理，不上传。",
  en: "1 free file daily (admins 10) · All-tools pass ¥29 / 7 days, 100+ tools unlimited · Files stay in your browser, never uploaded.",
  ja: "毎日1ファイル無料（管理者10）· 共通パス7日¥29で100以上のツール使い放題 · ファイルはブラウザ内だけで処理されます。",
  ko: "매일 파일 1개 무료(관리자 10개) · 전체 이용권 7일 ¥29, 100개 이상 도구 무제한 · 파일은 브라우저 안에서만 처리됩니다.",
  fr: "1 fichier gratuit par jour (admin 10) · Pass 7 jours ¥29, 100+ outils illimités · Fichiers traités dans le navigateur, sans envoi.",
  de: "1 Datei täglich gratis (Admin 10) · Pass 7 Tage ¥29, 100+ Werkzeuge unbegrenzt · Dateien bleiben im Browser.",
  es: "1 archivo gratis al día (admin 10) · Pase 7 días ¥29, más de 100 herramientas sin límite · Todo ocurre en tu navegador.",
  pt: "1 ficheiro grátis por dia (admin 10) · Passe 7 dias ¥29, mais de 100 ferramentas sem limite · Tudo fica no navegador.",
  ar: "ملف واحد مجانًا يوميًا (المشرف 10) · باقة 7 أيام ¥29 لأكثر من 100 أداة بلا حد · تتم المعالجة داخل المتصفح فقط.",
};
const NEXT: Record<LingxiLang, string> = {
  zh: "下一步常用", en: "Useful next", ja: "次に便利", ko: "다음 단계",
  fr: "Ensuite", de: "Danach nützlich", es: "Siguiente paso", pt: "A seguir", ar: "الخطوة التالية",
};
const RELATED: Record<string, [string, string][]> = {
  "epub-to-txt": [["/tools/document-translate", "文档翻译"], ["/tools/pdf-to-text", "PDF 转 TXT"], ["/tools/odt-to-txt", "ODT 转 TXT"]],
  "odt-to-txt": [["/tools/document-translate", "文档翻译"], ["/tools/batch-pdf", "批量 PDF"], ["/tools/epub-to-txt", "EPUB 转 TXT"]],
  "pdf-to-text": [["/tools/pdf-to-markdown", "PDF 转 Markdown"], ["/tools/pdf-ocr", "PDF OCR"], ["/tools/pdf-search", "PDF 全文搜索"]],
  "pdf-to-markdown": [["/tools/pdf-to-text", "PDF 转 TXT"], ["/tools/pdf-ocr", "PDF OCR"], ["/tools/pdf-to-word", "PDF 转 Word"]],
};

export default function DocExtractBanner({ slug }: { slug: string }) {
  const { lang } = useLingxiLang();
  const related = RELATED[slug] || [];
  return (
    <div className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-4 py-3 text-sm leading-6 text-[var(--lx-muted)]">
      <p>{QUOTA[lang] ?? QUOTA.en}{" "}
        <Link href="/tools/pass" className="font-medium text-[var(--lx-ink)] underline underline-offset-2">¥29 / 7d</Link>
      </p>
      {related.length > 0 && (
        <p className="mt-1">{NEXT[lang] ?? NEXT.en}：
          {related.map(([href, label], i) => (
            <span key={href}>{i > 0 ? " · " : " "}
              <Link href={href} className="underline underline-offset-2">{label}</Link>
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
