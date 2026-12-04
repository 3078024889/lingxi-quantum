import {buildSearchOptimizedToolMetadata} from "@/lib/seo/search-tool-metadata";
import AdvancedToolPage from '@/components/tools/AdvancedToolPage';
import ImageWatermarkWorkbench from '@/components/tools/ImageWatermarkWorkbench';

export default function Page(){
 return <AdvancedToolPage title="批量图片去水印" intro="在第一张图上框出要修复的位置，处理后逐张保存。">
  <ImageWatermarkWorkbench batch/>
 </AdvancedToolPage>;
}
export const metadata=buildSearchOptimizedToolMetadata("batch-image-watermark-remover","zh");
