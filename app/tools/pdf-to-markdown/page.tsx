import type {Metadata} from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import PdfExtraWorkbench from "@/components/tools/PdfExtraWorkbench";
import {languageAlternates} from "@/lib/seo/global-seo";
export const metadata:Metadata={title:"PDF 转 Markdown｜灵犀场",description:"按版面生成带标题层级、列表与表格的 Markdown，批量转换可选页码，文件不上传。",alternates:{canonical:"/tools/pdf-to-markdown",languages:languageAlternates("/tools/pdf-to-markdown")}};
export default function Page(){return <AdvancedToolPage title="PDF 转 Markdown" intro="按版面生成带标题层级、列表与表格的 Markdown，批量转换可选页码，文件不上传。"><PdfExtraWorkbench mode="markdown"/></AdvancedToolPage>}
