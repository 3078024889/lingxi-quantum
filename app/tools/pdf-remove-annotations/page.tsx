import type {Metadata} from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import PdfLongtailFunnel from "@/components/tools/PdfLongtailFunnel";
import ToolGuide from "@/components/seo/ToolGuide";
import PdfDocumentWorkbench from "@/components/tools/PdfDocumentWorkbench";
import {languageAlternates} from "@/lib/seo/global-seo";
export const metadata:Metadata={title:"删除 PDF 批注和高亮｜保留正文、表单和链接｜灵犀场",description:"在浏览器里删除 PDF 的高亮、便签、批注和页面图章，保留正文、表单和链接，下载清理后的副本。",alternates:{canonical:"/tools/pdf-remove-annotations",languages:languageAlternates("/tools/pdf-remove-annotations")}};
export default function Page(){return <AdvancedToolPage title="删除 PDF 批注" intro="清掉高亮、便签和页面批注，正文内容保持不变。" guide={<ToolGuide slug="pdf-remove-annotations"/>}><PdfLongtailFunnel slug="pdf-remove-annotations"/><PdfDocumentWorkbench mode="remove-annotations"/></AdvancedToolPage>}
