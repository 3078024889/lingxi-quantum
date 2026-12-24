import type {PublicToolSurfaceItem} from './public-surface';
import type {LingxiIconName} from '@/components/LingxiMiniIcon';

export const HOME_TOOL_SHORTCUTS=[
 {slug:'document-translate',icon:'translate',zh:'PDF 翻译',leadZh:'翻译 PDF，核对原文和译文。'},
 {slug:'pdf-editor',icon:'pdf',zh:'PDF 编辑',leadZh:'在 PDF 中添加文字、图片和签名。'},
 {slug:'e-sign-pdf',icon:'document',zh:'PDF 电子签名',leadZh:'在 PDF 上添加签名和文字。'},
 {slug:'temp-mail',icon:'mail',zh:'临时邮箱',leadZh:'临时收取验证码和邮件。'},
 {slug:'burn-after-read',icon:'burn',zh:'阅后即焚',leadZh:'分享按时间或查看次数失效的链接。'},
 {slug:'video-watermark-remover',icon:'video',zh:'视频去水印',leadZh:'框选视频中的水印区域进行处理。'},
 {slug:'image-watermark-remover',icon:'image',zh:'图片去水印',leadZh:'选定图片水印区域，预览处理结果。'},
 {slug:'video-translate',icon:'translate',zh:'视频翻译',leadZh:'翻译视频内容，查看译文和字幕。'},
] as const satisfies readonly {slug:string;icon:LingxiIconName;zh:string;leadZh:string}[];

/** Curated entry points, not a replacement for stable search / SEO URLs. */
export const CORE_TOOL_WORKSPACES=[
 ...HOME_TOOL_SHORTCUTS.map(({slug,zh})=>({slug,icon:slug,zh})),
 {slug:'food-calorie',icon:'food-calorie',zh:'卡路里识别'},
 {slug:'pdf-workspace',icon:'merge-pdf',category:'pdf',zh:'PDF 页面整理',en:'Organize PDF pages',leadZh:'合并、拆分、旋转和排序，拖动页面就能完成。',leadEn:'Merge, split, rotate and reorder pages in one place.'},
 {slug:'compress-pdf',icon:'compress-pdf',category:'pdf'},
 {slug:'image-to-pdf',icon:'image-to-pdf',category:'pdf'},
 {slug:'image-workspace',icon:'resize-image',category:'image',zh:'图片编辑工作区',en:'Image workspace',leadZh:'裁剪、缩放、签名和水印，不用重复上传。',leadEn:'Crop, resize, sign and watermark without uploading again.'},
 {slug:'ocr',icon:'ocr',category:'recognition'},
 {slug:'audio-transcription',icon:'audio-transcription',category:'subtitle'},
 {slug:'xlsx-to-csv',icon:'xlsx-to-csv',category:'table'},
] as const;

export function coreToolSurface(tools:PublicToolSurfaceItem[]):PublicToolSurfaceItem[]{
 return CORE_TOOL_WORKSPACES.flatMap(entry=>{
  const item=tools.find(tool=>tool.slug===entry.slug);
  if(!item)return [];
  return [{
   ...item,
   ...('zh' in entry?{titleZh:entry.zh}:{}),
   ...('en' in entry?{titleEn:entry.en,descZh:entry.leadZh,descEn:entry.leadEn}:{}),
  }];
 });
}
export function coreToolIcon(slug:string){return CORE_TOOL_WORKSPACES.find(entry=>entry.slug===slug)?.icon||slug}

/** Old size-specific search links share the same daily tool, never extra free uses. */
const QUOTA_SLUG_ALIASES:Record<string,string>={'image-to-pdf-pro':'image-to-pdf','heic-local':'heic-to-jpg'};
export function quotaToolSlug(slug:string){
 if(/^compress-image-to-(20|50|100|200|500)kb$/.test(slug))return 'compress-image';
 return QUOTA_SLUG_ALIASES[slug]??slug;
}
