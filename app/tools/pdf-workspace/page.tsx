import {buildSearchOptimizedToolMetadata} from '@/lib/seo/search-tool-metadata';
import AdvancedToolPage from '@/components/tools/AdvancedToolPage';
import PdfWorkspace from '@/components/tools/PdfWorkspace';
import PdfQuotaBanner from '@/components/tools/PdfQuotaBanner';
import LxText from '@/components/LxText';
import ToolGuide from '@/components/seo/ToolGuide';
export const metadata=buildSearchOptimizedToolMetadata('pdf-workspace','zh');
export default function Page(){return <AdvancedToolPage title={<LxText zh="PDF 页面整理" en="Organize PDF pages" ja="PDFページを整理" ko="PDF 페이지 정리" fr="Organiser les pages PDF" de="PDF-Seiten organisieren" es="Organizar páginas PDF" pt="Organizar páginas PDF" ar="تنظيم صفحات PDF"/>} intro="合并、拆分、旋转、删除与排序页面，文件在你的设备上处理。" guide={<ToolGuide slug="pdf-workspace"/>}><PdfQuotaBanner slug="pdf-workspace"/><PdfWorkspace/></AdvancedToolPage>}
