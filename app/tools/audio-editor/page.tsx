import type { Metadata } from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import AudioEditorWorkbench from "@/components/tools/AudioEditorWorkbench";
import { languageAlternates } from "@/lib/seo/global-seo";

export const metadata: Metadata = {
  title: "音频剪辑与格式转换｜灵犀场",
  description: "波形拖拽裁剪、多段拼接、变速变调、音量淡入淡出、降噪，MP3/WAV/AAC/FLAC/OGG 互转与批量转换，浏览器本地处理不上传。",
  alternates: { canonical: "/tools/audio-editor", languages: languageAlternates("/tools/audio-editor") },
};

export default function Page() {
  return (
    <AdvancedToolPage
      title="音频剪辑与格式转换"
      intro="波形上拖拽选段裁剪、多段拼接、变速变调、降噪试听对比，导出 MP3、WAV、AAC、FLAC、OGG，也可批量转换格式。全部在浏览器本地完成，不上传。"
    >
      <AudioEditorWorkbench />
    </AdvancedToolPage>
  );
}
