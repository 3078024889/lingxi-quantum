import { SHARE_IMAGES, SHARE_IMAGE_URL } from "@/lib/share-image";
import type { Metadata } from "next";
import { getTool } from "@/lib/tools/registry";
import {getGlobalTool,languageAlternates} from '@/lib/seo/global-seo';
import {toolGeoFact,toolZhSeoTitle} from '@/lib/seo/site-facts';

const SITE="https://lingxifield.com";

type SeoEntry={title:string;description:string;keywords:string[]};

const SEO:Record<string,SeoEntry>={
 "password-generator":{title:"密码生成器｜免费生成强随机密码，本地不上传",description:"免费不限次生成强随机密码：可选长度与字符集、批量生成、易记口令短语、强度评估。浏览器本地生成，不上传不保存。",keywords:["密码生成器","随机密码生成","强密码","在线生成密码","password generator"]},
 "text-counter":{title:"字数统计｜汉字英文词字符一键统计，免费本地",description:"粘贴文章立刻统计汉字、英文单词、字符、行数段落与阅读时长，带小红书、微博等平台字数上限进度。免费不限次，本地不上传。",keywords:["字数统计","字数计算","字符统计","文章字数统计","word counter"]},
 "zh-convert":{title:"简繁转换｜简体繁体互转（台湾/香港用词）",description:"简体转繁体、繁体转简体，可选台湾或香港用词，词组级转换。免费不限次，浏览器本地转换不上传。",keywords:["简繁转换","简体转繁体","繁体转简体","繁简转换","在线简繁转换"]},
 "json-formatter":{title:"JSON格式化与修复｜单引号尾逗号自动修，树形视图",description:"格式化、压缩、修复 JSON：单引号、无引号键、尾随逗号、注释自动修复并报告，中文报错定位，树形视图，转 CSV。免费不限次，本地处理。",keywords:["JSON格式化","JSON修复","JSON校验","json formatter","JSON转CSV"]},
 "office-to-pdf":{title:"Office转PDF｜Word/PPT/Excel转PDF、批量打包",description:"在线 Office 转 PDF：DOCX、PPTX、XLSX、ODF、CSV、TXT、RTF 一键转 PDF，批量打包 ZIP，页面预览，浏览器本地转换不上传。",keywords:["Office转PDF","Word转PDF","doc转pdf","docx转pdf","PPT转PDF","Excel转PDF"]},
 "e-sign-pdf":{
  title:"PDF电子签名与电子签章｜在线签字、盖章、骑缝章",
  description:"在线给 PDF 添加手写签名、电子签章、公章图片或骑缝章。上传后定位、调整大小、预览并导出，适合合同签字、PDF盖章等常见场景。",
  keywords:["PDF电子签名","电子签名","电子签章","PDF盖章","合同签名","合同盖章","PDF签字","在线签字","骑缝章","PDF骑缝章","公章图片"]
 },
 "pdf-editor":{title:"在线PDF编辑｜加文字、图片、签名与印章",description:"直接编辑 PDF：添加文字、图片、签名和印章，遮盖内容、旋转页面、选择页码并导出。",keywords:["PDF编辑","在线PDF编辑","PDF签名","PDF盖章"]},
 "pdf-merge-split":{title:"PDF合并与拆分｜在线合并PDF、按页拆分",description:"合并多个 PDF，或把一个 PDF 按页面拆分，处理完成后直接保存结果。",keywords:["PDF合并","合并PDF","PDF拆分","拆分PDF"]},
 "pdf-compress":{title:"PDF压缩｜在线减小PDF文件大小",description:"压缩扫描件和图片型 PDF，降低文件体积并尽量保留可用质量。",keywords:["PDF压缩","压缩PDF","PDF变小"]},
 "pdf-pages":{title:"PDF页面整理｜删除、提取、排序页面",description:"重新排列、提取或删除 PDF 页面，快速整理文档页序。",keywords:["PDF页面排序","PDF删除页面","PDF提取页面"]},
 "pdf-redact":{title:"PDF永久脱敏｜遮盖敏感信息",description:"对 PDF 中的身份证号、地址、账号等敏感区域进行不可逆遮盖。",keywords:["PDF脱敏","PDF打码","PDF遮盖"]},
 "pdf-ocr":{title:"扫描PDF文字识别｜生成可搜索PDF",description:"在本机识别扫描 PDF 全文，生成可搜索、可复制的双层 PDF，并导出 Word、Excel、TXT；文件不上传。",keywords:["PDF文字识别","扫描PDF转文字","PDF OCR","扫描件转可搜索PDF","PDF识别成Word","PDF识别成Excel"]},
 "pdf-to-jpg":{title:"PDF转JPG｜把PDF每页导出为图片",description:"把 PDF 页面转换为 JPG 图片并保存。",keywords:["PDF转JPG","PDF转图片","PDF转JPEG"]},
 "image-to-pdf-pro":{title:"图片转PDF｜多张图片合成一个PDF",description:"把 JPG、PNG 等多张图片按顺序排版并生成 PDF。",keywords:["图片转PDF","JPG转PDF","PNG转PDF"]},
 "ocr":{title:"图片文字识别｜图片转文字",description:"从照片、截图和扫描图片中识别并提取可复制文字。",keywords:["图片转文字","图片文字识别","截图转文字","OCR"]},
 "video-transcription":{title:"视频转文字｜提取视频语音和字幕文本",description:"把视频中的语音转成可编辑文字，并可导出字幕文件。",keywords:["视频转文字","视频提取文字","视频字幕提取","视频转字幕"]},
 "video-subtitle":{title:"视频加字幕｜自动字幕、抖音小红书样式、烧录MP4",description:"给视频自动加同语言字幕或导入 SRT/ASS 烧录，抖音大字/小红书/电影黑条样式可调，支持双语与逐条编辑，浏览器本地处理不上传。",keywords:["视频加字幕","自动字幕","字幕烧录","抖音字幕","双语字幕","srt导入"]},
 "text-to-speech":{title:"文字转语音｜语音合成配音朗读",description:"中文英文男女声把文字合成配音，长文本分段，导出 MP3/WAV 与同步字幕，浏览器本地合成。",keywords:["文字转语音","语音合成","TTS","配音","朗读","text to speech"]},
 "audio-transcription":{title:"音频转文字｜录音转文字",description:"把录音、采访、会议等音频内容转成可编辑文字。",keywords:["音频转文字","录音转文字","语音转文字"]},
 "subtitle-translate":{title:"字幕翻译｜SRT/VTT/ASS双语字幕九语言互译",description:"翻译 SRT、VTT、ASS、SSA、SBV 字幕并保留时间轴，可输出双语字幕、批量处理，本地翻译不上传。",keywords:["字幕翻译","SRT翻译","VTT翻译","ASS字幕翻译","双语字幕","视频字幕翻译"]},
 "subtitle-tools":{title:"字幕校对｜SRT/VTT/ASS/SBV互转与时间轴调整",description:"字幕格式互转、时间整体偏移、帧率转换与逐条校对，批量处理，本地完成不上传。",keywords:["SRT工具","VTT转SRT","ASS转SRT","字幕时间轴","字幕校对"]},
 "audio-editor":{title:"音频剪辑与格式转换｜裁剪拼接、变速变调、MP3/WAV/FLAC互转",description:"在线音频剪辑：波形拖拽裁剪、多段拼接、变速变调、音量淡入淡出、降噪强度可调，MP3、WAV、AAC、FLAC、OGG 互转与批量转换，浏览器本地处理不上传。",keywords:["音频剪辑","音频裁剪","音频拼接","音频格式转换","MP3转WAV","变速变调","音频降噪"]},
 "video-toolkit":{title:"在线视频工具｜压缩、裁剪、提取音频",description:"处理常见视频任务：压缩、裁剪、提取音频并保存结果。",keywords:["视频压缩","视频裁剪","视频提取音频"]},
 "video-dubbing":{title:"视频翻译配音｜生成英语配音和字幕",description:"将视频或音频转成英语配音，保存为 MP4 或 WAV，另可下载字幕。语音识别、翻译和配音在设备上完成。",keywords:["视频配音","视频翻译","翻译配音"]},
 "image-watermark-remover":{title:"图片去水印｜修复选中区域",description:"框选图片中需要移除的水印或覆盖区域并修复背景。仅处理有权使用的内容。",keywords:["图片去水印","去水印","图片修复"]},
 "batch-image-watermark-remover":{title:"批量图片去水印｜多图同位置处理",description:"批量处理多张图片相同位置的水印或覆盖区域。",keywords:["批量去水印","图片批量去水印"]},
 "video-watermark-remover":{title:"视频去水印｜处理固定区域",description:"处理视频中的固定水印区域并导出结果。仅处理有权使用的内容。",keywords:["视频去水印","去视频水印"]},
 "temp-mail":{title:"临时邮箱｜接收验证码与一次性邮件",description:"创建临时邮箱，用于接收验证码、确认链接和一次性通知。",keywords:["临时邮箱","一次性邮箱","验证码邮箱"]},
 "burn-after-read":{title:"阅后即焚｜一次性私密链接",description:"发送文字和附件，设置有效期与查看次数，访问后按规则失效。",keywords:["阅后即焚","一次性链接","私密分享"]},
 "id-photo-ai":{title:"AI证件照｜合格检测、换底色、规格库与打印排版",description:"上传正面照自动检测是否合格（遮脸、歪头、露耳、清晰度），浏览器本地抠图换白底蓝底红底，一寸二寸护照签证等规格即时预览，导出高清电子版与一版多张打印版。",keywords:["AI证件照","证件照换底","白底证件照","蓝底证件照","红底证件照","一寸照片","证件照制作"]},
 "remove-bg-alternative":{title:"remove.bg 替代｜抠图不限次、本地不上传、批量20张",description:"remove.bg 独立站已关闭。灵犀场抠图：透明 PNG 高清导出、换背景、批量 20 张 ZIP，浏览器本地处理不上传，每日免费限额内可用，超出开通工具包，有效期内无限使用全场100+实用工具，超级划算。",keywords:["remove.bg alternative","remove bg alternative","抠图替代","remove.bg替代","在线抠图","批量抠图","background remover alternative"]},
 "background-remover":{title:"图片抠图去背景｜透明PNG、换背景、批量抠图",description:"在线抠图：人像、商品、宠物一键去背景，导出透明 PNG 高清图，可换纯色、渐变或背景图，批量打包 ZIP，浏览器本地处理不上传。",keywords:["抠图","去背景","透明背景","换背景","商品图抠图","人像抠图","背景去除"]},
 "food-calorie":{title:"食物热量估算｜记录一餐的食物与卡路里",description:"记录食物和份量，估算一餐的热量与营养信息。",keywords:["卡路里计算","食物热量","热量估算"]},
 "heic-local":{title:"HEIC转JPG｜iPhone照片转JPG",description:"把 iPhone 常见 HEIC/HEIF 照片转换为 JPG。",keywords:["HEIC转JPG","HEIF转JPG","苹果照片转JPG"]},
 "avif-to-jpg":{title:"AVIF转JPG｜在线图片格式转换",description:"把 AVIF 图片转换为更通用的 JPG。",keywords:["AVIF转JPG","AVIF转换"]},
 "image-converter":{title:"图片格式转换｜JPG/PNG/WebP/HEIC任意互转",description:"JPG、PNG、WebP、AVIF、BMP、GIF、TIFF、HEIC 任意互转，批量50张打包ZIP，浏览器本地转换不上传，每日免费限额内可用，超出开通工具包，有效期内无限使用全场100+实用工具，超级划算。",keywords:["图片格式转换","图片转格式","格式转换","JPG转PNG","PNG转JPG","WebP转换","HEIC转换","image converter","convert image"]},
 "jpg-to-png":{title:"JPG转PNG｜在线图片格式转换",description:"把 JPG/JPEG 转换为 PNG 并保存。",keywords:["JPG转PNG","JPEG转PNG"]},
 "png-to-jpg":{title:"PNG转JPG｜在线图片格式转换",description:"把 PNG 转换为 JPG 并保存。",keywords:["PNG转JPG","PNG转JPEG"]},
 "webp-to-jpg":{title:"WebP转JPG｜在线图片格式转换",description:"把 WebP 转换为 JPG 或 PNG。",keywords:["WebP转JPG","WebP转JPEG"]},
 "svg-to-png":{title:"SVG转PNG｜矢量图导出PNG",description:"把 SVG 矢量图导出为 PNG 图片。",keywords:["SVG转PNG","SVG转换"]},
 "qr-safe-reader":{title:"二维码识别｜先看内容再决定是否打开",description:"上传二维码图片，先读取其中的文本或链接，再决定是否访问。",keywords:["二维码识别","二维码读取","QR识别"]},
 "privacy-cleaner":{title:"文件隐私清理｜删除图片EXIF与常见元数据",description:"清理图片 GPS、设备信息和常见文件元数据，减少隐私暴露。",keywords:["EXIF删除","图片GPS删除","文件隐私清理"]},
 "screenshot-redact":{title:"截图打码与脱敏｜遮盖敏感信息",description:"在截图上遮盖姓名、账号、地址等敏感区域并导出。",keywords:["截图打码","图片脱敏","截图遮盖"]},
 "long-image":{title:"长图拼接｜多张图片拼成长图",description:"把多张图片按顺序拼接为一张长图。",keywords:["长图拼接","图片拼接","多图拼接"]},
 "document-copy-layout":{title:"证件复印排版｜正反面排到A4",description:"把证件正反面排版到 A4，并可添加用途水印后导出。",keywords:["身份证复印排版","证件A4排版","证件复印"]},
 "batch-image":{title:"批量图片处理｜批量压缩与格式转换",description:"一次处理多张图片，批量压缩、转换格式并保存结果。",keywords:["批量图片处理","批量图片压缩","批量图片转换"]},
 "compress-image-to-100kb":{title:"图片压缩到100KB｜免费本地压缩，无需上传",description:"把图片压缩到100KB。浏览器本地处理，无需上传，免费使用。适合表单、证件照等体积限制场景。",keywords:["图片压缩到100KB","压缩到100KB","图片压缩","在线压缩图片","免费图片压缩"]},
 "heic-to-jpg":{title:"HEIC转JPG｜iPhone照片免费本地转换",description:"把 HEIC/HEIF 照片转为 JPG。浏览器本地转换，无需上传，免费使用。",keywords:["HEIC转JPG","HEIC转JPEG","HEIF转JPG","苹果照片转JPG","iPhone照片转JPG"]},
 "merge-pdf":{title:"PDF合并｜免费本地合并多个PDF",description:"合并多个 PDF 为一个文件。浏览器本地处理，无需上传，免费使用。",keywords:["PDF合并","合并PDF","在线合并PDF","PDF合成","免费PDF合并"]},
 "remove-exif":{title:"EXIF查看与清除｜看照片GPS位置并无损删除",description:"查看照片 EXIF：拍摄位置、相机型号、光圈快门与时间，GPS 红字警告；无损清除不伤画质，浏览器本地处理不上传。",keywords:["EXIF查看","照片GPS查看","删除图片EXIF","EXIF删除","清除EXIF","图片元数据清理"]},
};

function fallbackTitle(slug:string){
 return slug.split("-").map(x=>x.charAt(0).toUpperCase()+x.slice(1)).join(" ");
}

export function toolSeo(slug:string):SeoEntry{
 const custom=SEO[slug];if(custom)return custom;
 const tool=getTool(slug);
 if(tool)return{
  title:tool.titleZh,
  description:tool.oneLinerZh,
  keywords:[tool.titleZh,tool.titleEn,slug.replaceAll("-"," ")]
 };
 return{title:fallbackTitle(slug),description:"在线处理文件、图片、PDF、文本与常见日常任务。",keywords:[slug.replaceAll("-"," ")]};
}

export function buildToolMetadata(slug:string):Metadata{
 const seo=toolSeo(slug),canonical=`/tools/${slug}`;
 const fact=toolGeoFact(slug,'zh');
 const title=toolZhSeoTitle(slug)??seo.title;
 const brandedTitle:string=/LINGXIFIELD|灵犀场/i.test(title)?title:`${title}｜灵犀场 LINGXIFIELD`;
 const description=fact?.description??seo.description;
 return{
  title:{absolute:brandedTitle},
  description,
  keywords:seo.keywords,
  alternates:{canonical,...(getGlobalTool(slug)?{languages:languageAlternates(canonical)}:{})},
  openGraph:{images:SHARE_IMAGES,type:"website",url:`${SITE}${canonical}`,title:brandedTitle,description},
  twitter:{card:"summary_large_image",images:[SHARE_IMAGE_URL],title:brandedTitle,description},
  robots:{index:true,follow:true,"max-snippet":-1,"max-image-preview":"large"},
 };
}
