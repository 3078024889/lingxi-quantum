import { languageAlternates } from "@/lib/seo/global-seo";
import type { Metadata } from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import ZhConvertWorkbench from "@/components/tools/ZhConvertWorkbench";
export const metadata: Metadata = {
  title: "简繁转换｜简体繁体互转（台湾/香港用词）免费本地｜灵犀场",
  description: "在线简繁转换：简体转繁体（台湾、香港用词）、繁体转简体，词组级转换更准确。免费不限次，文字在浏览器本地转换，不上传。",
  alternates: { canonical: "/tools/zh-convert", languages: languageAlternates("/tools/zh-convert") },
};
export default function Page() {
  return (
    <AdvancedToolPage title="简繁转换" intro="简体与繁体互转，可选台湾或香港用词，词组级转换（例如「软件」转「軟體」）。免费不限次，文字只在你的浏览器里转换，不上传。">
      <ZhConvertWorkbench />
    </AdvancedToolPage>
  );
}
