import type { Metadata } from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import BatchPdfWorkbench from "@/components/tools/BatchPdfWorkbench";
import { languageAlternates } from "@/lib/seo/global-seo";

export const metadata: Metadata = {
  title: "批量 PDF 工作台｜灵犀场",
  description: "一次处理多个 PDF：清除文件信息、旋转、加水印和页码、固定表单内容，还能合并为一个 PDF。",
  alternates: {
    canonical: "/tools/batch-pdf",
    languages: languageAlternates("/tools/batch-pdf"),
  },
};

export default function Page() {
  return (
    <AdvancedToolPage
      title="批量 PDF 工作台"
      intro="一次上传多个 PDF，组合常用动作后统一处理；适合合同、讲义、报告和团队重复文档流程。"
      note="文件在你的浏览器中处理，无需上传。可一次完成文件信息清理、旋转、加水印和页码、固定表单内容及合并。"
    >
      <BatchPdfWorkbench />
    </AdvancedToolPage>
  );
}
