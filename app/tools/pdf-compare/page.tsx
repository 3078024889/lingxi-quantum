import type {Metadata} from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import PdfLongtailFunnel from "@/components/tools/PdfLongtailFunnel";
import PdfExtraWorkbench from "@/components/tools/PdfExtraWorkbench";
import {languageAlternates} from "@/lib/seo/global-seo";
export const metadata:Metadata={title:"PDF 比较｜灵犀场",description:"逐页比较两个 PDF 的文字和画面，导出差异报告。",alternates:{canonical:"/tools/pdf-compare",languages:languageAlternates("/tools/pdf-compare")}};
export default function Page(){return <AdvancedToolPage title="PDF 比较" intro="逐页比较两个 PDF 的文字和画面，导出差异报告。"><PdfLongtailFunnel slug="pdf-compare"/><PdfExtraWorkbench mode="compare"/></AdvancedToolPage>}
