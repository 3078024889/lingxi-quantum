import {buildSearchOptimizedToolMetadata} from "@/lib/seo/search-tool-metadata";
import AdvancedToolPage from '@/components/tools/AdvancedToolPage';
import VideoDubbingWorkbench from '@/components/tools/VideoDubbingWorkbench';

export default function Page(){
 return <AdvancedToolPage title="视频翻译配音" intro="添加视频或音频，生成英语配音和字幕。处理完成后即可下载。">
  <VideoDubbingWorkbench/>
 </AdvancedToolPage>;
}
export const metadata=buildSearchOptimizedToolMetadata("video-dubbing","zh");
