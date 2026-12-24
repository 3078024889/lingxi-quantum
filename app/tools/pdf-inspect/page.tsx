import type {Metadata} from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import PdfLongtailFunnel from "@/components/tools/PdfLongtailFunnel";
import PdfStructureInfoWorkbench from "@/components/tools/PdfStructureInfoWorkbench";
import {languageAlternates} from "@/lib/seo/global-seo";
export const metadata:Metadata={title:"PDF 结构检查｜灵犀场",description:"免费不限次：自动查看 PDF 页数、书签、附件、页面尺寸与文件信息，导出检查报告，文件不上传。",alternates:{canonical:"/tools/pdf-inspect",languages:languageAlternates("/tools/pdf-inspect")}};
export default function Page(){return <AdvancedToolPage title="PDF 结构检查" intro="免费不限次：自动查看 PDF 页数、书签、附件、页面尺寸与文件信息，导出检查报告，文件不上传。"><PdfLongtailFunnel slug="pdf-inspect"/><PdfStructureInfoWorkbench mode="inspect"/></AdvancedToolPage>}
