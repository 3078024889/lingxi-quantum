"use client";
// First-screen quota disclosure for the PDF workspace family (pdf-workspace,
// pdf-compare, pdf-overlay, pdf-attachments, pdf-bookmarks). One job counts
// as one use even when it needs two input files (compare / overlay).
import Link from "next/link";
import { useLingxiLang, type LingxiLang } from "@/lib/lingxi-i18n";

const COPY: Record<LingxiLang, { quota: string; batch: string; go: string }> = {
  zh: { quota: "每天免费使用 1 次（整份文件算 1 次，需要两个文件也只算 1 次），管理员每天 10 次；用完开通全场工具包，7 天 ¥29 不限次。文件只在你的浏览器里处理，不上传。", batch: "要一次处理多个 PDF，或组合水印、页码、压缩、加密、拆分？", go: "打开批量 PDF 工作台" },
  en: { quota: "Free once a day (one whole job counts as one use, even with two input files); admins get 10 a day. After that, a tools pass is ¥29 for 7 days with no cap. Files are processed only in your browser, never uploaded.", batch: "Processing many PDFs, or combining watermark, page numbers, compression, encryption and splitting?", go: "Open the batch PDF workbench" },
  ja: { quota: "毎日1回無料（ファイル2つでも1回分）、管理者は毎日10回。使い切ったら全ツールパス7日間¥29で回数無制限。ファイルはブラウザ内だけで処理され、アップロードされません。", batch: "複数のPDFをまとめて処理したり、透かし・ページ番号・圧縮・暗号化・分割を組み合わせるなら", go: "一括PDFワークベンチを開く" },
  ko: { quota: "매일 1회 무료(파일이 2개여도 1회로 계산), 관리자는 매일 10회. 다 쓰면 전체 도구 이용권 7일 ¥29로 횟수 제한 없이 사용할 수 있습니다. 파일은 브라우저 안에서만 처리되며 업로드되지 않습니다.", batch: "여러 PDF를 한 번에 처리하거나 워터마크·페이지 번호·압축·암호화·분할을 함께 하려면", go: "일괄 PDF 작업대 열기" },
  fr: { quota: "Gratuit 1 fois par jour (un travail entier compte pour une utilisation, même avec deux fichiers) ; les administrateurs ont 10 utilisations par jour. Ensuite, le pass tous outils coûte ¥29 pour 7 jours sans limite. Les fichiers restent dans votre navigateur, sans envoi.", batch: "Plusieurs PDF à traiter, ou filigrane, numéros de page, compression, chiffrement et division combinés ?", go: "Ouvrir l’atelier PDF par lots" },
  de: { quota: "Einmal täglich kostenlos (ein ganzer Vorgang zählt als eine Nutzung, auch mit zwei Dateien); Admins erhalten 10 pro Tag. Danach kostet der Pass für alle Tools ¥29 für 7 Tage ohne Limit. Dateien bleiben im Browser und werden nicht hochgeladen.", batch: "Viele PDFs auf einmal oder Wasserzeichen, Seitennummern, Komprimieren, Verschlüsseln und Aufteilen kombiniert?", go: "Stapel-PDF-Werkbank öffnen" },
  es: { quota: "Gratis 1 vez al día (un trabajo completo cuenta como un uso, aunque lleve dos archivos); los administradores tienen 10 al día. Después, el pase de todas las herramientas cuesta ¥29 por 7 días sin límite. Los archivos se procesan solo en tu navegador, sin subirse.", batch: "¿Muchos PDF a la vez, o marca de agua, números de página, compresión, cifrado y división combinados?", go: "Abrir el taller PDF por lotes" },
  pt: { quota: "Grátis 1 vez por dia (um trabalho inteiro conta como um uso, mesmo com dois ficheiros); administradores têm 10 por dia. Depois, o passe de todas as ferramentas custa ¥29 por 7 dias sem limite. Os ficheiros ficam no navegador, sem envio.", batch: "Muitos PDFs de uma vez, ou marca d’água, números de página, compressão, encriptação e divisão combinados?", go: "Abrir a bancada PDF em lote" },
  ar: { quota: "مجاني مرة واحدة يومياً (العمل الكامل يُحسب استخداماً واحداً حتى مع ملفين)؛ وللمسؤولين 10 مرات يومياً. بعد ذلك تبلغ باقة كل الأدوات ¥29 لمدة 7 أيام بلا حد. تُعالج الملفات في متصفحك فقط ولا تُرفع.", batch: "هل تعالج ملفات PDF كثيرة دفعة واحدة، أو تجمع العلامة المائية وأرقام الصفحات والضغط والتشفير والتقسيم؟", go: "فتح منضدة PDF للدفعات" },
};

export default function PdfQuotaBanner({ slug }: { slug: string }) {
  const { lang } = useLingxiLang();
  const c = COPY[lang] ?? COPY.en;
  return (
    <div data-pdf-quota={slug} className="mb-4 rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-3 text-sm leading-6 text-[var(--lx-muted)]">
      <p>{c.quota}</p>
      <p className="mt-1">
        {c.batch}{" "}
        <Link href="/tools/batch-pdf" className="font-medium text-[var(--lx-ink)] underline underline-offset-2">{c.go}</Link>
      </p>
    </div>
  );
}
