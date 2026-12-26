import {additionalToolPassProducts} from "./toolpass-reference-products";

export const comparisonCategories = {
 pdf: ["PDF", "PDF"], translation: ["翻译", "Translation"], image: ["图片", "Images"],
 photo: ["证件照", "ID photos"], video: ["视频", "Video"], audio: ["音频与字幕", "Audio & subtitles"],
 ocr: ["文字识别", "OCR"], file: ["文件转换", "Conversion"], privacy: ["隐私", "Privacy"], food: ["饮食记录", "Nutrition"],
} as const;

export type ComparisonCategory = keyof typeof comparisonCategories;
type Billing = "free" | "monthly" | "annual" | "credits" | "one-time" | "api" | "metered" | "upgrade";
type Platform = "web" | "desktop" | "mobile" | "api";
type Processing = "local" | "cloud";
type Label = readonly [string, string];

export type ComparisonPrice = {
 plan: string;
 currency: "USD" | "EUR";
 minor: number;
 cycle: "monthly" | "annual" | "credits" | "week" | "hour" | "one-time";
 market: string;
 credits?: number;
 terms?: Label;
};

export type ToolComparison = {
 name: string;
 vendor: string;
 official: string;
 category: ComparisonCategory;
 tools: string[];
 tasks: Label;
 billing: Billing[];
 platform: Platform[];
 processing?: Processing[];
 batch?: boolean;
 free?: Label;
 prices?: ComparisonPrice[];
 verifiedOn: string;
};

const verifiedOn = "2026-12-26";
const sourceRows: Omit<ToolComparison, "verifiedOn">[] = [
 {name:"Adobe Acrobat",vendor:"Adobe",official:"https://www.adobe.com/acrobat/pricing.html",category:"pdf",
  tools:["e-sign-pdf","pdf-editor","pdf-compress"],tasks:["编辑 PDF、填写与签名","Edit, fill and sign PDFs"],billing:["monthly","annual"],platform:["web","desktop","mobile"],
  prices:[{plan:"Standard",currency:"USD",minor:2499,cycle:"monthly",market:"US"},{plan:"Standard",currency:"USD",minor:17988,cycle:"annual",market:"US",terms:["年约，按月支付","Annual commitment, billed monthly"]}]},
 {name:"Smallpdf",vendor:"Smallpdf",official:"https://smallpdf.com/pricing",category:"pdf",
  tools:["pdf-compress","e-sign-pdf","pdf-ocr"],tasks:["压缩、签名、PDF OCR","Compression, signing and PDF OCR"],billing:["free","monthly","annual"],platform:["web","mobile"],batch:true,
  free:["免费方案限制下载次数","The free plan limits downloads"]},
 {name:"DeepL",vendor:"DeepL",official:"https://www.deepl.com/en/pro",category:"translation",tools:["document-translate"],
  tasks:["文本与文档翻译","Text and document translation"],billing:["free","monthly","annual"],platform:["web","desktop","mobile"],processing:["cloud"]},
 {name:"Canva",vendor:"Canva",official:"https://www.canva.com/pricing/",category:"image",tools:["image-workspace"],
  tasks:["图片设计、编辑与模板","Image design, editing and templates"],billing:["free","monthly","annual"],platform:["web","desktop","mobile"]},
 {name:"CapCut",vendor:"CapCut",official:"https://www.capcut.com/pricing",category:"video",tools:["video-toolkit","video-translate"],
  tasks:["视频编辑与字幕","Video editing and captions"],billing:["free","monthly","credits"],platform:["web","desktop","mobile"]},
 {name:"iLovePDF",vendor:"iLovePDF",official:"https://www.ilovepdf.com/pricing",category:"pdf",tools:["pdf-merge-split","pdf-compress","e-sign-pdf"],
  tasks:["PDF 合并、压缩与签名","Merge, compress and sign PDFs"],billing:["free","monthly","annual"],platform:["web","desktop","mobile"],batch:true},
 {name:"PDF24",vendor:"geek Software",official:"https://tools.pdf24.org/en/",category:"pdf",tools:["pdf-merge-split","pdf-compress","e-sign-pdf"],
  tasks:["PDF 合并、压缩与签名","Merge, compress and sign PDFs"],billing:["free"],platform:["web","desktop"],processing:["local","cloud"],
  free:["在线工具免费，也可使用 Windows 离线版","Free browser tools and an offline Windows edition"]},
 {name:"VEED",vendor:"VEED",official:"https://www.veed.io/pricing",category:"video",tools:["video-toolkit","subtitle-translate"],
  tasks:["在线视频编辑、字幕与转录","Online video editing, subtitles and transcription"],billing:["free","monthly","annual"],platform:["web"],processing:["cloud"]},
 {name:"Kapwing",vendor:"Kapwing",official:"https://www.kapwing.com/pricing",category:"video",tools:["video-toolkit","subtitle-translate"],
  tasks:["视频编辑与自动字幕","Video editing and automatic subtitles"],billing:["free","monthly","annual"],platform:["web"],processing:["cloud"]},
 {name:"Descript",vendor:"Descript",official:"https://www.descript.com/pricing",category:"audio",tools:["audio-transcription","video-transcription"],
  tasks:["音视频转录与文字剪辑","Audio/video transcription and text-based editing"],billing:["free","monthly","annual"],platform:["web","desktop"],
  prices:[{plan:"Hobbyist",currency:"USD",minor:2400,cycle:"monthly",market:"US"},{plan:"Hobbyist",currency:"USD",minor:19200,cycle:"annual",market:"US",terms:["按年计费","Billed annually"]}]},
 {name:"Tinify",vendor:"Tinify",official:"https://tinypng.com/pricing/web",category:"image",tools:["compress-image","batch-image"],
  tasks:["批量压缩和转换图片","Batch image compression and conversion"],billing:["free","annual"],platform:["web"],batch:true,
  free:["每次最多压缩 20 张，每张至多 5 MB","Compress up to 20 images per session, up to 5 MB each"],
  prices:[{plan:"Web Pro",currency:"USD",minor:3900,cycle:"annual",market:"US",terms:["按年计费","Billed annually"]}]},
 {name:"Squoosh",vendor:"GoogleChromeLabs",official:"https://squoosh.app/",category:"image",tools:["compress-image"],
  tasks:["本地图片压缩","On-device image compression"],billing:["free"],platform:["web"],processing:["local"],
  free:["浏览器压缩","Browser compression"]},
 {name:"Photopea",vendor:"Photopea",official:"https://www.photopea.com/",category:"image",tools:["image-workspace"],
  tasks:["在浏览器编辑图片","Edit images in the browser"],billing:["free"],platform:["web"],processing:["local"],
  free:["官网提供免费在线编辑器","Free browser editor"]},
 {name:"IDPhoto4You",vendor:"IDPhoto4You",official:"https://www.idphoto4you.com/",category:"photo",tools:["id-photo-ai"],
  tasks:["按国家规格裁切证件照","Crop passport photos to country-specific sizes"],billing:["free"],platform:["web"],
  free:["免费制作证件尺寸照片","Free passport-size photo creation"]},
 {name:"OCR.space",vendor:"a9t9",official:"https://ocr.space/ocrapi",category:"ocr",tools:["ocr","pdf-ocr"],
  tasks:["通过 API 识别图片和 PDF 文字","Extract text from images and PDFs via API"],billing:["free","api"],platform:["api"],processing:["cloud"],
  free:["免费 API 每个 IP 每天 500 次请求","Free API allows 500 requests per IP per day"]},
 {name:"CloudConvert",vendor:"CloudConvert",official:"https://cloudconvert.com/pricing",category:"file",tools:["pdf-to-word"],
  tasks:["在线文件格式转换","Online file conversion"],billing:["free","monthly","credits","one-time","api"],platform:["web","api"],processing:["cloud"],batch:true,
  free:["每天 10 个转换积分，适用免费方案限制","10 conversion credits per day under free-plan limits"]},
 {name:"Convertio",vendor:"Convertio",official:"https://convertio.co/pricing/",category:"file",tools:["pdf-to-word"],
  tasks:["在线文档与媒体转换","Online document and media conversion"],billing:["monthly","annual","credits"],platform:["web"],processing:["cloud"],batch:true,
  prices:[{plan:"Lite",currency:"USD",minor:1199,cycle:"monthly",market:"US"},{plan:"Lite",currency:"USD",minor:8388,cycle:"annual",market:"US",terms:["按年计费","Billed annually"]}]},
 {name:"Maildrop",vendor:"Maildrop",official:"https://maildrop.cc/",category:"privacy",tools:["temp-mail"],
  tasks:["一次性邮箱","Disposable inboxes"],billing:["free"],platform:["web"],processing:["cloud"],
  free:["免费公共邮箱，不适合收发敏感信息","Free public inboxes for non-sensitive mail"]},
 {name:"Onetime Secret",vendor:"Onetime Secret",official:"https://onetimesecret.com/en/pricing",category:"privacy",tools:["burn-after-read"],
  tasks:["用单次链接分享敏感文本","Share sensitive text with a one-time link"],billing:["free","monthly"],platform:["web"],processing:["cloud"]},
 {name:"fatsecret",vendor:"fatsecret",official:"https://www.fatsecret.com/",category:"food",tools:["food-calorie"],
  tasks:["食物数据库与饮食记录","Food database and meal logging"],billing:["free","upgrade"],platform:["web","mobile"]},
 {name:"Sejda",vendor:"Sejda",official:"https://www.sejda.com/upgrade",category:"pdf",tools:["pdf-editor","pdf-merge-split","e-sign-pdf"],
  tasks:["PDF 编辑、拆分、合并和签名","PDF editing, splitting, merging and signing"],billing:["free","one-time","monthly","annual"],platform:["web","desktop"],processing:["local","cloud"],
  prices:[{plan:"Web Week Pass",currency:"USD",minor:500,cycle:"week",market:"US"},{plan:"Web Monthly",currency:"USD",minor:750,cycle:"monthly",market:"US"}]},
 {name:"Fotor",vendor:"Fotor",official:"https://www.fotor.com/pricing/",category:"image",tools:["image-workspace"],
  tasks:["图片编辑与设计素材","Photo editing and design assets"],billing:["free","monthly","annual","credits"],platform:["web"]},
 {name:"Clideo",vendor:"Clideo",official:"https://clideo.com/pricing",category:"video",tools:["video-toolkit","video-translate"],
  tasks:["视频压缩、转换和字幕","Video compression, conversion and subtitles"],billing:["free","monthly","annual"],platform:["web"]},
 {name:"Sonix",vendor:"Sonix",official:"https://sonix.ai/pricing",category:"audio",tools:["audio-transcription","video-transcription"],
  tasks:["语音转录与转录稿翻译","Speech transcription and transcript translation"],billing:["metered","monthly","annual"],platform:["web"],processing:["cloud"],
  prices:[{plan:"Pay As You Go",currency:"USD",minor:1000,cycle:"hour",market:"US"}]},
 {name:"Happy Scribe",vendor:"Happy Scribe",official:"https://www.happyscribe.com/pricing",category:"audio",tools:["audio-transcription","subtitle-translate"],
  tasks:["转录、字幕及人工服务选项","Transcription, subtitles and human service options"],billing:["free","monthly","annual"],platform:["web"],processing:["cloud"]},
 {name:"Notta",vendor:"Notta",official:"https://www.notta.ai/en/pricing",category:"audio",tools:["audio-transcription"],
  tasks:["音频转录和会议笔记","Audio transcription and meeting notes"],billing:["free","monthly","annual"],platform:["web","mobile"],processing:["cloud"]},
 {name:"Rev",vendor:"Rev",official:"https://www.rev.com/pricing",category:"audio",tools:["audio-transcription","video-transcription"],
  tasks:["自动和人工转录、视频字幕","Automated and human transcription and video captions"],billing:["free","monthly","annual","metered"],platform:["web"],processing:["cloud"]},
 {name:"FreeConvert",vendor:"FreeConvert",official:"https://www.freeconvert.com/pricing",category:"file",tools:["video-toolkit","compress-image","pdf-to-word"],
  tasks:["批量文件、图片和视频转换","Batch conversion of files, images and video"],billing:["free","monthly","annual","credits","api"],platform:["web","api"],processing:["cloud"],batch:true},
 {name:"OnlineOCR",vendor:"OnlineOCR",official:"https://www.onlineocr.net/",category:"ocr",tools:["ocr","pdf-ocr"],
  tasks:["识别扫描图片和 PDF 中的文本","Extract text from scanned images and PDFs"],billing:["free"],platform:["web"]},

 {name:"PDFgear",vendor:"PDFgear",official:"https://www.pdfgear.com/",category:"pdf",tools:["pdf-editor","pdf-compress","e-sign-pdf"],
  tasks:["PDF 编辑、压缩和签名","PDF editing, compression and signing"],billing:["free"],platform:["web","desktop","mobile"]},
 {name:"GIMP",vendor:"The GIMP Team",official:"https://www.gimp.org/",category:"image",tools:["image-workspace"],
  tasks:["图像编辑、照片修整","Image editing and photo retouching"],billing:["free"],platform:["desktop"],processing:["local"]},
 {name:"Inkscape",vendor:"Inkscape Project",official:"https://inkscape.org/",category:"image",tools:["svg-to-png"],
  tasks:["矢量图编辑与 SVG 导出","Vector editing and SVG export"],billing:["free"],platform:["desktop"],processing:["local"]},
 {name:"ImageOptim",vendor:"ImageOptim",official:"https://imageoptim.com/mac",category:"image",tools:["compress-image","remove-exif"],
  tasks:["在 Mac 上批量优化图片和清理元数据","Batch image optimization and metadata removal on Mac"],billing:["free"],platform:["desktop"],processing:["local"],batch:true},
 {name:"ImageMagick",vendor:"ImageMagick Studio",official:"https://imagemagick.org/",category:"image",tools:["batch-image"],
  tasks:["批量图片转换与缩放","Batch image conversion and resizing"],billing:["free"],platform:["desktop"],processing:["local"],batch:true},
 {name:"XnConvert",vendor:"XnSoft",official:"https://www.xnview.com/en/xnconvert/",category:"image",tools:["batch-image"],
  tasks:["批量处理和转换图片","Batch image processing and conversion"],billing:["free","upgrade"],platform:["desktop"],processing:["local"],batch:true,
  free:["个人与指定非商业场景免费，企业使用需核对许可","Free for personal and eligible noncommercial use; check the commercial license"]},
 {name:"HandBrake",vendor:"HandBrake Team",official:"https://handbrake.fr/",category:"video",tools:["video-toolkit"],
  tasks:["本地视频转码与压缩","Local video transcoding and compression"],billing:["free"],platform:["desktop"],processing:["local"]},
 {name:"Shotcut",vendor:"Meltytech",official:"https://shotcut.org/",category:"video",tools:["video-toolkit"],
  tasks:["剪辑视频并转换格式","Edit videos and convert formats"],billing:["free"],platform:["desktop"],processing:["local"]},
 {name:"Kdenlive",vendor:"KDE",official:"https://kdenlive.org/",category:"video",tools:["video-toolkit"],
  tasks:["多轨视频编辑与导出","Multi-track video editing and export"],billing:["free"],platform:["desktop"],processing:["local"]},
 {name:"Audacity",vendor:"Audacity Team",official:"https://www.audacityteam.org/",category:"audio",tools:["audio-cleanup","audio-trim"],
  tasks:["音频编辑与降噪","Audio editing and noise reduction"],billing:["free"],platform:["desktop"],processing:["local"]},

];

export const toolComparisons: ToolComparison[] = [...sourceRows,...additionalToolPassProducts].map(row => ({...row, verifiedOn}));
