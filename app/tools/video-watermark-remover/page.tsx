import {buildSearchOptimizedToolMetadata} from "@/lib/seo/search-tool-metadata";
import AdvancedToolPage from '@/components/tools/AdvancedToolPage';
import VideoWatermarkWorkbench from '@/components/tools/VideoWatermarkWorkbench';

export default function Page(){
 return <AdvancedToolPage title="视频去水印 · 单个 / 批量 / 分享链接" intro="添加你有权编辑的视频，框住固定位置的文字或水印。处理后可预览并下载。">
  <VideoWatermarkWorkbench/>
 </AdvancedToolPage>;
}
export const metadata=buildSearchOptimizedToolMetadata("video-watermark-remover","zh");
