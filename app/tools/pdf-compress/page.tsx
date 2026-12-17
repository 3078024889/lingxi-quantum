import {buildSearchOptimizedToolMetadata} from "@/lib/seo/search-tool-metadata";
import Link from "next/link";
import LxText from "@/components/LxText";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import PdfCompressWorkbench from "@/components/tools/PdfCompressWorkbench";
function Guide(){
 return <section aria-labelledby="pdf-guide" className="mt-6 space-y-4 rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-5">
  <div className="flex flex-wrap items-center justify-between gap-3">
   <h2 className="text-xl font-bold" id="pdf-guide"><LxText zh="PDF 压缩使用指南" en="How to compress a PDF"/></h2>
   <a className="underline" href="#pdf-compression"><LxText zh="返回压缩工具" en="Back to compressor"/></a>
  </div>
  <ol className="grid list-decimal gap-4 ps-5 md:grid-cols-3">
   <li><LxText zh="选择原 PDF 文件。" en="Choose your original PDF."/></li>
   <li><LxText zh="按清晰度要求选择压缩强度，开始处理。" en="Choose a compression level and start."/></li>
   <li><LxText zh="查看实际体积变化，下载并核对页面。" en="Check the actual file sizes, download and review."/></li>
  </ol>
  <details className="rounded-xl border border-[var(--lx-line)] p-3"><summary><LxText zh="压缩后文字模糊怎么办？" en="What if text looks blurry?"/></summary><p className="mt-2"><LxText zh="使用原文件重试，并选择轻度压缩。" en="Retry with the original file and select light compression."/></p></details>
  <nav className="flex flex-wrap gap-4"><Link className="underline" href="/tools/pdf-merge-split"><LxText zh="PDF 合并与拆分" en="Merge or split PDFs"/></Link><Link className="underline" href="/tools/pdf-to-jpg"><LxText zh="PDF 转图片" en="PDF to images"/></Link><Link className="underline" href="/tools/pdf-protect"><LxText zh="PDF 加密" en="Protect a PDF"/></Link></nav>
 </section>;
}
export default function Page(){
 return <AdvancedToolPage title="PDF 压缩" intro="适合扫描件和图片型 PDF 的真实压缩模式。" guide={<Guide/>}><PdfCompressWorkbench/></AdvancedToolPage>;
}
export const metadata=buildSearchOptimizedToolMetadata("pdf-compress","zh");
