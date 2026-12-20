import type{Metadata}from'next';
import AdvancedToolPage from '@/components/tools/AdvancedToolPage';
import DocumentTranslateWorkbench from '@/components/tools/DocumentTranslateWorkbench';
import ToolGuide from '@/components/seo/ToolGuide';
import{languageAlternates}from'@/lib/seo/global-seo';
import {toolIntro} from '@/lib/tools/product-copy';

const slug = 'document-translate';
export const metadata:Metadata={title:'PDF 和 Word 文档翻译｜本地中英互译｜灵犀场',description:'在浏览器中翻译 PDF、Word、PowerPoint、Excel、EPUB 和文本文件。PDF 默认仅导出译文，也可选择原文译文对照。',alternates:{canonical:`/tools/${slug}`,languages:languageAlternates(`/tools/${slug}`)}};
export default function Page(){return <AdvancedToolPage title="PDF / 文档翻译" intro={toolIntro('zh',slug) ?? 'PDF / 文档翻译'} guide={<ToolGuide slug={slug}/>}><DocumentTranslateWorkbench/></AdvancedToolPage>}
