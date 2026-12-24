import type {Metadata} from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import PdfQuotaBanner from "@/components/tools/PdfQuotaBanner";
import PdfExtraWorkbench from "@/components/tools/PdfExtraWorkbench";
import LxText from "@/components/LxText";
import ToolGuide from "@/components/seo/ToolGuide";
import {languageAlternates} from "@/lib/seo/global-seo";
export const metadata:Metadata={title:"PDF 比较｜灵犀场",description:"逐页比较两个 PDF 的文字和画面，导出差异报告。",alternates:{canonical:"/tools/pdf-compare",languages:languageAlternates("/tools/pdf-compare")}};
export default function Page(){return <AdvancedToolPage title={<LxText {...{"zh": "PDF 比较", "en": "Compare PDFs", "ja": "PDFを比較", "ko": "PDF 비교", "fr": "Comparer des PDF", "de": "PDFs vergleichen", "es": "Comparar PDF", "pt": "Comparar PDFs", "ar": "مقارنة ملفات PDF"}}/>} intro={<LxText {...{"zh": "逐页比较两个 PDF 的文字和画面，看清哪几页改了，导出差异报告。", "en": "Compare two PDFs page by page — text and appearance — and export a difference report.", "ja": "2つのPDFをページごとに文字と見た目で比較し、差分レポートを書き出します。", "ko": "두 PDF를 페이지별로 글자와 화면을 비교하고 차이 보고서를 내보냅니다.", "fr": "Comparez deux PDF page par page, texte et apparence, et exportez un rapport de différences.", "de": "Zwei PDFs seitenweise vergleichen – Text und Aussehen – und einen Differenzbericht exportieren.", "es": "Compara dos PDF página a página, texto y apariencia, y exporta un informe de diferencias.", "pt": "Compare dois PDFs página a página, texto e aparência, e exporte um relatório de diferenças.", "ar": "قارن ملفي PDF صفحة بصفحة في النص والمظهر وصدّر تقريراً بالفروق."}}/>} guide={<ToolGuide slug="pdf-compare"/>}><PdfQuotaBanner slug="pdf-compare"/><PdfExtraWorkbench mode="compare"/></AdvancedToolPage>}
