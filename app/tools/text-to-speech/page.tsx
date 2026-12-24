import { languageAlternates } from "@/lib/seo/global-seo";
import type { Metadata } from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import TextToSpeechWorkbench from "@/components/tools/TextToSpeechWorkbench";

export const metadata: Metadata = {
  title: "文字转语音｜中文英文配音、朗读导出MP3｜灵犀场",
  description:
    "在线文字转语音：中文、英文男女声配音，长文本自动分段，可调语速音调，加停顿，导出 MP3/WAV 和同步字幕 SRT。语音在浏览器本地合成，文字不上传。",
  alternates: {
    canonical: "/tools/text-to-speech",
    languages: languageAlternates("/tools/text-to-speech"),
  },
};

export default function Page() {
  return (
    <AdvancedToolPage
      title="文字转语音 / 配音朗读"
      intro="粘贴文字，选中文或英文男女声，一键生成配音：长文本自动分段，可调语速和音调，插入停顿，导出 MP3、WAV 和同步字幕。语音在你的浏览器本地合成，文字不上传。"
    >
      <TextToSpeechWorkbench />
    </AdvancedToolPage>
  );
}
