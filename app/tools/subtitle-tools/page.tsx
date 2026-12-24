import {buildSearchOptimizedToolMetadata} from "@/lib/seo/search-tool-metadata";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import SubtitleWorkbench from "@/components/tools/SubtitleWorkbench";
export default function Page(){return <AdvancedToolPage title="字幕校对与格式转换" intro="SRT、VTT、ASS、SSA、SBV 互转，时间整体偏移与帧率转换，逐条改字校对，批量处理。字幕只在你的设备上处理，不上传。"><SubtitleWorkbench/></AdvancedToolPage>}
export const metadata=buildSearchOptimizedToolMetadata("subtitle-tools","zh");
