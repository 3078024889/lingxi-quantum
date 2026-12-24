import type {Metadata} from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import PdfWatermarkWorkbench from "@/components/tools/PdfWatermarkWorkbench";
import {languageAlternates} from "@/lib/seo/global-seo";
export const metadata:Metadata={title:"PDF 页眉页脚｜灵犀场",description:"给 PDF 添加统一页眉、页脚和页码，支持日期与文件名占位，可跳过封面，实时预览，浏览器本地处理。",alternates:{canonical:"/tools/pdf-header-footer",languages:languageAlternates("/tools/pdf-header-footer")}};
export default function Page(){return <AdvancedToolPage title="PDF 页眉页脚" intro="统一页眉、页脚和页码，支持日期与文件名占位；还能同时加水印，实时预览。"><PdfWatermarkWorkbench preset="header-footer"/></AdvancedToolPage>}
