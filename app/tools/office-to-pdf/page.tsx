import { languageAlternates } from "@/lib/seo/global-seo";
import type { Metadata } from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import OfficeToPdfWorkbench from "@/components/tools/OfficeToPdfWorkbench";

export const metadata: Metadata = {
  title: "Office转PDF｜Word/PPT/Excel转PDF、批量打包｜灵犀场",
  description:
    "在线 Office 转 PDF：DOCX、PPTX、XLSX、ODF、CSV、TXT、RTF 一键转 PDF，批量 20 个打包 ZIP，页面预览核对。文件只在浏览器本地转换，不上传。",
  alternates: {
    canonical: "/tools/office-to-pdf",
    languages: languageAlternates("/tools/office-to-pdf"),
  },
};

export default function Page() {
  return (
    <AdvancedToolPage
      title="Office 转 PDF"
      intro="Word、PPT、Excel 等文档一键转 PDF：DOCX、PPTX、XLSX、ODF、CSV、TXT、RTF 都支持，批量打包 ZIP，先预览页面再下载。文件不上传，只在你的浏览器里转换。"
    >
      <OfficeToPdfWorkbench />
    </AdvancedToolPage>
  );
}
