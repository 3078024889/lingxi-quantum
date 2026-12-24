import type {Metadata} from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import PdfWatermarkWorkbench from "@/components/tools/PdfWatermarkWorkbench";
import {languageAlternates} from "@/lib/seo/global-seo";
export const metadata:Metadata={title:"PDF 加水印｜灵犀场",description:"给 PDF 添加文字或 Logo 水印：平铺满页或单个定位，可调角度、颜色、透明度，支持跳过封面与页范围，实时预览，浏览器本地处理。",alternates:{canonical:"/tools/pdf-watermark",languages:languageAlternates("/tools/pdf-watermark")}};
export default function Page(){return <AdvancedToolPage title="PDF 加水印" intro="文字或 Logo 水印，平铺或单个，可调角度颜色透明度；还能同时加页码和页眉页脚，实时预览。"><PdfWatermarkWorkbench preset="watermark"/></AdvancedToolPage>}
