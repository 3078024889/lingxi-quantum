// 表格数据类（xlsx-to-csv/csv-to-xlsx/csv-json/ics-to-csv/vcf-to-csv）全免费不限次引流，不在此列。
// Original free tool exports. Existing paid tools keep their own payment contracts.
// Long-tail single-purpose PDF tools (crop/flatten/grayscale/metadata/annotations/
// rasterize/inspect/search/bates/page-size/viewer-preferences/halve-pages/
// pages-per-sheet/web-optimize) are intentionally NOT metered: free with no
// daily cap, local processing, SEO landing + funnel to the batch PDF workbench.
// The PDF workspace family (pdf-workspace/compare/overlay/attachments/bookmarks)
// follows the unified rule instead: 1 free use/day, admins 10/day, pass
// unlimited — disclosed on the first screen by PdfQuotaBanner. One whole job
// counts once even when it needs two input files. Security tools stay metered.
export const METERED_EXPORT_TOOL_ID="metered-tool-export";
export const DAILY_FREE_EXPORTS=5;
// Text-note creation has server-side metering; paid file sharing keeps its contract.
export const METERED_OPERATION_TOOL_IDS=['burn-after-read'] as const;
export const METERED_TOOL_IDS=[
  "document-translate",
  "avif-to-jpg",
  "batch-image",
  "compress-image",
  "compress-image-to-100kb",
  "compress-image-to-200kb",
  "compress-image-to-20kb",
  "compress-image-to-500kb",
  "compress-image-to-50kb",
  "compress-pdf",
  "document-copy-layout",
  "docx-to-txt",
  "file-compare",
  "file-type-detector",
  "heic-to-jpg",
  "image-to-pdf",
  "image-converter",
  "jpg-to-png",
  "long-image",
  "merge-pdf",
  "ocr",
  "pdf-compress",
  "pdf-merge-split",
  "pdf-pages",
  "pdf-watermark",
  "pdf-page-numbers",
  "pdf-to-text",
  "pdf-to-markdown",
  "jfif-to-jpg",
  "bmp-to-png",
  "ico-to-png",
  "gif-to-jpg",
  "epub-to-txt",
  "odt-to-txt",
  "rotate-video",
  "reverse-video",
  "loop-video",
  "stop-motion-video",
  "pdf-to-jpg",
  "png-to-jpg",
  "pptx-to-txt",
  "privacy-cleaner",
  "remove-exif",
  "resize-image",
  "screenshot-redact",
  "split-pdf",
  "subtitle-tools",
  "svg-to-png",
  "video-toolkit",
  "webp-to-jpg",
  "pdf-workspace",
  "pdf-compare",
  "pdf-overlay",
  "pdf-attachments",
  "pdf-bookmarks",
  "pdf-header-footer",
  "pdf-protect",
  "pdf-unlock",
  "pdf-permissions",
  "ai-image-check",
  "ai-video-audio-check"
] as const;
const ids:ReadonlySet<string>=new Set([...METERED_TOOL_IDS,...METERED_OPERATION_TOOL_IDS]);
export function isMeteredTool(slug:string){return ids.has(slug)}
export function isMeteredOperationTool(slug:string){return (METERED_OPERATION_TOOL_IDS as readonly string[]).includes(slug)}
