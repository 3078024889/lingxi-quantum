import type {Metadata} from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import ToolGuide from "@/components/seo/ToolGuide";
import VideoTranslateWorkbench from "@/components/tools/VideoTranslateWorkbench";
import {languageAlternates} from "@/lib/seo/global-seo";

export const metadata:Metadata={
 title:"视频翻译｜生成英文字幕并保存 MP4 或 SRT｜灵犀场",
 description:"选择视频文件或导入支持的公开视频链接，识别并翻译语音。可保留原音保存带字幕的 MP4，也可单独下载 SRT、VTT 或 TXT。",
 alternates:{canonical:"/tools/video-translate",languages:languageAlternates("/tools/video-translate")}
};

export default function Page(){
 return <AdvancedToolPage
  title="视频翻译"
  intro="添加视频并选择目标语言。可以下载带译文字幕的视频、单独保存字幕，或选择配音。"
  guide={<ToolGuide slug="video-translate"/>}
 ><VideoTranslateWorkbench/></AdvancedToolPage>
}
