import type {Metadata} from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import PdfQuotaBanner from "@/components/tools/PdfQuotaBanner";
import PdfStructureInfoWorkbench from "@/components/tools/PdfStructureInfoWorkbench";
import LxText from "@/components/LxText";
import ToolGuide from "@/components/seo/ToolGuide";
import {languageAlternates} from "@/lib/seo/global-seo";
export const metadata:Metadata={title:"PDF 书签管理｜灵犀场",description:"查看、搜索、导出 PDF 书签层级和跳转页，也可一键生成新书签。",alternates:{canonical:"/tools/pdf-bookmarks",languages:languageAlternates("/tools/pdf-bookmarks")}};
export default function Page(){return <AdvancedToolPage title={<LxText {...{"zh": "PDF 书签管理", "en": "PDF bookmarks", "ja": "PDFしおり管理", "ko": "PDF 북마크 관리", "fr": "Signets PDF", "de": "PDF-Lesezeichen", "es": "Marcadores PDF", "pt": "Marcadores PDF", "ar": "إشارات PDF المرجعية"}}/>} intro={<LxText {...{"zh": "查看、搜索、导出 PDF 书签，也可按目录文字一键生成新书签。", "en": "View, search and export PDF bookmarks, or generate new ones from a contents list.", "ja": "PDFのしおりを表示・検索・書き出し。目次テキストから新しいしおりも生成できます。", "ko": "PDF 북마크를 보고, 검색하고, 내보내거나 목차 글자로 새 북마크를 만들 수 있습니다.", "fr": "Affichez, recherchez et exportez les signets PDF, ou générez-en depuis un sommaire.", "de": "PDF-Lesezeichen ansehen, durchsuchen und exportieren oder aus einem Inhaltsverzeichnis erzeugen.", "es": "Consulta, busca y exporta marcadores PDF, o genera nuevos desde un índice.", "pt": "Veja, pesquise e exporte marcadores PDF, ou gere novos a partir de um índice.", "ar": "اعرض إشارات PDF المرجعية وابحث فيها وصدّرها، أو أنشئ إشارات جديدة من قائمة محتويات."}}/>} guide={<ToolGuide slug="pdf-bookmarks"/>}><PdfQuotaBanner slug="pdf-bookmarks"/><PdfStructureInfoWorkbench mode="bookmarks"/></AdvancedToolPage>}
