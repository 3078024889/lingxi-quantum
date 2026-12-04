import type {Metadata} from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import VideoTranslateWorkbench from "@/components/tools/VideoTranslateWorkbench";
import {languageAlternates} from "@/lib/seo/global-seo";

export const metadata:Metadata={
 title:"视频翻译｜批量视频、链接翻译、字幕与 AI 配音｜灵犀场",
 description:"批量上传视频或导入支持的公开视频链接，自动识别并翻译语音。可下载带译文字幕的 MP4 或单独保存字幕，也可添加配音。",
 alternates:{canonical:"/tools/video-translate",languages:languageAlternates("/tools/video-translate")}
};

export default function Page(){
 return <AdvancedToolPage
  title="视频翻译"
  intro="添加视频并选择目标语言。可以下载带译文字幕的视频、单独保存字幕，或选择配音。"
 ><VideoTranslateWorkbench/></AdvancedToolPage>
}
