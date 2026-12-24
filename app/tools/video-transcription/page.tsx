import {buildSearchOptimizedToolMetadata} from "@/lib/seo/search-tool-metadata";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import TranscriptionWorkbench from "@/components/tools/TranscriptionWorkbench";
import ToolGuide from "@/components/seo/ToolGuide";
export default function Page(){return <><AdvancedToolPage title="视频转文字 / 自动字幕" intro="上传视频，在浏览器本地识别语音，逐句校对后导出 TXT / Word / SRT / VTT 字幕，视频不上传。"><TranscriptionWorkbench video/></AdvancedToolPage><ToolGuide slug="video-transcription"/></>}
export const metadata=buildSearchOptimizedToolMetadata("video-transcription","zh");
