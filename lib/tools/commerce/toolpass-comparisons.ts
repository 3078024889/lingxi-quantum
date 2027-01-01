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
 cycle: "monthly" | "annual" | "credits" | "week" | "hour" | "one-time" | "per-thousand" | "per-million-characters" | "per-thousand-pages";
 market: string;
 credits?: number;
 terms?: Label;
 annualCommitment?: boolean;
 source?: string;
 checkedAt?: string;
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
 verifiedOn?: string;
 enterpriseQuote?: boolean;
};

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

const verifiedOn = "2026-12-27";
const verifiedPricing: Record<string, Pick<ToolComparison,"prices"|"free"|"enterpriseQuote"|"verifiedOn"> & {official?:string}> = {
 "PDF Expert": {prices:[
  {plan:"Essential",currency:"USD",minor:4999,cycle:"annual",market:"US",terms:["每月 50 次 PDF Copilot 提问","50 PDF Copilot questions per month"]},
  {plan:"Pro",currency:"USD",minor:7999,cycle:"annual",market:"US",terms:["每月 200 次 PDF Copilot 提问","200 PDF Copilot questions per month"]},
  {plan:"Lifetime",currency:"USD",minor:13999,cycle:"one-time",market:"US",terms:["仅 Mac；后续新增功能可能单独收费","Mac only; some future features may cost extra"]},
 ],enterpriseQuote:true},
 "Nitro PDF": {enterpriseQuote:true},
 "Xodo": {official:"https://xodo.com/pdf-studio",prices:[
  {plan:"PDF Studio",currency:"USD",minor:1999,cycle:"monthly",market:"US",terms:["桌面版单用户许可","Desktop single-user license"]},
  {plan:"PDF Studio",currency:"USD",minor:11988,cycle:"annual",market:"US",terms:["折合 US$9.99/月，桌面版单用户许可","US$9.99/month equivalent; desktop single-user license"]},
  {plan:"PDF Studio Perpetual",currency:"USD",minor:24000,cycle:"one-time",market:"US",terms:["桌面版，每用户一次付费","One-time desktop license per user"]},
 ],enterpriseQuote:true},
 "PDF Candy": {official:"https://static.pdfcandy.com/help.html",prices:[
  {plan:"Web Monthly",currency:"USD",minor:600,cycle:"monthly",market:"US",terms:["网页端，单个任务最大 500 MB","Web access; up to 500 MB per task"]},
  {plan:"Desktop + Web Lifetime",currency:"USD",minor:9900,cycle:"one-time",market:"US"},
 ],free:["可免费使用，处理有额度限制","Free access with processing limits"]},
 "Cleanup.pictures": {official:"https://cleanup.pictures/support",prices:[
  {plan:"Pro",currency:"USD",minor:500,cycle:"monthly",market:"US"},
  {plan:"Pro",currency:"USD",minor:3600,cycle:"annual",market:"US",terms:["年付，折合 US$3/月","Billed yearly, equivalent to US$3/month"]},
 ],free:["可免费试用，输出分辨率受限","Free use with limited output resolution"]},
 "Clideo": {free:["可免费使用部分功能，适用单独额度限制","Some features are free with separate usage limits"]},
 "VEED": {official:"https://www.veed.io/tools/video-editor",free:["免费项目支持基础裁剪、缩放和添加文字","Free projects include basic trimming, resizing and adding text"]},
 "Onetime Secret": {official:"https://onetimesecret.com/en/pricing",verifiedOn:"2026-12-31",
  prices:[{plan:"Identity Plus",currency:"EUR",minor:3500,cycle:"monthly",market:"EU",terms:["自定义品牌及额外域名","Custom branding and additional domains"]},
   {plan:"Team Plus",currency:"EUR",minor:12500,cycle:"monthly",market:"EU",terms:["单点登录及团队权限","SSO and team access controls"]}],
  free:["一次性链接，有效期最长 14 天；含 1 个自定义域名","One-time links up to 14 days; includes one custom domain"]},
 "PDF-XChange Editor": {official:"https://www.pdf-xchange.com/product/pdf-xchange-editor/pricing",prices:[
  {plan:"Single User License",currency:"USD",minor:6200,cycle:"one-time",market:"US",terms:["包含 1 年维护","Includes one year of maintenance"]},
 ],free:["提供免费版，部分高级功能需许可","Free version available; some advanced features require a license"]},
 "ABBYY FineReader": {official:"https://pdf.abbyy.com/pricing/?country=US",prices:[
  {plan:"FineReader PDF Standard",currency:"USD",minor:1600,cycle:"monthly",market:"US",terms:["单机许可，常规价","Standalone license, regular price"]},
  {plan:"FineReader PDF Standard",currency:"USD",minor:9900,cycle:"annual",market:"US",terms:["单机许可，常规价","Standalone license, regular price"]},
 ]},
 "123apps Online Video Cutter": {official:"https://123apps.com/pricing",prices:[
  {plan:"Premium",currency:"USD",minor:600,cycle:"monthly",market:"US",terms:["订阅覆盖其网页工具","Subscription covers its web tools"]},
  {plan:"Premium",currency:"USD",minor:4800,cycle:"annual",market:"US",terms:["订阅覆盖其网页工具","Subscription covers its web tools"]},
 ],free:["提供免费方案，不同工具限制各异","Free plan; limits vary by tool"]},
 "Filmora": {official:"https://filmora.wondershare.com/product-facts.html",prices:[
  {plan:"Basic (Windows)",currency:"USD",minor:4999,cycle:"annual",market:"US",terms:["适用 Windows，平台价格不同","Windows edition; prices vary by platform"]},
  {plan:"Basic (macOS)",currency:"USD",minor:6999,cycle:"annual",market:"US",terms:["适用 macOS","macOS edition"]},
 ],free:["桌面免费版导出带水印","Free desktop exports include a watermark"]},
 "PDFgear": {official:"https://www.pdfgear.com/edit-pdf/",free:["网页和桌面编辑免费，网页编辑器单文件最多 100 MB","Free web and desktop editing; web editor accepts PDFs up to 100 MB"]},
 "HandBrake": {official:"https://github.com/HandBrake/HandBrake/wiki/Application-%26-Project-Information",free:["免费开源桌面转码","Free and open-source desktop transcoding"]},
 "LibreTranslate": {official:"https://docs.libretranslate.com/guides/faq/",free:["自托管软件免费；托管 API 密钥另计","Self-hosted software is free; hosted API access is separate"]},
 "Rev": {prices:[
  {plan:"Essentials",currency:"USD",minor:2999,cycle:"monthly",market:"US",terms:["每席位；人工校对另计","Per seat; human verification costs extra"]},
  {plan:"Essentials",currency:"USD",minor:30590,cycle:"annual",market:"US",terms:["每席位年付总价","Annual total per seat"]},
 ],free:["免费方案每月含 45 分钟 AI 转录","Free plan includes 45 AI transcription minutes per month"]},
 "Notta": {official:"https://www.notta.ai/en/compare/notta-vs-otter-ai",prices:[
  {plan:"Pro",currency:"USD",minor:1499,cycle:"monthly",market:"US",terms:["单用户，每月 1,800 分钟","One user; 1,800 minutes per month"]},
 ],free:["免费方案每月 120 分钟","Free plan includes 120 minutes per month"],enterpriseQuote:true},
 "DaVinci Resolve": {official:"https://www.blackmagicdesign.com/products/davinciresolve/studio",prices:[
  {plan:"Studio",currency:"USD",minor:29500,cycle:"one-time",market:"US"},
 ],free:["免费桌面版支持最高 4K UHD、60 帧，具体取决于媒体格式","Free desktop edition supports up to UHD 4K and 60 fps, subject to format"]},
 "Adobe Express": {official:"https://www.adobe.com/express/pricing?country=US",prices:[
  {plan:"Premium",currency:"USD",minor:999,cycle:"monthly",market:"US",terms:["每人每月 250 生成式积分","250 generative credits per user per month"]},
 ],free:["提供免费方案，PDF 快捷操作每月 10 次","Free plan with 10 PDF Quick Actions per month"]},
 "IDPhoto4You": {free:["免费裁切和排版；图片在服务端处理","Free photo cropping and layout; photos are processed on the server"]},
 "Photopea": {free:["可免费在浏览器编辑；去广告 Premium 另计","Free browser editing; ad-free Premium is separate"]},
 "FFmpeg": {official:"https://ffmpeg.org/about.html",free:["免费的开源命令行媒体处理工具","Free and open-source command-line media tools"]},
 "Smallpdf": {free:["免费方案限制下载与移动端使用","Free plan limits downloads and mobile access"],enterpriseQuote:true},
 "Adobe Photoshop": {prices:[
  {plan:"Photoshop",currency:"USD",minor:2299,cycle:"monthly",market:"US",annualCommitment:true,terms:["个人版；年度合约按月支付","Individual; annual commitment, billed monthly"]},
  {plan:"Photoshop",currency:"USD",minor:26388,cycle:"annual",market:"US",terms:["个人版；年付总价","Individual; annual total"]},
 ]},
 "Adobe Premiere": {official:"https://www.adobe.com/products/premiere/plans.html?country=US",prices:[
  {plan:"Premiere Individual",currency:"USD",minor:2299,cycle:"monthly",market:"US",annualCommitment:true,terms:["个人单应用；年度合约按月支付","Individual single app; annual commitment, billed monthly"]},
 ]},
 "ImageKit": {prices:[
  {plan:"Lite",currency:"USD",minor:900,cycle:"monthly",market:"Global",terms:["每月含 40 GB 流量；超额另计","40 GB monthly bandwidth; overages charged separately"]},
  {plan:"Pro",currency:"USD",minor:8900,cycle:"monthly",market:"Global",terms:["每月含 225 GB 流量；超额另计","225 GB monthly bandwidth; overages charged separately"]},
 ],free:["每月 20 GB 流量及 3 GB 存储","20 GB monthly bandwidth and 3 GB storage"],enterpriseQuote:true},
 "AnyConv": {free:["免费转换，单文件最多 100 MB","Free conversion, up to 100 MB per file"]},
 "OnlineOCR": {free:["访客模式每个文件最多 15 MB","Guest mode supports files up to 15 MB"]},
 "QuillBot Translator": {free:["免费版单次最多 5,000 字符","Free tier supports up to 5,000 characters per request"]},
 "Flixier": {free:["免费方案每月可导出 10 分钟视频","Free plan includes 10 minutes of video export per month"]},
 "Adobe Acrobat": {prices:[
  {plan:"Acrobat Pro",currency:"USD",minor:1999,cycle:"monthly",market:"US",annualCommitment:true,
   terms:["美国个人版；年度合约，按月支付","US individual plan; annual commitment, billed monthly"],
   source:"https://www.adobe.com/products/acrobatstandard.html",checkedAt:"2026-12-30"},
  {plan:"Acrobat Pro",currency:"EUR",minor:2439,cycle:"monthly",market:"EU",annualCommitment:true,
   terms:["含增值税；年度合约，按月支付","VAT included; annual commitment, billed monthly"]},
 ]},
 "iLovePDF": {prices:[{plan:"Premium",currency:"USD",minor:6000,cycle:"annual",market:"US",
  terms:["年付总价，折合 US$5/月","Paid yearly, equivalent to US$5/month"]}],
  free:["基础工具，文档处理受限","Basic tools with limited document processing"],enterpriseQuote:true},
 "DeepL": {official:"https://www.deepl.com/en/pro/change-plan",prices:[{plan:"Individual",currency:"USD",minor:10488,cycle:"annual",market:"US",
  terms:["折合 US$8.74/月；每月 30 万字符、3 份文档","Equivalent to US$8.74/month; 300,000 characters and 3 files per month"]}],enterpriseQuote:true},
 "Canva": {official:"https://www.canva.com/learn/canva-pro-vs-canva-enterprise/",prices:[
  {plan:"Pro",currency:"USD",minor:1800,cycle:"monthly",market:"US",terms:["个人，每月付费","Individual, month-to-month"]},
  {plan:"Pro",currency:"USD",minor:14400,cycle:"annual",market:"US",terms:["个人，折合 US$12/月","Individual, equivalent to US$12/month"]},
 ]},
 "WatermarkRemover.io": {prices:[
  {plan:"36 Credits",currency:"USD",minor:899,cycle:"credits",market:"US",credits:36,terms:["一次购买，积分有效期 1 年","One-time purchase; credits valid for 1 year"]},
  {plan:"60 Credits",currency:"USD",minor:1199,cycle:"credits",market:"US",credits:60,terms:["一次购买，积分有效期 1 年","One-time purchase; credits valid for 1 year"]},
 ],free:["每月 3 积分和 3 次下载","3 credits and 3 downloads per month"],enterpriseQuote:true},
 "PhotoAiD": {official:"https://photoaid.com/us-visa-photo",prices:[
  {plan:"US Visa Digital",currency:"USD",minor:1695,cycle:"one-time",market:"US",terms:["每张美国签证数字照片，含人工核验","Per US visa digital photo with human verification"]},
  {plan:"US Visa Prints",currency:"USD",minor:1995,cycle:"one-time",market:"US",terms:["美国签证照片印刷件，含人工核验","US visa photo prints with human verification"]},
 ]},
 "Kapwing": {prices:[
  {plan:"Pro",currency:"USD",minor:2400,cycle:"monthly",market:"US",terms:["月付方案","Monthly billing"]},
  {plan:"Pro",currency:"USD",minor:19200,cycle:"annual",market:"US",terms:["年付总价，折合 US$16/月","Paid yearly, equivalent to US$16/month"]},
 ]},
 "Descript": {prices:[
  {plan:"Hobbyist",currency:"USD",minor:2400,cycle:"monthly",market:"US",terms:["每人每月；每月 400 AI 积分","Per person per month; 400 AI credits per month"]},
  {plan:"Hobbyist",currency:"USD",minor:19200,cycle:"annual",market:"US",terms:["每人年付，折合 US$16/月；每月 400 AI 积分","Per person yearly, equivalent to US$16/month; 400 AI credits per month"]},
 ]},
 "Google Cloud Vision": {prices:[{plan:"Text Detection API",currency:"USD",minor:150,cycle:"per-thousand",market:"US",
  terms:["第 1,001 至 5,000,000 单位；其后 US$0.60/千单位","Units 1,001–5,000,000; US$0.60/1,000 above that tier"]}],
  free:["每月前 1,000 单位免费","First 1,000 units each month are free"]},
 "Convertio": {prices:[
  {plan:"Lite",currency:"USD",minor:1199,cycle:"monthly",market:"US",terms:["每月 1,000 转换积分，单文件最大 1 GB","1,000 conversion credits/month; 1 GB per file"]},
  {plan:"Lite",currency:"USD",minor:8388,cycle:"annual",market:"US",terms:["年付总价，折合 US$6.99/月；每月 1,000 积分","Paid yearly, equivalent to US$6.99/month; 1,000 credits/month"]},
 ]},
 "Privnote": {official:"https://privnote.com/info/privacy",free:["免费创建一次性阅读链接","Free notes with one-time links"]},
 "PDF24": {free:["免费在线 PDF 工具；另有 Windows 离线版","Free online PDF tools; an offline Windows edition is also available"]},
 "DocHub": {official:"https://dochub.com/pricing/org/",prices:[
  {plan:"Basic",currency:"EUR",minor:800,cycle:"monthly",market:"EU"},
  {plan:"Pro",currency:"EUR",minor:1200,cycle:"monthly",market:"EU"},
 ],free:["主要功能合计每月 3 次","Core features share 3 uses per month"],enterpriseQuote:true},
 "Sonix": {official:"https://help.sonix.ai/en/articles/4705360-how-does-sonix-pricing-work",prices:[
  {plan:"Standard",currency:"USD",minor:1000,cycle:"hour",market:"US",terms:["按转录素材时长计费","Billed by media duration"]},
 ],enterpriseQuote:true},
 "Sejda": {official:"https://www.sejda.com/en/upgrade",prices:[
  {plan:"Web Week Pass",currency:"USD",minor:500,cycle:"week",market:"US",terms:["单人、网页端","One user, web access"]},
  {plan:"Web Monthly",currency:"USD",minor:750,cycle:"monthly",market:"US",terms:["单人、网页端","One user, web access"]},
  {plan:"Desktop + Web Annual",currency:"USD",minor:6300,cycle:"annual",market:"US",terms:["单人、桌面及网页端","One user, desktop and web access"]},
 ]},
 "Tinify": {prices:[
  {plan:"Web Pro",currency:"USD",minor:3900,cycle:"annual",market:"US",terms:["单人许可证，单张图片最大 75 MB","One user; up to 75 MB per image"]},
  {plan:"Web Ultra",currency:"USD",minor:14900,cycle:"annual",market:"US",terms:["单人许可证","One-user license"]},
 ],free:["网页端免费压缩；以当前单次和文件上限为准","Free web compression, subject to current batch and file limits"]},
 "OCR.space": {prices:[{plan:"PRO",currency:"USD",minor:3000,cycle:"monthly",market:"US"},{plan:"PRO PDF",currency:"USD",minor:6000,cycle:"monthly",market:"US"}],
  free:["免费 API 每个 IP 每天 500 次请求","Free API allows 500 requests per IP per day"]},
 "CloudConvert": {free:["每天 10 个转换积分，单文件最大 1 GB","10 conversion credits daily; 1 GB per file"],enterpriseQuote:true},
 "Auphonic": {free:["每月免费处理 2 小时，输出含品牌提示音","2 free processing hours per month, with a branded jingle"],enterpriseQuote:true},
 "FreeConvert": {official:"https://www.freeconvert.com/pricing/",prices:[
  {plan:"Basic",currency:"USD",minor:1299,cycle:"monthly",market:"US",terms:["每月 1,500 转换分钟，单文件最大 1.5 GB","1,500 conversion minutes/month; 1.5 GB per file"]},
 ]},
 "Otter.ai": {official:"https://otter.ai/pricing?geo=US",prices:[
  {plan:"Pro",currency:"USD",minor:1699,cycle:"monthly",market:"US",terms:["每位用户","Per user"]},
 ],free:["免费版每位用户每月 300 分钟","300 minutes per user per month on the free plan"],enterpriseQuote:true},
 "SignWell": {prices:[
  {plan:"Light",currency:"USD",minor:1200,cycle:"monthly",market:"US",terms:["含 1 位发送者","Includes one sender"]},
  {plan:"Light",currency:"USD",minor:12000,cycle:"annual",market:"US",terms:["含 1 位发送者，折合 US$10/月","One sender, equivalent to US$10/month"]},
 ],free:["免费方案每月可发送 3 份文档","Free plan includes 3 documents per month"],enterpriseQuote:true},
 "PDFsam Basic": {free:["免费的开源桌面工具","Free and open-source desktop tools"]},
 "GIMP": {official:"https://www.gimp.org/about/",free:["免费桌面图像编辑器","Free desktop image editor"]},
 "Inkscape": {free:["免费矢量设计工具","Free vector design tool"]},
 "ImageOptim": {free:["免费 macOS 应用；网页服务另计","Free macOS app; separate web service"]},
 "ImageMagick": {official:"https://imagemagick.org/script/license.php",free:["软件免费，可自备运行环境","Free software; bring your own runtime"]},
 "Shotcut": {official:"https://www.shotcut.org/FAQ/",free:["免费开源桌面视频编辑器","Free and open-source desktop video editor"]},
 "Kdenlive": {free:["免费开源桌面视频编辑器","Free and open-source desktop video editor"]},
 "Audacity": {official:"https://www.audacityteam.org/faq/",free:["免费桌面录音和剪辑软件","Free desktop audio recording and editing software"]},
 "OpenShot": {official:"https://www.openshot.org/download/",free:["免费下载桌面版","Free desktop download"]},
 "Aegisub": {free:["免费字幕编辑与定时软件","Free subtitle editing and timing software"]},
 "LibreOffice": {free:["免费开源桌面办公套件","Free and open-source desktop office suite"]},
 "Squoosh": {free:["免费的浏览器本地图片压缩","Free on-device image compression in the browser"]},
 "LosslessCut": {free:["手动下载安装免费；应用商店版本另议","Free manual downloads; store editions are separate"]},
 "Subtitle Edit": {free:["免费开源、离线字幕编辑","Free and open-source offline subtitle editor"]},
 "OCRmyPDF": {free:["免费开源，需自行安装运行","Free and open-source; install and run locally"]},
 "Tesseract": {free:["免费的开源 OCR 引擎","Free and open-source OCR engine"]},
 "Pandoc": {free:["免费开源命令行转换器","Free and open-source command-line converter"]},
 "PrivateBin": {free:["自托管开源软件免费，主机费用另计","Free self-hosted open-source software; hosting is separate"]},
 "Guerrilla Mail": {
  official:"https://www.guerrillamail.com/about/m/",verifiedOn:"2026-12-31",
  free:["公共临时收件箱无需注册","Public disposable inbox without registration"],
 },
 "Temp-Mail": {
  official:"https://temp-mail.org/terms-of-service-app",verifiedOn:"2026-12-31",
  free:["应用可免费收件，部分功能仅限 Premium","Free app inbox; some features require Premium"],
 },
 "Bitwarden Send": {official:"https://bitwarden.com/help/password-manager-plans/",verifiedOn:"2026-12-31",
  prices:[{plan:"Premium",currency:"USD",minor:1980,cycle:"annual",market:"US",source:"https://bitwarden.com/pricing/",terms:["个人套餐，包含文件分享","Personal plan with file sharing"]}],
  free:["免费账户可分享文本","Free accounts can share text"],
 },
 "Maildrop": {free:["免费公共邮箱，无需注册","Free public inbox without sign-up"]},
 "Google Cloud Translation": {prices:[
  {plan:"Neural Machine Translation API",currency:"USD",minor:2000,cycle:"per-million-characters",market:"US",
   terms:["每月 50 万至 10 亿字符的阶梯","Tier for 500,000 to 1 billion characters per month"]},
 ],free:["通用 NMT 每月前 50 万字符","First 500,000 characters monthly on general NMT"]},
 "Amazon Translate": {prices:[
  {plan:"Standard Text Translation",currency:"USD",minor:1500,cycle:"per-million-characters",market:"US"},
 ],free:["符合 AWS 免费层资格时，每月 200 万字符，最长 12 个月","2 million characters monthly for up to 12 months if eligible for AWS Free Tier"]},
 "Amazon Textract": {prices:[
  {plan:"Detect Document Text API",currency:"USD",minor:150,cycle:"per-thousand-pages",market:"US",
   terms:["美国西部俄勒冈区，前 100 万页；其后 US$0.60/千页","US West (Oregon), first million pages; US$0.60 per 1,000 thereafter"]},
 ]},
 "MyFitnessPal": {official:"https://blog.myfitnesspal.com/myfitnesspal-membership-pricing-tiers/",prices:[
  {plan:"Premium",currency:"USD",minor:1999,cycle:"monthly",market:"US"},
  {plan:"Premium",currency:"USD",minor:7999,cycle:"annual",market:"US"},
 ],free:["免费版提供基础饮食记录","The free plan includes basic meal tracking"]},
};

const comparisonRecords: Omit<ToolComparison,"verifiedOn">[] = [...sourceRows,...additionalToolPassProducts,{
 name:"MyFitnessPal",vendor:"MyFitnessPal",official:"https://www.myfitnesspal.com/",category:"food",
 tools:["food-calorie"],tasks:["记录饮食、扫描餐食与营养目标","Meal logging, meal scans and nutrition goals"],
 billing:["free","monthly","annual"],platform:["web","mobile"],
}];
export const toolComparisons: ToolComparison[] = comparisonRecords.map(row => {
 const evidence=verifiedPricing[row.name];
 // Catalog links and older notes do not establish a current price.
 const {prices:previousPrices,free:previousFree,...record}=row;
 void previousPrices;void previousFree;
 return evidence?{...record,verifiedOn,...evidence}:record;
});

/** Public comparisons require a documented price or a documented free offering. */
export const publishedToolComparisons = toolComparisons.filter(row =>
 (row.category !== "food" || row.name === "MyFitnessPal") &&
 row.verifiedOn && (row.prices?.length || row.free)
);
