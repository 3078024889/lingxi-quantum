import {buildSearchOptimizedToolMetadata} from "@/lib/seo/search-tool-metadata";
import AdvancedToolPage from '@/components/tools/AdvancedToolPage';
import ImageWatermarkWorkbench from '@/components/tools/ImageWatermarkWorkbench';

export default function Page(){
 return <AdvancedToolPage title="批量图片去水印" intro="智能识别水印位置，框选或涂抹一次修复整批；逐张保存或 ZIP 打包下载。仅处理自有或已授权图片。">
  <ImageWatermarkWorkbench batch/>
 </AdvancedToolPage>;
}
export const metadata=buildSearchOptimizedToolMetadata("batch-image-watermark-remover","zh");
