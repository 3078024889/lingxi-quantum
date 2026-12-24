import { languageAlternates } from "@/lib/seo/global-seo";
import type { Metadata } from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import BackgroundRemoverWorkbench from "@/components/tools/BackgroundRemoverWorkbench";

export const metadata: Metadata = {
  title: "图片抠图去背景｜透明PNG、换背景色、批量抠图｜灵犀场",
  description:
    "在线抠图去背景：人像、商品、宠物一键抠出，导出透明 PNG 高清图，可换纯色、渐变或背景图，加投影，批量 20 张打包 ZIP。图片只在浏览器本地处理，不上传。",
  alternates: {
    canonical: "/tools/background-remover",
    languages: languageAlternates("/tools/background-remover"),
  },
};

export default function Page() {
  return (
    <AdvancedToolPage
      title="图片抠图 / 去背景"
      intro="上传人像、商品或宠物照片，一键抠出主体：保存透明 PNG，或换上纯色、渐变、背景图。边缘不完美可用修复画笔补，批量最多 20 张打包下载。图片不上传，只在你的浏览器里处理。"
    >
      <BackgroundRemoverWorkbench />
    </AdvancedToolPage>
  );
}
