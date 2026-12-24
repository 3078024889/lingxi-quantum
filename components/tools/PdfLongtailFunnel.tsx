"use client";
// Convergence banner for long-tail single-purpose PDF tools.
// These small tools are free with no daily cap (local processing, zero server
// cost) and act as SEO landing pages; the banner funnels multi-file /
// multi-action jobs into the batch PDF workbench instead of leaving users
// hopping between fragmented tools.
import Link from "next/link";
import { useLingxiLang, type LingxiLang } from "@/lib/lingxi-i18n";

const COPY: Record<LingxiLang, { free: string; batch: string; go: string; all: string }> = {
  zh: { free: "这个小工具免费不限次，文件只在你的浏览器里处理，不上传。", batch: "要一次处理多个 PDF，或同时做水印、页码、压缩、加密、拆分、转图片？用批量 PDF 工作台，整批只算 1 次。", go: "打开批量 PDF 工作台", all: "查看全部工具" },
  en: { free: "This small tool is free with no daily cap. Files are processed only in your browser, never uploaded.", batch: "Processing many PDFs, or combining watermark, page numbers, compression, encryption, splitting and images? Use the batch PDF workbench — a whole batch counts as one use.", go: "Open batch PDF workbench", all: "See all tools" },
  ja: { free: "この小さなツールは無料で回数制限なし。ファイルはブラウザ内だけで処理され、アップロードされません。", batch: "複数の PDF をまとめて処理したり、透かし・ページ番号・圧縮・暗号化・分割・画像化を組み合わせるなら、一括 PDF ワークベンチが便利です（1バッチで1回分）。", go: "一括 PDF ワークベンチを開く", all: "すべてのツール" },
  ko: { free: "이 작은 도구는 무료이며 횟수 제한이 없습니다. 파일은 브라우저 안에서만 처리되고 업로드되지 않습니다.", batch: "여러 PDF를 한 번에 처리하거나 워터마크·페이지 번호·압축·암호화·분할·이미지 변환을 함께 하려면 일괄 PDF 작업대를 쓰세요. 한 묶음이 1회로 계산됩니다.", go: "일괄 PDF 작업대 열기", all: "모든 도구 보기" },
  fr: { free: "Ce petit outil est gratuit sans limite quotidienne. Les fichiers restent dans votre navigateur, sans envoi.", batch: "Plusieurs PDF à traiter, ou filigrane, numéros de page, compression, chiffrement, division et images combinés ? L’atelier PDF par lots compte un lot entier comme une seule utilisation.", go: "Ouvrir l’atelier PDF par lots", all: "Voir tous les outils" },
  de: { free: "Dieses kleine Tool ist kostenlos und ohne Tageslimit. Dateien bleiben im Browser und werden nicht hochgeladen.", batch: "Viele PDFs auf einmal oder Wasserzeichen, Seitennummern, Komprimieren, Verschlüsseln, Aufteilen und Bilder kombiniert? Die Stapel-PDF-Werkbank zählt einen ganzen Stapel als eine Nutzung.", go: "Stapel-PDF-Werkbank öffnen", all: "Alle Tools ansehen" },
  es: { free: "Esta herramienta pequeña es gratis y sin límite diario. Los archivos se procesan solo en tu navegador, sin subirse.", batch: "¿Muchos PDF a la vez, o marca de agua, números de página, compresión, cifrado, división e imágenes combinados? El taller PDF por lotes cuenta todo el lote como un solo uso.", go: "Abrir el taller PDF por lotes", all: "Ver todas las herramientas" },
  pt: { free: "Esta pequena ferramenta é gratuita e sem limite diário. Os ficheiros ficam no navegador, sem envio.", batch: "Muitos PDFs de uma vez, ou marca d’água, números de página, compressão, encriptação, divisão e imagens combinados? A bancada PDF em lote conta o lote inteiro como um só uso.", go: "Abrir a bancada PDF em lote", all: "Ver todas as ferramentas" },
  ar: { free: "هذه الأداة الصغيرة مجانية بلا حد يومي. تُعالج الملفات في متصفحك فقط ولا تُرفع.", batch: "هل تعالج ملفات PDF كثيرة دفعة واحدة، أو تجمع العلامة المائية وأرقام الصفحات والضغط والتشفير والتقسيم والصور؟ منضدة PDF للدفعات تحسب الدفعة كلها استخداماً واحداً.", go: "فتح منضدة PDF للدفعات", all: "عرض كل الأدوات" },
};

export default function PdfLongtailFunnel({ slug }: { slug: string }) {
  const { lang } = useLingxiLang();
  const c = COPY[lang] ?? COPY.en;
  return (
    <div data-longtail-funnel={slug} className="mb-4 rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-3 text-sm leading-6 text-[var(--lx-muted)]">
      <p>{c.free}</p>
      <p className="mt-1">
        {c.batch}{" "}
        <Link href="/tools/batch-pdf" className="font-medium text-[var(--lx-ink)] underline underline-offset-2">{c.go}</Link>
        {" · "}
        <Link href="/tools" className="underline underline-offset-2">{c.all}</Link>
      </p>
    </div>
  );
}
