import type { Metadata } from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import ToolGuide from "@/components/seo/ToolGuide";
import VideoSubtitleWorkbench from "@/components/tools/VideoSubtitleWorkbench";
import { languageAlternates } from "@/lib/seo/global-seo";

export const metadata: Metadata = {
  title: "视频加字幕｜自动识别字幕、抖音小红书样式、烧录导出 MP4｜灵犀场",
  description: "给中文/外语视频自动加同语言字幕，也可导入 SRT/ASS 烧录。抖音大字、小红书、电影黑条等样式，字号颜色描边位置可调，支持双语字幕与逐条编辑，浏览器本地处理不上传。",
  alternates: { canonical: "/tools/video-subtitle", languages: languageAlternates("/tools/video-subtitle") },
};

export default function Page() {
  return (
    <AdvancedToolPage
      title="视频加字幕"
      intro="上传视频自动识别同语言字幕，或导入已有 SRT/ASS；选抖音/小红书样式，逐条改好后烧录导出 MP4，也可保存 SRT/VTT/ASS。全部在你的浏览器里完成。"
      guide={<ToolGuide slug="video-subtitle" />}
    >
      <VideoSubtitleWorkbench />
    </AdvancedToolPage>
  );
}
