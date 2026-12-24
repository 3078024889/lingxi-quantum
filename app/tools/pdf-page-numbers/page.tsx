import type {Metadata} from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import PdfWatermarkWorkbench from "@/components/tools/PdfWatermarkWorkbench";
import {languageAlternates} from "@/lib/seo/global-seo";
export const metadata:Metadata={title:"PDF 加页码｜灵犀场",description:"给 PDF 批量添加页码：位置、格式（第X页共Y页）、起始页码与起始页可调，可跳过封面，实时预览，浏览器本地处理。",alternates:{canonical:"/tools/pdf-page-numbers",languages:languageAlternates("/tools/pdf-page-numbers")}};
export default function Page(){return <AdvancedToolPage title="PDF 加页码" intro="页码位置、格式、起始编号都可调，可跳过封面；还能同时加水印和页眉页脚，实时预览。"><PdfWatermarkWorkbench preset="page-numbers"/></AdvancedToolPage>}
