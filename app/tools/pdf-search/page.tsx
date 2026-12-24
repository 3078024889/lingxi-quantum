import type {Metadata} from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import PdfLongtailFunnel from "@/components/tools/PdfLongtailFunnel";
import PdfSearchWorkbench from "@/components/tools/PdfSearchWorkbench";
import {languageAlternates} from "@/lib/seo/global-seo";

export const metadata:Metadata={
 title:"PDF 全文搜索｜灵犀场",
 description:"免费不限次：批量搜索多个 PDF，跨行短语也能命中，高亮预览并导出 CSV/TXT，文件不上传。",
 alternates:{canonical:"/tools/pdf-search",languages:languageAlternates("/tools/pdf-search")}
};

export default function Page(){
 return <AdvancedToolPage title="PDF 全文搜索" intro="免费不限次：批量搜索多个 PDF，跨行短语也能命中，高亮预览并导出 CSV/TXT，文件不上传。"><PdfLongtailFunnel slug="pdf-search"/><PdfSearchWorkbench/></AdvancedToolPage>
}
