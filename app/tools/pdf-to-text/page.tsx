import type {Metadata} from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import PdfExtraWorkbench from "@/components/tools/PdfExtraWorkbench";
import {languageAlternates} from "@/lib/seo/global-seo";
export const metadata:Metadata={title:"PDF 转 TXT｜灵犀场",description:"按版面还原标题、段落、列表与表格，批量提取 PDF 文字，可选页码范围，文件不上传。",alternates:{canonical:"/tools/pdf-to-text",languages:languageAlternates("/tools/pdf-to-text")}};
export default function Page(){return <AdvancedToolPage title="PDF 转 TXT" intro="按版面还原标题、段落、列表与表格，批量提取 PDF 文字，可选页码范围，文件不上传。"><PdfExtraWorkbench mode="text"/></AdvancedToolPage>}
