import {buildSearchOptimizedToolMetadata} from "@/lib/seo/search-tool-metadata";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import SubtitleTranslateWorkbench from "@/components/tools/SubtitleTranslateWorkbench";
export default function Page(){return <AdvancedToolPage title="字幕翻译" intro="SRT、VTT、ASS、SSA、SBV 字幕九种语言互译，时间轴保持不变，可输出双语字幕，批量处理。字幕只在你的设备上翻译，不上传。"><SubtitleTranslateWorkbench/></AdvancedToolPage>}
export const metadata=buildSearchOptimizedToolMetadata("subtitle-translate","zh");
