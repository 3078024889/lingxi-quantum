import type {SeoLocale} from '@/lib/seo/global-seo';
import {acceptanceNotice} from './commerce/acceptance-copy';
const COPY={
 zh:['操作教程','常见问题','为什么处理较慢？','大文件和首次使用可能需要更长时间。处理时保持页面打开；可以先用小文件试一下。','怎样保存或发给朋友？','先检查结果，再选择“保存文件”或“发送文件”。若微信转发没有下一步，可先存到“文件”，再到微信聊天中添加文件附件。','什么时候需要付费？','每个工具每天可免费使用 1 次。用完后想继续，开通工具包更划算（7 天 29 元 / 30 天 99 元，100+ 工具随便用）；也可以只付这一次，价格会在确认前显示。同一份结果重复保存或发送不会重复收费。','选择要处理的文件，或粘贴文字、链接。','选择本次需要的功能和选项，再开始处理。','检查结果；保留原件，保存或发送需要的文件。'],
 en:['Step-by-step guide','Frequently asked questions','Why is processing slow?','Large files and first use may take longer. Keep the page open; try a small file first.','How can I save or send the result?','Review the result, then choose Save file or Send file. If forwarding to WeChat stalls, save to Files and attach it from inside the WeChat chat.','When is payment required?','Try the included allowance where available. Any charge is shown for confirmation before continuing. Saving or sending the same generated result again does not count twice.','Choose a file, or paste text or a link.','Choose the function and options you need, then start.','Review the result, keep the original, and save or send the files you need.'],
 ja:['操作ガイド','よくある質問','処理が遅いのはなぜ？','大容量や初回は時間がかかります。画面を開いたままにし、小さなファイルで試してください。','結果を保存・送信するには？','結果を確認して保存または送信を選びます。WeChatで止まる場合は「ファイル」に保存し、チャット内で添付してください。','支払いはいつ必要？','体験枠があれば利用できます。有料時は続行前に料金を確認します。同じ結果の再保存・再送信は重複計数しません。','ファイルを選ぶか文章・リンクを入力します。','機能と設定を選び、処理を開始します。','原本を保管し、結果を確認して保存・送信します。'],
 ko:['사용 가이드','자주 묻는 질문','처리가 느린 이유는?','큰 파일이나 첫 사용은 시간이 걸립니다. 화면을 열어 두고 작은 파일로 먼저 확인하세요.','결과를 저장하거나 보내려면?','결과 확인 후 저장 또는 보내기를 선택하세요. WeChat 전달이 멈추면 파일 앱에 저장한 뒤 대화에서 첨부하세요.','언제 요금이 발생하나요?','제공되는 무료 한도로 체험할 수 있습니다. 유료 작업은 금액 확인 후 계속합니다. 같은 결과 재저장·재전송은 중복 계산하지 않습니다.','파일을 선택하거나 텍스트·링크를 붙여 넣으세요.','필요한 기능과 옵션을 선택하고 시작하세요.','원본을 보관하고 결과를 확인한 뒤 저장하거나 보내세요.'],
 fr:['Guide pratique','Questions fréquentes','Pourquoi est-ce lent ?','Les gros fichiers et la première utilisation prennent plus de temps. Gardez la page ouverte et essayez un petit fichier.','Comment enregistrer ou envoyer ?','Vérifiez puis choisissez Enregistrer ou Envoyer. Si WeChat bloque, enregistrez dans Fichiers puis joignez depuis la conversation.','Quand faut-il payer ?','Utilisez le quota d’essai disponible. Tout coût est confirmé avant de continuer. Le même résultat enregistré ou envoyé à nouveau ne compte pas deux fois.','Choisissez un fichier ou collez du texte ou un lien.','Choisissez la fonction et les options, puis démarrez.','Vérifiez, gardez l’original puis enregistrez ou envoyez.'],
 de:['Schritt-für-Schritt-Anleitung','Häufige Fragen','Warum dauert es länger?','Große Dateien und die erste Nutzung brauchen länger. Seite offen lassen und eine kleine Datei testen.','Wie speichern oder senden?','Ergebnis prüfen und Speichern oder Senden wählen. Hängt WeChat, in Dateien speichern und im Chat anhängen.','Wann fallen Kosten an?','Nutze das verfügbare Testkontingent. Kosten werden vor dem Fortfahren bestätigt. Erneutes Speichern oder Senden desselben Ergebnisses zählt nicht doppelt.','Datei wählen oder Text bzw. Link einfügen.','Funktion und Optionen wählen, dann starten.','Ergebnis prüfen, Original behalten und speichern oder senden.'],
 es:['Guía paso a paso','Preguntas frecuentes','¿Por qué tarda?','Los archivos grandes y el primer uso tardan más. Mantén la página abierta y prueba un archivo pequeño.','¿Cómo guardar o enviar?','Revisa y elige Guardar o Enviar. Si WeChat se bloquea, guarda en Archivos y adjunta desde la conversación.','¿Cuándo se paga?','Usa la cuota de prueba disponible. Se confirma el coste antes de continuar. Volver a guardar o enviar el mismo resultado no cuenta dos veces.','Elige un archivo o pega texto o un enlace.','Elige la función y las opciones e inicia el proceso.','Revisa el resultado, conserva el original y guarda o envía.'],
 pt:['Guia passo a passo','Perguntas frequentes','Por que demora?','Arquivos grandes e o primeiro uso podem demorar. Mantenha a página aberta e teste um arquivo pequeno.','Como salvar ou enviar?','Confira e escolha Salvar ou Enviar. Se o WeChat travar, salve em Arquivos e anexe pela conversa.','Quando é preciso pagar?','Use a cota de teste disponível. O custo é confirmado antes de continuar. Salvar ou enviar o mesmo resultado novamente não conta duas vezes.','Escolha um arquivo ou cole texto ou um link.','Escolha a função e as opções e inicie.','Confira, guarde o original e salve ou envie o resultado.'],
 ar:['دليل الاستخدام','أسئلة شائعة','لماذا تستغرق المعالجة وقتاً؟','الملفات الكبيرة والاستخدام الأول قد يستغرقان وقتاً أطول. أبق الصفحة مفتوحة وجرّب ملفاً صغيراً.','كيف أحفظ النتيجة أو أرسلها؟','راجع النتيجة ثم اختر الحفظ أو الإرسال. إذا توقف WeChat فاحفظ في الملفات ثم أرفق من داخل المحادثة.','متى يلزم الدفع؟','استخدم حصة التجربة المتاحة. يُعرض السعر للتأكيد قبل المتابعة. إعادة حفظ النتيجة نفسها أو إرسالها لا تُحسب مرتين.','اختر ملفاً أو الصق نصاً أو رابطاً.','اختر الوظيفة والإعدادات ثم ابدأ.','راجع النتيجة واحتفظ بالأصل ثم احفظ أو أرسل.'],
} as const;
export function tutorialCopy(locale:SeoLocale,freeAcceptance=false):readonly string[]{
 const copy=COPY[locale]||COPY.en;
 return freeAcceptance?copy.map((value,index)=>index===7?acceptanceNotice(locale):value):copy;
}


type GuideGroup = "file"|"compress"|"pdf"|"pdfEditor"|"pdfSign"|"pdfMerge"|"pdfSplit"|"image"|"audio"|"audioCleanup"|"video"|"text"|"qr"|"ocr"|"privacy"|"translate"|"web"|"pdfWord"|"pdfToXlsx"|"batchPdf"|"pdfProtect"|"pdfUnlock"|"pdfToImage"|"imageToPdf"|"office2pdf"|"heic"|"exif"|"resize"|"docCopy"|"batchImage"|"imageTranslate";
const GUIDE_GROUP_BY_SLUG:Record<string,GuideGroup>={
 "pdf-editor":"pdfEditor","e-sign-pdf":"pdfSign","pdf-pages":"pdfSplit","pdf-merge-split":"pdfSplit","merge-pdf":"pdfMerge","split-pdf":"pdfSplit","compress-pdf":"pdf","pdf-compress":"pdf","pdf-crop":"pdf","pdf-redact":"pdf","pdf-to-jpg":"pdfToImage","pdf-to-xlsx":"pdfToXlsx","pdf-watermark":"pdf","pdf-metadata-editor":"pdf","pdf-compare":"pdf","pdf-flatten":"pdf","pdf-permissions":"pdf","pdf-protect":"pdfProtect","pdf-unlock":"pdfUnlock","pdf-overlay":"pdf","pdf-page-numbers":"pdf","pdf-pages-per-sheet":"pdf","pdf-search":"pdf","pdf-to-text":"pdf","pdf-to-word":"pdfWord","pdf-to-markdown":"pdf","pdf-web-optimize":"pdf","pdf-inspect":"pdf","pdf-attachments":"pdf","pdf-bates-numbering":"pdf","pdf-bookmarks":"pdf","pdf-rasterize":"pdf","pdf-grayscale":"pdf","pdf-halve-pages":"pdf","pdf-remove-metadata":"pdf","pdf-remove-annotations":"pdf","pdf-viewer-preferences":"pdf","pdf-page-size":"pdf",
 "png-to-jpg":"image","jpg-to-png":"image","webp-to-jpg":"image","compress-image":"compress","compress-image-to-20kb":"compress","compress-image-to-50kb":"compress","compress-image-to-100kb":"compress","compress-image-to-200kb":"compress","compress-image-to-500kb":"compress","resize-image":"resize","remove-exif":"exif","heic-to-jpg":"heic","heic-local":"heic","avif-to-jpg":"image","bmp-to-png":"image","gif-to-jpg":"image","ico-to-png":"image","jfif-to-jpg":"image","svg-to-png":"image","long-image":"image","image-to-pdf":"imageToPdf","image-to-pdf-pro":"imageToPdf","batch-image":"batchImage","image-watermark-remover":"image","batch-image-watermark-remover":"image","screenshot-redact":"image","handwriting-ocr":"image","id-photo-ai":"image",
 "audio-transcription":"audio","audio-cleanup":"audioCleanup","video-transcription":"audio",
 "video-toolkit":"video","video-dubbing":"video","video-watermark-remover":"video","rotate-video":"video","reverse-video":"video","loop-video":"video","stop-motion-video":"video",
 "text-counter":"text","remove-duplicate-lines":"text","remove-empty-lines":"text","url-encode-decode":"text","base64-encode-decode":"text","json-formatter":"text","timestamp-converter":"text","csv-json":"text","text-diff":"text","regex-tester":"text","url-parser":"text","jwt-decoder":"text","number-base-converter":"text","uuid-generator":"text","cron-parser":"text","md5-sha256":"file","xml-formatter":"text",
 "qr-code-generator":"qr","qr-code-reader":"qr","qr-safe-reader":"qr",
 "ocr":"ocr","pdf-ocr":"ocr",
 "privacy-cleaner":"privacy","burn-after-read":"privacy","temp-mail":"privacy",
 "document-translate":"translate","image-translator":"imageTranslate","subtitle-translate":"translate","video-translate":"translate",
 "batch-pdf":"batchPdf","office-to-pdf":"office2pdf",
 "image-converter":"image","document-copy-layout":"docCopy",
};
const TASK_GUIDES:Record<SeoLocale,Record<GuideGroup,readonly [string,string,string]>>={
 zh:{
  file:["选择本工具支持的文件。","核对文件格式、大小和页面提供的选项。","开始处理，检查结果后保存或发送。"],
  pdf:["上传 PDF 文件。","选择本工具提供的操作和页面或参数选项。","预览处理结果，导出 PDF 并重新打开核对。"],
  pdfEditor:["上传 PDF，等待页面预览完成。","添加文字、图片或签名，拖动对象并调整大小与位置。","逐页检查预览，再导出 PDF 并重新打开核对。"],
  pdfSign:["上传需要签署的 PDF。","绘制签名或上传签名图片、印章，并放到对应位置。","检查签名位置和页面预览，再导出 PDF。"],
  pdfMerge:["选择要合并的多个 PDF。","按最终阅读顺序排列文件。","执行合并，下载后检查页数和文件顺序。"],
  pdfSplit:["上传 PDF，先看总页数和页面缩略图。","选拆法：按范围提取（分号分段）、逐页、每 N 页、奇偶页、按书签或删除页面，也可点缩略图选页。","看拆分预览确认每个文件的页码和文件名，拆分后逐个下载或打包 ZIP。本地处理，文件不上传。"],
  audioCleanup:["上传录音或音频文件。","选择降噪、音量或清晰度等页面提供的处理选项。","试听处理前后的声音，确认后保存音频。"],
  image:["选择图片文件。","设置目标格式、尺寸或压缩质量。","预览结果后保存，检查最终像素尺寸和文件大小。"],
  compress:["选择或拖入图片（JPG / PNG / WebP，一次最多 20 张），上传后自动按目标大小压缩。","在右侧调整目标大小、输出格式、尺寸缩放和质量模式，改完自动重新压缩，不用重新上传。","拖动对比滑杆检查画质，逐张保存或全部打包 ZIP 下载。"],
  audio:["选择音频文件；支持视频的工具也可上传视频。","首次使用会在设备准备语音识别模型，文件处理在浏览器本地完成。","校对识别文字和时间轴，导出 TXT、SRT 或 VTT。"],
  video:["上传视频文件。","选择本页面提供的视频处理功能和对应参数。","预览后导出，检查画面、声音和播放是否正常。"],
  text:["输入或粘贴要处理的文本。","选择编码、格式或转换方向。","执行后核对结果，再复制或下载。"],
  qr:["输入网址、文本，或选择二维码内容类型。","填写对应内容，例如网址、Wi‑Fi 或联系人信息。","生成后用手机扫一下确认能打开，再保存二维码图片。"],
  ocr:["上传图片或扫描版 PDF（最多 30 个），文件只在浏览器本地识别。","选择识别语言和场景模式（通用/扫描件/证件/发票/车牌），系统自动优化参数。","逐行对照原图校对标红的低置信度文字，复制或导出 TXT、Markdown、Word，表格可导出 Excel，批量可打包 ZIP。"],
  privacy:["选择需要清理或保护的内容。","先查看检测到的信息及本次将执行的操作。","确认后处理，下载结果并复查隐私信息。"],
  translate:["上传需要翻译的文件，或选择待翻译内容。","选择源语言和目标语言；如页面提示上传或费用确认，先核对再继续。","检查人名、数字、术语和排版，再导出译文。"],
  pdfWord:["上传 PDF，文字版直接还原标题、段落、列表、表格和图片；扫描件自动 OCR。","选择可编辑版、版式保真版或两者都生成，扫描件选好识别语言。","先在页面预览核对可编辑版内容，再下载 DOCX。"],
  pdfToXlsx:["上传带表格的 PDF；页码范围留空为全部，也可填 1-3,5 只转需要的页。","选每页一个工作表或合并为一个（跨页表格选合并），输出 XLSX 或 CSV；金额、百分比、日期会转成可计算的 Excel 值。","先看结果预览再下载；扫描件没有文字层时，点「自动继续 OCR 转 Excel」不用重新上传。"],
  batchPdf:["一次拖入最多 20 个 PDF，整批只算 1 次免费机会，文件不上传。","勾选要组合的动作：清信息、旋转、水印（有保密/草稿等预设词）、页码、压缩、加密、拆分、转图片、合并；常用流程可保存为预设或复制分享链接。","开始处理后逐个核对结果，单个下载或打包 ZIP；加密的密码请另行妥善保存。"],
  pdfProtect:["上传一个或多个 PDF，文件只在浏览器里处理。","设置打开密码（看强度提示，可生成强密码），按需限制打印、修改和复制，加密为 AES-256。","开始处理，批量结果可打包下载；请妥善保存密码，忘记无法找回。"],
  pdfUnlock:["上传你自己拥有或已获授权的加密 PDF，可多选。","输入你已知的打开密码；本工具不破解未知密码。","开始处理，下载无需密码的副本，批量可打包。"],
  pdfToImage:["上传 PDF，点选要导出的页面（不选则全部页面），也可按页码输入如 1-3,5。","选 JPG/PNG/WebP 和清晰度：72 DPI 文件小，144 DPI 适合阅读，288 DPI 适合印刷；页面会预计每页像素。","生成后逐张预览放大核对，单张直接保存，多张可打包 ZIP。"],
  imageToPdf:["选择要合成 PDF 的图片，可多选；拖动调整顺序，不正的图点旋转。","选页面大小（A4/原尺寸）、每页张数和画质；要发微信就填目标大小，想能搜索文字就勾 OCR 文字层。","生成后核对页数和顺序再下载；每天免费 1 次，用完开工具包更划算。"],
  office2pdf:["选择 Word、PPT、Excel 等文档，最多 20 个。","需要横向版面可勾选横向 A4；旧版 DOC/PPT/XLS 只能提取文字，建议另存为新版格式。","开始转换，先看页面预览核对版式，再下载 PDF 或 ZIP；文件只在浏览器本地处理。"],
  web:["输入公开网页的网址。","读取后检查网页标题和提取内容是否正确。","确认素材无误后，再继续交给 SASI 制作视频。"],
  heic:["选择 iPhone 的 HEIC / HEIF 照片，可一次多选批量转换；照片只在浏览器本地解码，不上传。","选择输出格式（JPG 兼容最好）、画质与尺寸；默认清除定位等 EXIF 隐私信息并按拍摄方向自动旋转。","逐张预览核对方向与清晰度，单张下载或打包 ZIP 一次保存。"],
  exif:["选择照片，本地查看拍摄位置、相机、时间和参数，图片不上传。","有 GPS 时会红字警告；选择全部清除、只删位置或只删设备。","无损导出后看复检报告，确认已无隐私信息再分享。"],
  resize:["上传图片，可一次选多张（最多 20 张）。","按用途选场景尺寸（小红书/抖音/公众号/电商），或选比例后拖动图片定焦点，也可按百分比缩放。","处理后逐张保存，或打包 ZIP 一次下载；打印可设 300 DPI。"],
  docCopy:["上传证件正面照片，反面可选；照片只在浏览器处理，不上传。","选证件类型按标准尺寸 1:1 排版，自动矫正倾斜；需要防滥用时打开用途文字。","看 A4 预览确认后生成 PDF，打印选「实际大小 / 100%」。"],
  batchImage:["一次拖入最多 50 张图片，整批只算 1 次免费机会。","套场景预设（小红书/抖音/电商主图/朋友圈），或手动设尺寸、格式、目标 KB，再按需加水印、批量重命名。","开始处理后逐张核对明细（前后尺寸与大小），单张保存或打包 ZIP。"],
  imageTranslate:["上传图片（一次最多 20 张），选择图片原文语言和要翻译成的语言；图片只在浏览器本地处理。","开始翻译后逐行对照检查，标黄的行识别把握不大，点开改译文；金额、电话、日期、网址会自动原样保留。","按修改重新排版，预览无误后保存图片，也可以复制全部译文。"],
 },
 en:{
  file:["Choose a file supported by this tool.","Check the file format, size and options shown on the page.","Run the task, review the result, then save or send it."],
  pdf:["Upload the PDF file.","Choose the operation and page or setting options shown by this tool.","Preview the result, export the PDF and reopen it to verify."],
  pdfEditor:["Upload a PDF and wait for the page preview to finish.","Add text, images or signatures, then drag and resize each object into position.","Review each page, export the PDF and reopen it to verify the result."],
  pdfSign:["Upload the PDF you need to sign.","Draw a signature or upload a signature image or stamp, then place it on the page.","Check the placement and page preview, then export the PDF."],
  pdfMerge:["Choose the PDFs you want to combine.","Arrange the files in the order they should appear in the final document.","Merge and download the result, then check the page count and order."],
  pdfSplit:["Upload a PDF and check the page count and thumbnails.","Pick a mode: extract ranges (semicolons make separate files), every page, every N pages, odd/even, by bookmarks, or delete pages. Thumbnails are clickable too.","Review the split preview for each file and name, then download individually or as one ZIP. Processed locally, never uploaded."],
  audioCleanup:["Upload a recording or audio file.","Choose the available noise, volume or clarity settings.","Listen to the result and compare it with the original before saving."],
  image:["Choose the image file.","Set the target format, dimensions or compression quality.","Preview and save the image; check its final dimensions and file size."],
  compress:["Choose or drop images (JPG / PNG / WebP, up to 20 at once). Compression to the target size starts automatically.", "Adjust target size, output format, resize and quality mode on the right; results update automatically without re-uploading.", "Drag the compare slider to check quality, then save individually or download all as a ZIP."],
  audio:["Choose an audio file; tools that accept video can also use a video file.","On first use, the speech model may be prepared on your device; the media is processed in your browser.","Review the transcript and timestamps, then export TXT, SRT or VTT."],
  video:["Upload the video file.","Choose the video operation and settings available on this page.","Preview and export the result, then check the picture, audio and playback."],
  text:["Enter or paste the text to process.","Choose the encoding, format or conversion direction.","Run the tool, check the result, then copy or download it."],
  qr:["Enter a URL or text, or choose a QR content type.","Fill in the details required for that type, such as Wi-Fi or contact information.","Generate the QR code, scan it with a phone to verify, then save the image."],
  ocr:["Upload images or scanned PDFs (up to 30); recognition runs locally in your browser.","Pick the language and scene mode (general, scan, ID, invoice, plate) for auto-tuned parameters.","Proofread low-confidence lines against the original, then copy or export TXT, Markdown or Word; tables export to Excel and batches zip together."],
  privacy:["Choose the content or file you want to protect or clean.","Review the information detected and the action that will be applied.","Confirm the action, then download and check the result."],
  translate:["Choose the document or media you want to translate.","Select the source and target languages; review any upload or price confirmation before continuing.","Check names, numbers, terminology and layout, then export the translation."],
  pdfWord:["Upload a PDF. Text PDFs restore headings, paragraphs, lists, tables and images; scans are OCR-processed automatically.","Choose the editable edition, the layout-faithful edition, or both, and pick the OCR language for scans.","Preview the editable result on this page, then download the DOCX."],
  pdfToXlsx:["Upload a PDF with tables; leave the page range blank for all pages or enter 1-3,5.","Choose one sheet per page or merge into one sheet for tables spanning pages, and XLSX or CSV output; money, percents and dates become calculable Excel values.","Check the preview before downloading; scanned PDFs without a text layer continue to OCR automatically without re-uploading."],
  batchPdf:["Drop in up to 20 PDFs — the whole batch counts as one free use, and files are never uploaded.","Tick the actions to combine: clean details, rotate, watermark (Confidential/Draft presets), page numbers, compress, encrypt, split, convert to images, merge. Save repeat workflows as presets or copy a share link.","Review the results, then download individually or as a ZIP. Keep the encryption password somewhere safe."],
  pdfProtect:["Upload one or more PDFs; files stay in your browser.","Set an open password (watch the strength meter or generate one) and optionally limit printing, editing and copying. Encryption is AES-256.","Process and download, as one ZIP for batches. Keep the password safe; it cannot be recovered."],
  pdfUnlock:["Upload encrypted PDFs you own or are authorized to use; multiple files are supported.","Enter the password you already know; unknown passwords are not cracked.","Process and download unlocked copies, as one ZIP for batches."],
  pdfToImage:["Upload the PDF and tap the pages to export (none selected means all pages), or enter ranges such as 1-3,5.","Pick JPG, PNG or WebP and clarity: 72 DPI is smallest, 144 DPI suits reading, 288 DPI suits print; estimated pixels per page are shown.","Preview and enlarge each image to check it, save single images directly, or pack several into a ZIP."],
  imageToPdf:["Choose the images to combine; drag to reorder and rotate any that are sideways.","Pick page size (A4 or original), images per page and quality; set a target size for chat/email limits, or enable the OCR text layer to make it searchable.","Check page count and order, then download. One free PDF daily; the all-tools pass covers more."],
  office2pdf:["Choose Word, PowerPoint, Excel or other documents, up to 20 files.","Tick landscape A4 for wide layouts; legacy DOC/PPT/XLS only extract text, so save as the newer format first for full layout.","Convert, check the page preview, then download the PDF or ZIP. Files stay in your browser."],
  web:["Enter the URL of a public webpage.","Read the page title and extracted content to confirm it is the intended source.","Continue to SASI only after checking the source information."],
  heic:["Choose HEIC / HEIF photos from iPhone; batch selection is supported and decoding stays in your browser — nothing is uploaded.","Pick the output format (JPG is most compatible), quality and size. Location EXIF is stripped by default and portrait shots auto-rotate.","Preview each result for orientation and sharpness, then download singly or as one ZIP."],
  exif:["Choose photos to view location, camera, time and settings locally — nothing is uploaded.","GPS triggers a red warning; remove everything, location only, or device info only.","Export losslessly and check the verification report before sharing."],
  resize:["Upload images, up to 20 at once.","Pick a scene size (social cover, e-commerce, print), or choose a ratio and drag to set the focal point; percent scaling works too.","Save individually or download all as ZIP; set 300 DPI for print."],
  docCopy:["Upload the front photo of the document, back optional; photos stay in your browser.","Pick the document type for true-size 1:1 layout with auto-straightening; add purpose text if needed.","Check the A4 preview, create the PDF and print at “Actual size / 100%”."],
  batchImage:["Drop in up to 50 images — the whole batch counts as one free use.","Apply a scene preset (Xiaohongshu, Douyin, e-commerce, Moments) or set size, format and target KB manually; add a watermark and batch rename if needed.","Review the per-image details, then save files individually or as a ZIP."],
  imageTranslate:["Upload images (up to 20), then pick the language in the image and the language to translate into. Images are processed only in your browser.","Review the line-by-line result; highlighted lines were hard to recognize — tap to fix the translation. Amounts, phone numbers, dates and URLs are kept exactly.","Re-layout with your edits, preview, then save the image or copy all translations."],
 },
 ja:{
  file:["このツールで対応しているファイルを選択します。","ファイル形式・サイズと画面に表示される設定を確認します。","処理を実行し、結果を確認して保存または送信します。"],
  pdf:["PDFファイルをアップロードします。","このツールで使える操作とページ・設定項目を選びます。","結果をプレビューしてPDFを書き出し、再度開いて確認します。"],
  pdfEditor:["PDFをアップロードし、ページプレビューの完了を待ちます。","文字・画像・署名を追加し、ドラッグしてサイズと位置を調整します。","各ページを確認してPDFを書き出し、再度開いて確認します。"],
  pdfSign:["署名するPDFをアップロードします。","署名を描くか画像・印鑑をアップロードし、ページ上に配置します。","位置とプレビューを確認してPDFを書き出します。"],
  pdfMerge:["結合する複数のPDFを選択します。","完成後に表示したい順番にファイルを並べます。","結合して保存し、ページ数と順番を確認します。"],
  pdfSplit:["PDFをアップロードし、ページ数とサムネイルを確認します。","分割方法を選びます：範囲抽出（セミコロンで別ファイル）、1ページずつ、Nページごと、奇数・偶数、しおり、ページ削除。サムネイルでも選べます。","プレビューで各ファイルのページと名前を確認し、個別またはZIPで保存。処理はブラウザ内のみです。"],
  audioCleanup:["録音または音声ファイルをアップロードします。","ノイズ、音量、明瞭さなど画面にある設定を選びます。","処理前後の音声を聞き比べてから保存します。"],
  image:["画像ファイルを選択します。","出力形式、サイズ、圧縮品質を設定します。","プレビューを確認して保存し、画像サイズとファイル容量を確認します。"],
  compress:["画像を選択またはドロップします（JPG / PNG / WebP、最大20枚）。目標サイズへの圧縮は自動で始まります。","右側で目標サイズ、出力形式、リサイズ、品質モードを変更すると自動で再圧縮されます。再アップロードは不要です。","比較スライダーで画質を確認し、個別保存またはZIPで一括ダウンロードします。"],
  audio:["音声ファイルを選択します。動画対応ツールでは動画も選べます。","初回は端末上で音声認識モデルを準備する場合があります。メディアはブラウザ内で処理します。","文字起こしとタイムスタンプを確認し、TXT・SRT・VTTで保存します。"],
  video:["動画ファイルをアップロードします。","このページで利用できる動画処理機能と設定を選びます。","プレビュー後に書き出し、映像・音声・再生を確認します。"],
  text:["処理する文章を入力または貼り付けます。","エンコード、形式、変換方向を選びます。","実行後に結果を確認し、コピーまたはダウンロードします。"],
  qr:["URLやテキストを入力するか、QRの種類を選びます。","Wi-Fiや連絡先など、必要な情報を入力します。","QRを生成し、スマートフォンで読み取って確認してから保存します。"],
  ocr:["画像またはスキャンPDFをアップロードします。","文書で使われている認識言語を選びます。","文書全体を認識し、テキストを確認してコピーするか、検索可能なPDF・Word・Excel・TXTで保存します。"],
  privacy:["保護または整理したい内容・ファイルを選びます。","検出された情報と実行する処理を確認します。","処理を確定し、結果をダウンロードして確認します。"],
  translate:["翻訳する文書またはメディアを選びます。","原文と翻訳先の言語を選び、アップロードや料金の確認があれば確認します。","名前、数字、用語、レイアウトを確認して翻訳結果を書き出します。"],
  pdfWord:["PDFをアップロード。テキストPDFは見出し・段落・リスト・表・画像を復元し、スキャンは自動でOCRします。","編集可能版、レイアウト保持版、または両方を選び、スキャンの言語を指定します。","ページ上で編集可能版をプレビューしてからDOCXを保存します。"],
  pdfToXlsx:["表のあるPDFをアップロード。ページ範囲は空欄で全ページ、1-3,5 の指定も可能です。","ページごとに1シートか、ページをまたぐ表向けに1シートへ統合か選び、XLSX/CSVを出力。金額・％・日付は計算可能なExcel値になります。","ダウンロード前にプレビューを確認。文字層のないスキャンは再アップロード不要でOCRへ自動継続します。"],
  batchPdf:["最大20個のPDFをまとめて入れます。全体で無料1回分、アップロードされません。","組み合わせる操作を選びます：情報削除・回転・透かし（機密/下書き等のプリセット）・ページ番号・圧縮・暗号化・分割・画像変換・結合。よく使う手順はプリセット保存や共有リンクも可能です。","結果を確認して個別またはZIPで保存。暗号化パスワードは別途保管してください。"],
  pdfProtect:["PDFを1つ以上アップロード。ファイルはブラウザ内だけです。","開くパスワードを設定（強度表示・自動生成可）し、必要なら印刷・編集・コピーを制限。暗号化はAES-256です。","処理してダウンロード（一括はZIP）。パスワードは復旧できないので保管してください。"],
  pdfUnlock:["所有または許可された暗号化PDFをアップロード（複数可）。","既知のパスワードを入力。未知のパスワードは解析しません。","処理してパスワード不要のコピーをダウンロード（一括はZIP）。"],
  pdfToImage:["PDFをアップロードし、書き出すページを選ぶ（未選択は全ページ）か、1-3,5 のように入力します。","JPG/PNG/WebPと解像度を選ぶ：72 DPIは小容量、144 DPIは閲覧向け、288 DPIは印刷向け。1ページのピクセル数が表示されます。","生成後に拡大して確認し、1枚ずつ保存するか、複数をZIPにまとめます。"],
  imageToPdf:["Choose the images to combine; drag to reorder and rotate any that are sideways.","Pick page size (A4 or original), images per page and quality; set a target size for chat/email limits, or enable the OCR text layer to make it searchable.","Check page count and order, then download. One free PDF daily; the all-tools pass covers more."],
  office2pdf:["Choose Word, PowerPoint, Excel or other documents, up to 20 files.","Tick landscape A4 for wide layouts; legacy DOC/PPT/XLS only extract text, so save as the newer format first for full layout.","Convert, check the page preview, then download the PDF or ZIP. Files stay in your browser."],
  web:["公開ウェブページのURLを入力します。","読み取ったページ名と内容が正しいか確認します。","内容を確認してからSASIで動画制作へ進みます。"],
  heic:["iPhoneのHEIC / HEIF写真を選択します。一括変換でき、復号はブラウザ内のみでアップロードされません。","出力形式（JPGが最も互換性が高い）、画質、サイズを選びます。位置情報EXIFは既定で削除され、縦向き写真は自動回転します。","各結果の向きと鮮明さを確認し、個別またはZIPで保存します。"],
  exif:["写真を選ぶと位置・カメラ・時刻をローカルで確認できます。アップロードされません。","GPS があると赤字で警告。全削除・位置のみ・機器情報のみを選べます。","無劣化で書き出し、検証レポートを確認してから共有してください。"],
  resize:["画像をアップロードします（最大20枚）。","用途別のサイズを選ぶか、比率を選んでドラッグで焦点を調整します。％指定も可能です。","個別保存またはZIPで一括保存。印刷用は300 DPIに設定できます。"],
  docCopy:["証明書の表面写真をアップロード（裏面は任意）。写真はブラウザ内のみで処理されます。","種類を選ぶと標準サイズで配置され、傾きも自動補正されます。","A4プレビューを確認してPDFを生成し、「実際のサイズ」で印刷します。"],
  batchImage:["最大50枚をまとめて入れます。全体で無料1回分です。","シーン別プリセットか手動でサイズ・形式・目標KBを設定し、透かしと一括リネームも使えます。","画像ごとの明細を確認して、個別またはZIPで保存します。"],
  imageTranslate:["画像をアップロードし（最大20枚）、原文の言語と翻訳先の言語を選びます。処理はブラウザ内のみです。","行ごとに対照確認し、色付きの行は訳文を直してください。金額・電話番号・日付・URLはそのまま保持されます。","修正を反映して再レイアウトし、プレビュー後に保存するか訳文をコピーします。"],
 },
 ko:{
  file:["이 도구가 지원하는 파일을 선택하세요.","파일 형식과 크기, 화면에 표시된 옵션을 확인하세요.","실행한 뒤 결과를 확인하고 저장하거나 보내세요."],
  pdf:["PDF 파일을 업로드하세요.","이 도구에서 제공하는 작업과 페이지 또는 설정 옵션을 선택하세요.","결과를 미리 보고 PDF를 내보낸 뒤 다시 열어 확인하세요."],
  pdfEditor:["PDF를 업로드하고 페이지 미리보기가 끝날 때까지 기다리세요.","텍스트·이미지·서명을 추가하고 드래그해 크기와 위치를 조정하세요.","각 페이지를 확인하고 PDF를 내보낸 뒤 다시 열어 검증하세요."],
  pdfSign:["서명할 PDF를 업로드하세요.","서명을 직접 그리거나 서명 이미지·도장을 올려 페이지에 배치하세요.","위치와 미리보기를 확인한 뒤 PDF를 내보내세요."],
  pdfMerge:["합칠 PDF 파일을 여러 개 선택하세요.","최종 문서에 표시할 순서대로 파일을 정렬하세요.","병합 후 다운로드하고 페이지 수와 순서를 확인하세요."],
  pdfSplit:["PDF를 업로드해 페이지 수와 썸네일을 확인하세요.","방식을 고르세요: 범위 추출(세미콜론은 별도 파일), 페이지별, N페이지마다, 홀수/짝수, 책갈피, 페이지 삭제. 썸네일도 눌러 선택할 수 있습니다.","미리보기에서 각 파일의 페이지와 이름을 확인하고 개별 또는 ZIP으로 받으세요. 브라우저에서만 처리됩니다."],
  audioCleanup:["녹음 또는 오디오 파일을 업로드하세요.","노이즈, 음량 또는 선명도 설정을 선택하세요.","처리 전후 소리를 들어보고 확인한 뒤 저장하세요."],
  image:["이미지 파일을 선택하세요.","출력 형식, 크기 또는 압축 품질을 설정하세요.","미리보기 후 저장하고 최종 크기와 파일 용량을 확인하세요."],
  compress:["이미지를 선택하거나 끌어다 놓으세요(JPG / PNG / WebP, 최대 20장). 목표 크기로 자동 압축이 시작됩니다.","오른쪽에서 목표 크기, 출력 형식, 크기 조정, 품질 모드를 바꾸면 다시 업로드하지 않아도 자동 재압축됩니다.","비교 슬라이더로 화질을 확인한 뒤 개별 저장하거나 ZIP으로 모두 다운로드하세요."],
  audio:["오디오 파일을 선택하세요. 동영상을 지원하는 도구에서는 동영상도 선택할 수 있습니다.","처음 사용할 때 기기에서 음성 모델을 준비할 수 있으며 미디어는 브라우저에서 처리됩니다.","변환된 텍스트와 타임스탬프를 확인하고 TXT·SRT·VTT로 내보내세요."],
  video:["동영상 파일을 업로드하세요.","이 페이지에서 제공하는 동영상 작업과 설정을 선택하세요.","미리보기 후 내보내고 영상·음성·재생 상태를 확인하세요."],
  text:["처리할 텍스트를 입력하거나 붙여 넣으세요.","인코딩, 형식 또는 변환 방향을 선택하세요.","실행 후 결과를 확인하고 복사하거나 다운로드하세요."],
  qr:["URL이나 텍스트를 입력하거나 QR 콘텐츠 유형을 선택하세요.","Wi-Fi 또는 연락처 정보 등 필요한 내용을 입력하세요.","QR을 생성하고 휴대전화로 스캔해 확인한 뒤 저장하세요."],
  ocr:["이미지 또는 스캔 PDF를 업로드하세요.","문서에 사용된 인식 언어를 선택하세요.","문서 전체를 인식하고 텍스트를 확인한 뒤 복사하거나 검색 가능한 PDF·Word·Excel·TXT로 저장하세요."],
  privacy:["보호하거나 정리할 내용 또는 파일을 선택하세요.","감지된 정보와 적용될 작업을 확인하세요.","작업을 확정하고 결과를 다운로드해 다시 확인하세요."],
  translate:["번역할 문서나 미디어를 선택하세요.","원본 언어와 대상 언어를 선택하고 업로드·요금 확인이 있으면 검토하세요.","이름, 숫자, 용어와 레이아웃을 확인한 뒤 번역 결과를 내보내세요."],
  pdfWord:["PDF를 업로드하세요. 텍스트 PDF는 제목·문단·목록·표·이미지를 복원하고 스캔본은 자동 OCR됩니다.","편집 가능본, 레이아웃 유지본 또는 둘 다를 고르고 스캔 언어을 선택하세요.","페이지에서 편집 가능본을 미리 본 뒤 DOCX를 다운로드하세요."],
  pdfToXlsx:["표가 있는 PDF를 업로드하세요. 페이지 범위를 비우면 전체, 1-3,5처럼 지정할 수도 있습니다.","페이지마다 시트 하나 또는 여러 페이지 표를 위한 하나로 합치기를 고르고 XLSX/CSV로 출력하세요. 금액·퍼센트·날짜는 계산 가능한 Excel 값이 됩니다.","다운로드 전에 미리보기를 확인하세요. 텍스트 층이 없는 스캔본은 다시 업로드 없이 OCR로 자동 계속됩니다."],
  batchPdf:["최대 20개 PDF를 한 번에 넣으세요. 전체가 무료 1회이며 업로드되지 않습니다.","조합할 작업을 고르세요: 정보 삭제·회전·워터마크(기밀/초안 프리셋)·페이지 번호·압축·암호화·분할·이미지 변환·합치기. 자주 쓰는 작업은 프리셋 저장이나 공유 링크가 가능합니다.","결과를 확인해 개별 또는 ZIP으로 저장하세요. 암호화 비밀번호는 따로 보관하세요."],
  pdfProtect:["PDF를 하나 이상 올리세요. 파일은 브라우저 안에만 있습니다.","열기 비밀번호를 설정하고(강도 표시·자동 생성) 필요하면 인쇄·수정·복사를 제한하세요. AES-256 암호화입니다.","처리 후 다운로드(일괄은 ZIP). 비밀번호는 복구할 수 없으니 보관하세요."],
  pdfUnlock:["본인 소유이거나 권한 있는 암호화 PDF를 올리세요(여러 개 가능).","아는 비밀번호를 입력하세요. 모르는 비밀번호는 해독하지 않습니다.","처리 후 비밀번호 없는 사본을 다운로드(일괄은 ZIP)."],
  pdfToImage:["PDF를 업로드하고 내보낼 페이지를 선택하세요(선택 안 하면 전체). 1-3,5처럼 입력할 수도 있습니다.","JPG/PNG/WebP와 해상도를 고르세요: 72 DPI는 작고, 144 DPI는 읽기용, 288 DPI는 인쇄용이며 페이지당 픽셀이 표시됩니다.","생성 후 확대해 확인하고 한 장씩 저장하거나 여러 장을 ZIP으로 묶으세요."],
  imageToPdf:["Choose the images to combine; drag to reorder and rotate any that are sideways.","Pick page size (A4 or original), images per page and quality; set a target size for chat/email limits, or enable the OCR text layer to make it searchable.","Check page count and order, then download. One free PDF daily; the all-tools pass covers more."],
  office2pdf:["Choose Word, PowerPoint, Excel or other documents, up to 20 files.","Tick landscape A4 for wide layouts; legacy DOC/PPT/XLS only extract text, so save as the newer format first for full layout.","Convert, check the page preview, then download the PDF or ZIP. Files stay in your browser."],
  web:["공개 웹페이지 URL을 입력하세요.","읽어 온 페이지 제목과 내용이 올바른지 확인하세요.","출처 정보를 확인한 뒤 SASI에서 영상 제작을 계속하세요."],
  heic:["iPhone HEIC / HEIF 사진을 선택하세요. 일괄 변환이 가능하며 브라우저 안에서만 디코딩되어 업로드되지 않습니다.","출력 형식(JPG 호환성 최고), 화질, 크기를 고르세요. 위치 EXIF는 기본 삭제되고 세로 사진은 자동 회전합니다.","각 결과의 방향과 선명도를 확인한 뒤 개별 또는 ZIP으로 저장하세요."],
  exif:["사진을 선택하면 위치·카메라·시간을 로컬에서 확인할 수 있습니다. 업로드되지 않습니다.","GPS가 있으면 빨간 경고가 뜹니다. 전체·위치만·기기 정보만 중 선택하세요.","무손실로 내보낸 뒤 검증 보고서를 확인하고 공유하세요."],
  resize:["이미지를 업로드하세요(최대 20장).","용도별 크기를 고르거나 비율을 선택한 뒤 드래그해 초점을 맞추세요. 퍼센트 조정도 됩니다.","개별 저장하거나 ZIP으로 한 번에 받으세요. 인쇄용은 300 DPI로 설정하세요."],
  docCopy:["문서 앞면 사진을 올리세요(뒷면 선택). 사진은 브라우저에서만 처리됩니다.","종류를 고르면 표준 크기로 배치되고 기울기가 자동 보정됩니다.","A4 미리보기를 확인해 PDF를 만들고 실제 크기로 인쇄하세요."],
  batchImage:["최대 50장을 한 번에 넣으세요. 전체가 무료 1회로 계산됩니다.","장면 프리셋 또는 수동으로 크기·형식·목표 KB를 설정하고 워터마크와 일괄 이름 변경을 사용하세요.","이미지별 상세를 확인한 뒤 개별 또는 ZIP으로 저장하세요."],
  imageTranslate:["이미지를 올리고(최대 20장) 원문 언어와 번역할 언어를 고르세요. 처리는 브라우저 안에서만 이뤄집니다.","줄별로 대조해 확인하고 표시된 줄은 번역을 수정하세요. 금액, 전화번호, 날짜, URL은 그대로 유지됩니다.","수정을 반영해 다시 배치하고 미리 본 뒤 저장하거나 번역을 복사하세요."],
 },
 fr:{
  file:["Choisissez un fichier pris en charge par cet outil.","Vérifiez le format, la taille et les options affichées.","Lancez le traitement, vérifiez le résultat puis enregistrez-le ou envoyez-le."],
  pdf:["Importez le fichier PDF.","Choisissez l’opération et les options de pages ou de réglages proposées.","Prévisualisez le résultat, exportez le PDF puis rouvrez-le pour le vérifier."],
  pdfEditor:["Importez un PDF et attendez la fin de l’aperçu des pages.","Ajoutez du texte, des images ou des signatures, puis déplacez et redimensionnez les objets.","Vérifiez chaque page, exportez le PDF et rouvrez-le pour contrôler le résultat."],
  pdfSign:["Importez le PDF à signer.","Dessinez une signature ou importez une image ou un tampon, puis placez-le sur la page.","Vérifiez son emplacement et l’aperçu, puis exportez le PDF."],
  pdfMerge:["Choisissez les PDF à fusionner.","Classez les fichiers dans l’ordre souhaité pour le document final.","Fusionnez et téléchargez le résultat, puis vérifiez le nombre et l’ordre des pages."],
  pdfSplit:["Importez le PDF et vérifiez le nombre de pages et les vignettes.","Choisissez un mode : plages (point-virgule = fichiers séparés), chaque page, toutes les N pages, impair/pair, signets ou suppression. Les vignettes sont cliquables.","Vérifiez l’aperçu (pages et noms), puis téléchargez un par un ou en ZIP. Traitement local, aucun envoi."],
  audioCleanup:["Importez un enregistrement ou un fichier audio.","Choisissez les réglages disponibles de réduction du bruit, de volume ou de clarté.","Écoutez le résultat et comparez-le à l’original avant de l’enregistrer."],
  image:["Choisissez le fichier image.","Définissez le format, les dimensions ou la qualité de compression.","Prévisualisez et enregistrez l’image, puis vérifiez ses dimensions et sa taille."],
  compress:["Choisissez ou déposez des images (JPG / PNG / WebP, 20 maximum). La compression vers la taille cible démarre automatiquement.","Ajustez taille cible, format, redimensionnement et mode qualité à droite ; les résultats se mettent à jour sans réimporter.","Vérifiez la qualité avec le curseur de comparaison, puis enregistrez ou téléchargez tout en ZIP."],
  audio:["Choisissez un fichier audio ; les outils compatibles acceptent aussi la vidéo.","Lors de la première utilisation, le modèle vocal peut être préparé sur votre appareil ; le média est traité dans le navigateur.","Vérifiez le texte et les horodatages, puis exportez en TXT, SRT ou VTT."],
  video:["Importez le fichier vidéo.","Choisissez la fonction vidéo et les réglages proposés sur cette page.","Prévisualisez et exportez, puis vérifiez l’image, le son et la lecture."],
  text:["Saisissez ou collez le texte à traiter.","Choisissez l’encodage, le format ou le sens de conversion.","Lancez l’outil, vérifiez le résultat puis copiez-le ou téléchargez-le."],
  qr:["Saisissez une URL ou un texte, ou choisissez le type de QR.","Renseignez les informations requises, comme le Wi-Fi ou un contact.","Générez le QR, scannez-le avec un téléphone pour le vérifier, puis enregistrez l’image."],
  ocr:["Importez une image ou un PDF numérisé.","Choisissez la langue utilisée dans le document.","Reconnaissez tout le document, vérifiez le texte, puis copiez-le ou enregistrez un PDF consultable, Word, Excel ou TXT."],
  privacy:["Choisissez le contenu ou le fichier à protéger ou nettoyer.","Vérifiez les informations détectées et l’action prévue.","Confirmez, téléchargez le résultat et contrôlez-le."],
  translate:["Choisissez le document ou le média à traduire.","Sélectionnez les langues source et cible ; vérifiez toute confirmation d’envoi ou de tarif.","Contrôlez les noms, nombres, termes et la mise en page, puis exportez la traduction."],
  pdfWord:["Importez un PDF. Les PDF texte restaurent titres, paragraphes, listes, tableaux et images ; les scans passent en OCR automatique.","Choisissez la version éditable, la version fidèle à la mise en page, ou les deux, et la langue OCR des scans.","Prévisualisez la version éditable sur la page, puis téléchargez le DOCX."],
  pdfToXlsx:["Envoyez un PDF avec tableaux ; plage vide = toutes les pages, ou saisissez 1-3,5.","Choisissez une feuille par page ou la fusion en une feuille pour les tableaux sur plusieurs pages, en XLSX ou CSV ; montants, pourcentages et dates deviennent des valeurs Excel calculables.","Vérifiez l'aperçu avant de télécharger ; les PDF scannés sans couche texte continuent vers l'OCR sans nouvel envoi."],
  batchPdf:["Déposez jusqu’à 20 PDF : tout le lot compte pour une utilisation gratuite, sans envoi de fichiers.","Cochez les actions à combiner : nettoyer, pivoter, filigrane (Confidentiel/Brouillon), numéros, compresser, chiffrer, diviser, images, fusionner. Enregistrez les flux répétés ou copiez un lien de partage.","Vérifiez les résultats, puis téléchargez individuellement ou en ZIP. Conservez le mot de passe de chiffrement en lieu sûr."],
  pdfProtect:["Envoyez un ou plusieurs PDF ; ils restent dans le navigateur.","Définissez le mot de passe d’ouverture (jauge de force, génération possible) et limitez au besoin impression, modification et copie. Chiffrement AES-256.","Traitez et téléchargez, en ZIP pour les lots. Conservez le mot de passe : il est irrécupérable."],
  pdfUnlock:["Envoyez des PDF chiffrés à vous ou autorisés ; plusieurs fichiers acceptés.","Entrez le mot de passe connu ; les mots de passe inconnus ne sont pas cassés.","Traitez et téléchargez les copies déverrouillées, en ZIP pour les lots."],
  pdfToImage:["Envoyez le PDF et touchez les pages à exporter (aucune sélection = toutes), ou saisissez 1-3,5.","Choisissez JPG, PNG ou WebP et la netteté : 72 DPI léger, 144 DPI pour lire, 288 DPI pour imprimer ; les pixels estimés par page sont affichés.","Prévisualisez en plein écran, enregistrez chaque image ou regroupez-les en ZIP."],
  imageToPdf:["Choose the images to combine; drag to reorder and rotate any that are sideways.","Pick page size (A4 or original), images per page and quality; set a target size for chat/email limits, or enable the OCR text layer to make it searchable.","Check page count and order, then download. One free PDF daily; the all-tools pass covers more."],
  office2pdf:["Choose Word, PowerPoint, Excel or other documents, up to 20 files.","Tick landscape A4 for wide layouts; legacy DOC/PPT/XLS only extract text, so save as the newer format first for full layout.","Convert, check the page preview, then download the PDF or ZIP. Files stay in your browser."],
  web:["Saisissez l’URL d’une page web publique.","Vérifiez le titre et le contenu extraits pour confirmer la bonne source.","Après vérification, poursuivez dans SASI pour créer la vidéo."],
  heic:["Choisissez des photos HEIC / HEIF d’iPhone ; la conversion par lot est possible et le décodage reste dans le navigateur, sans envoi.","Choisissez le format (JPG le plus compatible), la qualité et la taille. L’EXIF de localisation est supprimé par défaut et les portraits pivotent automatiquement.","Vérifiez orientation et netteté de chaque résultat, puis téléchargez un par un ou en ZIP."],
  exif:["Choisissez des photos pour voir lieu, appareil et heure en local, sans envoi.","Un GPS déclenche une alerte rouge ; tout supprimer, lieu seul ou appareil seul.","Exportez sans perte et vérifiez le rapport avant de partager."],
  resize:["Importez des images, jusqu’à 20 à la fois.","Choisissez une taille par usage ou un ratio, puis déplacez l’image pour le cadrage ; l’échelle en % est possible.","Enregistrez une par une ou en ZIP ; 300 DPI pour l’impression."],
  docCopy:["Importez la photo du recto (verso facultatif) ; elle reste dans votre navigateur.","Choisissez le type pour une taille réelle 1:1 avec redressement automatique.","Vérifiez l’aperçu A4, créez le PDF et imprimez en taille réelle."],
  batchImage:["Déposez jusqu’à 50 images : tout le lot compte pour une utilisation gratuite.","Appliquez un préréglage ou réglez taille, format et Ko cible ; ajoutez filigrane et renommage si besoin.","Vérifiez le détail par image, puis enregistrez individuellement ou en ZIP."],
  imageTranslate:["Envoyez les images (20 max), puis choisissez la langue de l’image et la langue cible. Tout se fait dans votre navigateur.","Relisez ligne par ligne ; corrigez les lignes surlignées, difficiles à reconnaître. Montants, téléphones, dates et URL sont conservés tels quels.","Remettez en page avec vos corrections, prévisualisez, puis enregistrez l’image ou copiez les traductions."],
 },
 de:{
  file:["Wählen Sie eine von diesem Werkzeug unterstützte Datei.","Prüfen Sie Dateiformat, Größe und die angezeigten Optionen.","Starten Sie die Verarbeitung, prüfen Sie das Ergebnis und speichern oder senden Sie es."],
  pdf:["Laden Sie die PDF-Datei hoch.","Wählen Sie die angebotene Aktion sowie Seiten- oder Einstellungsmöglichkeiten.","Prüfen Sie die Vorschau, exportieren Sie das PDF und öffnen Sie es erneut zur Kontrolle."],
  pdfEditor:["Laden Sie ein PDF hoch und warten Sie, bis die Seitenvorschau fertig ist.","Fügen Sie Text, Bilder oder Signaturen hinzu und verschieben bzw. skalieren Sie die Objekte.","Prüfen Sie jede Seite, exportieren Sie das PDF und öffnen Sie es erneut zur Kontrolle."],
  pdfSign:["Laden Sie das zu signierende PDF hoch.","Zeichnen Sie eine Signatur oder laden Sie ein Signaturbild bzw. einen Stempel hoch und platzieren Sie ihn.","Prüfen Sie Position und Vorschau und exportieren Sie das PDF."],
  pdfMerge:["Wählen Sie die zusammenzuführenden PDFs aus.","Ordnen Sie die Dateien in der gewünschten Reihenfolge des fertigen Dokuments an.","Führen Sie sie zusammen, laden Sie das Ergebnis herunter und prüfen Sie Seitenzahl und Reihenfolge."],
  pdfSplit:["PDF hochladen und Seitenzahl sowie Miniaturen prüfen.","Modus wählen: Bereiche (Semikolon = eigene Dateien), jede Seite, alle N Seiten, ungerade/gerade, Lesezeichen oder Seiten löschen. Miniaturen sind anklickbar.","Vorschau mit Seiten und Dateinamen prüfen, dann einzeln oder als ZIP herunterladen. Lokale Verarbeitung, kein Upload."],
  audioCleanup:["Laden Sie eine Aufnahme oder Audiodatei hoch.","Wählen Sie die verfügbaren Einstellungen für Rauschen, Lautstärke oder Klarheit.","Hören Sie das Ergebnis an und vergleichen Sie es mit dem Original, bevor Sie speichern."],
  image:["Wählen Sie die Bilddatei aus.","Legen Sie Zielformat, Abmessungen oder Komprimierungsqualität fest.","Prüfen und speichern Sie das Bild; kontrollieren Sie Maße und Dateigröße."],
  compress:["Bilder auswählen oder ablegen (JPG / PNG / WebP, bis zu 20). Die Komprimierung auf die Zielgröße startet automatisch.","Zielgröße, Ausgabeformat, Skalierung und Qualitätsmodus rechts anpassen; Ergebnisse aktualisieren sich ohne erneutes Hochladen.","Qualität mit dem Vergleichsregler prüfen, dann einzeln speichern oder alle als ZIP herunterladen."],
  audio:["Wählen Sie eine Audiodatei; videofähige Werkzeuge akzeptieren auch Videos.","Beim ersten Einsatz wird das Sprachmodell möglicherweise auf Ihrem Gerät vorbereitet; die Medienverarbeitung erfolgt im Browser.","Prüfen Sie Transkript und Zeitstempel und exportieren Sie TXT, SRT oder VTT."],
  video:["Laden Sie die Videodatei hoch.","Wählen Sie die auf dieser Seite angebotene Videofunktion und die Einstellungen.","Prüfen und exportieren Sie das Ergebnis; kontrollieren Sie Bild, Ton und Wiedergabe."],
  text:["Geben Sie den zu verarbeitenden Text ein oder fügen Sie ihn ein.","Wählen Sie Kodierung, Format oder Konvertierungsrichtung.","Starten Sie das Werkzeug, prüfen Sie das Ergebnis und kopieren oder laden Sie es herunter."],
  qr:["Geben Sie eine URL oder einen Text ein oder wählen Sie einen QR-Inhaltstyp.","Ergänzen Sie die erforderlichen Angaben, etwa WLAN- oder Kontaktdaten.","Erstellen Sie den QR-Code, prüfen Sie ihn mit dem Smartphone und speichern Sie das Bild."],
  ocr:["Laden Sie ein Bild oder ein gescanntes PDF hoch.","Wählen Sie die im Dokument verwendete Erkennungssprache.","Erkennen Sie das ganze Dokument, prüfen Sie den Text und kopieren Sie ihn oder speichern Sie ein durchsuchbares PDF, Word, Excel oder TXT."],
  privacy:["Wählen Sie den Inhalt oder die Datei, die geschützt oder bereinigt werden soll.","Prüfen Sie die erkannten Informationen und die vorgesehene Aktion.","Bestätigen Sie, laden Sie das Ergebnis herunter und kontrollieren Sie es."],
  translate:["Wählen Sie das zu übersetzende Dokument oder Medium.","Wählen Sie Quell- und Zielsprache und prüfen Sie Upload- oder Preisbestätigungen.","Kontrollieren Sie Namen, Zahlen, Fachbegriffe und Layout und exportieren Sie die Übersetzung."],
  pdfWord:["PDF hochladen. Text-PDFs stellen Überschriften, Absätze, Listen, Tabellen und Bilder wieder her; Scans werden automatisch per OCR erkannt.","Wählen Sie die editierbare Fassung, die layoutgetreue Fassung oder beide sowie die OCR-Sprache für Scans.","Prüfen Sie die editierbare Fassung in der Vorschau und laden Sie dann die DOCX herunter."],
  pdfToXlsx:["PDF mit Tabellen hochladen; Seitenbereich leer = alle Seiten, oder 1-3,5 eingeben.","Ein Blatt pro Seite oder Zusammenführen für Tabellen über mehrere Seiten wählen, Ausgabe XLSX oder CSV; Beträge, Prozente und Daten werden berechenbare Excel-Werte.","Vorschau vor dem Download prüfen; gescannte PDFs ohne Textebene gehen ohne erneutes Hochladen zur OCR weiter."],
  batchPdf:["Bis zu 20 PDFs auf einmal – der ganze Stapel zählt als eine kostenlose Nutzung, ohne Upload.","Aktionen kombinieren: Informationen entfernen, drehen, Wasserzeichen (Vertraulich/Entwurf), Seitennummern, komprimieren, verschlüsseln, aufteilen, Bilder, zusammenführen. Wiederkehrende Abläufe als Vorlage speichern oder Link teilen.","Ergebnisse prüfen und einzeln oder als ZIP laden. Verschlüsselungspasswort sicher aufbewahren."],
  pdfProtect:["Ein oder mehrere PDFs hochladen; Dateien bleiben im Browser.","Öffnungspasswort setzen (Stärkeanzeige, Generator) und bei Bedarf Drucken, Ändern und Kopieren einschränken. AES-256-Verschlüsselung.","Verarbeiten und herunterladen, im Stapel als ZIP. Passwort sicher aufbewahren; es ist nicht wiederherstellbar."],
  pdfUnlock:["Eigene oder autorisierte verschlüsselte PDFs hochladen; mehrere möglich.","Bekanntes Passwort eingeben; unbekannte Passwörter werden nicht geknackt.","Verarbeiten und entsperrte Kopien herunterladen, im Stapel als ZIP."],
  pdfToImage:["PDF hochladen und Seiten antippen (keine Auswahl = alle Seiten) oder Bereiche wie 1-3,5 eingeben.","JPG, PNG oder WebP und Schärfe wählen: 72 DPI klein, 144 DPI zum Lesen, 288 DPI zum Drucken; geschätzte Pixel pro Seite werden angezeigt.","Bilder vergrößert prüfen, einzeln speichern oder mehrere als ZIP packen."],
  imageToPdf:["Choose the images to combine; drag to reorder and rotate any that are sideways.","Pick page size (A4 or original), images per page and quality; set a target size for chat/email limits, or enable the OCR text layer to make it searchable.","Check page count and order, then download. One free PDF daily; the all-tools pass covers more."],
  office2pdf:["Choose Word, PowerPoint, Excel or other documents, up to 20 files.","Tick landscape A4 for wide layouts; legacy DOC/PPT/XLS only extract text, so save as the newer format first for full layout.","Convert, check the page preview, then download the PDF or ZIP. Files stay in your browser."],
  web:["Geben Sie die URL einer öffentlichen Webseite ein.","Prüfen Sie Seitentitel und extrahierte Inhalte auf Richtigkeit.","Fahren Sie erst nach Prüfung der Quelle in SASI mit der Videoerstellung fort."],
  heic:["Wählen Sie HEIC-/HEIF-Fotos vom iPhone; Stapelkonvertierung ist möglich und die Decodierung bleibt im Browser — kein Upload.","Format (JPG am kompatibelsten), Qualität und Größe wählen. Standort-EXIF wird standardmäßig entfernt, Hochformat dreht automatisch.","Ausrichtung und Schärfe jedes Ergebnisses prüfen, dann einzeln oder als ZIP speichern."],
  exif:["Fotos wählen und Ort, Kamera und Zeit lokal ansehen — nichts wird hochgeladen.","GPS löst eine rote Warnung aus; alles, nur Ort oder nur Gerät entfernen.","Verlustfrei exportieren und den Prüfbericht vor dem Teilen kontrollieren."],
  resize:["Bilder hochladen, bis zu 20 auf einmal.","Größe nach Verwendungszweck wählen oder Verhältnis festlegen und Bild ziehen; Prozent-Skalierung geht auch.","Einzeln oder als ZIP speichern; für Druck 300 DPI einstellen."],
  docCopy:["Foto der Vorderseite hochladen (Rückseite optional); es bleibt im Browser.","Typ wählen für echte 1:1-Größe mit automatischer Begradigung.","A4-Vorschau prüfen, PDF erstellen und in tatsächlicher Größe drucken."],
  batchImage:["Bis zu 50 Bilder auf einmal – der ganze Stapel zählt als eine kostenlose Nutzung.","Preset wählen oder Größe, Format und Ziel-KB manuell setzen; Wasserzeichen und Umbenennen nach Bedarf.","Details pro Bild prüfen und einzeln oder als ZIP speichern."],
  imageTranslate:["Bilder hochladen (bis zu 20), dann Ausgangs- und Zielsprache wählen. Die Verarbeitung läuft nur in Ihrem Browser.","Zeilenweise prüfen und markierte, schwer erkennbare Zeilen korrigieren. Beträge, Telefonnummern, Daten und URLs bleiben exakt erhalten.","Mit den Änderungen neu setzen, Vorschau prüfen, dann Bild speichern oder Übersetzungen kopieren."],
 },
 es:{
  file:["Elige un archivo compatible con esta herramienta.","Comprueba el formato, el tamaño y las opciones disponibles.","Inicia el proceso, revisa el resultado y guárdalo o envíalo."],
  pdf:["Sube el archivo PDF.","Elige la operación y las opciones de páginas o ajustes disponibles.","Previsualiza el resultado, exporta el PDF y vuelve a abrirlo para comprobarlo."],
  pdfEditor:["Sube un PDF y espera a que termine la vista previa de las páginas.","Añade texto, imágenes o firmas y arrastra los objetos para ajustar su tamaño y posición.","Revisa cada página, exporta el PDF y vuelve a abrirlo para comprobarlo."],
  pdfSign:["Sube el PDF que necesitas firmar.","Dibuja una firma o sube una imagen de firma o sello y colócala en la página.","Comprueba la posición y la vista previa y exporta el PDF."],
  pdfMerge:["Elige los PDF que quieres combinar.","Ordena los archivos como deben aparecer en el documento final.","Combina y descarga el resultado; comprueba el número y el orden de las páginas."],
  pdfSplit:["Sube el PDF y revisa el número de páginas y las miniaturas.","Elige un modo: rangos (punto y coma = archivos separados), cada página, cada N páginas, impar/par, marcadores o eliminar páginas. Las miniaturas también se pueden tocar.","Revisa la vista previa con páginas y nombres, y descarga uno a uno o en ZIP. Procesamiento local, sin subidas."],
  audioCleanup:["Sube una grabación o un archivo de audio.","Elige los ajustes disponibles de ruido, volumen o claridad.","Escucha el resultado y compáralo con el original antes de guardarlo."],
  image:["Elige el archivo de imagen.","Configura el formato, las dimensiones o la calidad de compresión.","Previsualiza y guarda la imagen; comprueba sus dimensiones y tamaño final."],
  compress:["Elige o arrastra imágenes (JPG / PNG / WebP, hasta 20). La compresión al tamaño objetivo empieza automáticamente.","Ajusta tamaño objetivo, formato, escala y modo de calidad a la derecha; los resultados se actualizan sin volver a subir.","Comprueba la calidad con el deslizador comparativo y guarda o descarga todo en ZIP."],
  audio:["Elige un archivo de audio; las herramientas compatibles también aceptan vídeo.","En el primer uso puede prepararse el modelo de voz en tu dispositivo; el archivo se procesa en el navegador.","Revisa el texto y las marcas de tiempo y exporta TXT, SRT o VTT."],
  video:["Sube el archivo de vídeo.","Elige la función de vídeo y los ajustes disponibles en esta página.","Previsualiza y exporta; comprueba la imagen, el sonido y la reproducción."],
  text:["Escribe o pega el texto que quieres procesar.","Elige la codificación, el formato o la dirección de conversión.","Ejecuta la herramienta, revisa el resultado y cópialo o descárgalo."],
  qr:["Introduce una URL o texto, o elige el tipo de contenido QR.","Completa los datos necesarios, como Wi-Fi o información de contacto.","Genera el QR, escanéalo con el móvil para verificarlo y guarda la imagen."],
  ocr:["Sube una imagen o un PDF escaneado.","Elige el idioma utilizado en el documento.","Reconoce todo el documento, revisa el texto y cópialo o guarda un PDF buscable, Word, Excel o TXT."],
  privacy:["Elige el contenido o archivo que quieres proteger o limpiar.","Revisa la información detectada y la acción que se aplicará.","Confirma, descarga el resultado y vuelve a comprobarlo."],
  translate:["Elige el documento o medio que quieres traducir.","Selecciona los idiomas de origen y destino; revisa cualquier confirmación de carga o precio.","Comprueba nombres, números, términos y formato y exporta la traducción."],
  pdfWord:["Sube un PDF. Los PDF de texto restauran títulos, párrafos, listas, tablas e imágenes; los escaneos se procesan con OCR automático.","Elige la versión editable, la fiel al diseño o ambas, y el idioma OCR para escaneos.","Previsualiza la versión editable en la página y descarga el DOCX."],
  pdfToXlsx:["Sube un PDF con tablas; rango vacío = todas las páginas, o escribe 1-3,5.","Elige una hoja por página o combinar en una para tablas en varias páginas, salida XLSX o CSV; importes, porcentajes y fechas se vuelven valores de Excel calculables.","Revisa la vista previa antes de descargar; los PDF escaneados sin capa de texto continúan al OCR sin volver a subirlos."],
  batchPdf:["Suelta hasta 20 PDF: todo el lote cuenta como un uso gratuito y nada se sube.","Marca las acciones a combinar: limpiar datos, girar, marca de agua (Confidencial/Borrador), números, comprimir, cifrar, dividir, imágenes, unir. Guarda flujos repetidos o copia un enlace.","Revisa los resultados y descarga individualmente o en ZIP. Guarda la contraseña de cifrado en un lugar seguro."],
  pdfProtect:["Sube uno o varios PDF; quedan en tu navegador.","Define la contraseña de apertura (medidor de fuerza, generador) y limita si quieres impresión, edición y copia. Cifrado AES-256.","Procesa y descarga, en ZIP para lotes. Guarda la contraseña: no se puede recuperar."],
  pdfUnlock:["Sube PDF cifrados tuyos o autorizados; se aceptan varios.","Introduce la contraseña conocida; no se descifran contraseñas desconocidas.","Procesa y descarga copias desbloqueadas, en ZIP para lotes."],
  pdfToImage:["Sube el PDF y toca las páginas a exportar (sin selección = todas), o escribe rangos como 1-3,5.","Elige JPG, PNG o WebP y la nitidez: 72 DPI ligero, 144 DPI para leer, 288 DPI para imprimir; se muestran los píxeles estimados por página.","Amplía cada imagen para revisarla, guarda una a una o varias en ZIP."],
  imageToPdf:["Choose the images to combine; drag to reorder and rotate any that are sideways.","Pick page size (A4 or original), images per page and quality; set a target size for chat/email limits, or enable the OCR text layer to make it searchable.","Check page count and order, then download. One free PDF daily; the all-tools pass covers more."],
  office2pdf:["Choose Word, PowerPoint, Excel or other documents, up to 20 files.","Tick landscape A4 for wide layouts; legacy DOC/PPT/XLS only extract text, so save as the newer format first for full layout.","Convert, check the page preview, then download the PDF or ZIP. Files stay in your browser."],
  web:["Introduce la URL de una página web pública.","Comprueba el título y el contenido extraído para confirmar la fuente.","Tras verificar la información, continúa en SASI para crear el vídeo."],
  heic:["Elige fotos HEIC / HEIF del iPhone; admite lotes y la decodificación queda en tu navegador, sin subir nada.","Elige formato (JPG es el más compatible), calidad y tamaño. El EXIF de ubicación se elimina por defecto y los retratos giran solos.","Revisa orientación y nitidez de cada resultado y descarga uno a uno o en ZIP."],
  exif:["Elige fotos para ver lugar, cámara y hora en local, sin subir nada.","El GPS muestra una alerta roja; elimina todo, solo el lugar o solo el dispositivo.","Exporta sin pérdida y revisa el informe antes de compartir."],
  resize:["Sube imágenes, hasta 20 a la vez.","Elige un tamaño según el uso o una proporción y arrastra para encuadrar; también puedes escalar en %.","Guarda una a una o todo en ZIP; 300 DPI para imprimir."],
  docCopy:["Sube la foto del anverso (reverso opcional); queda en tu navegador.","Elige el tipo para tamaño real 1:1 con enderezado automático.","Revisa la vista A4, crea el PDF e imprime a tamaño real."],
  batchImage:["Suelta hasta 50 imágenes: todo el lote cuenta como un uso gratuito.","Aplica un ajuste de escena o define tamaño, formato y KB objetivo; añade marca de agua y renombra si quieres.","Revisa el detalle por imagen y guarda individualmente o en ZIP."],
  imageTranslate:["Sube las imágenes (hasta 20) y elige el idioma de la imagen y el idioma destino. Todo se procesa en tu navegador.","Revisa línea por línea y corrige las marcadas, difíciles de reconocer. Importes, teléfonos, fechas y URL se conservan tal cual.","Vuelve a maquetar con tus cambios, previsualiza y guarda la imagen o copia las traducciones."],
 },
 pt:{
  file:["Escolha um arquivo compatível com esta ferramenta.","Confira o formato, o tamanho e as opções disponíveis.","Inicie o processamento, confira o resultado e salve ou envie."],
  pdf:["Envie o arquivo PDF.","Escolha a operação e as opções de páginas ou configurações disponíveis.","Visualize o resultado, exporte o PDF e abra-o novamente para conferir."],
  pdfEditor:["Envie um PDF e aguarde a conclusão da prévia das páginas.","Adicione textos, imagens ou assinaturas e arraste os objetos para ajustar tamanho e posição.","Confira cada página, exporte o PDF e abra-o novamente para verificar."],
  pdfSign:["Envie o PDF que precisa assinar.","Desenhe a assinatura ou envie uma imagem de assinatura ou carimbo e posicione-a na página.","Confira a posição e a prévia e exporte o PDF."],
  pdfMerge:["Escolha os PDFs que deseja juntar.","Organize os arquivos na ordem em que devem aparecer no documento final.","Junte e baixe o resultado; confira a quantidade e a ordem das páginas."],
  pdfSplit:["Envie o PDF e confira o número de páginas e as miniaturas.","Escolha um modo: intervalos (ponto e vírgula = arquivos separados), cada página, a cada N páginas, ímpar/par, marcadores ou excluir páginas. As miniaturas também são clicáveis.","Confira a pré-visualização com páginas e nomes e baixe um a um ou em ZIP. Processamento local, sem envio."],
  audioCleanup:["Envie uma gravação ou arquivo de áudio.","Escolha as opções disponíveis de ruído, volume ou clareza.","Ouça o resultado e compare com o original antes de salvar."],
  image:["Escolha o arquivo de imagem.","Defina o formato, as dimensões ou a qualidade da compressão.","Visualize e salve a imagem; confira as dimensões e o tamanho final."],
  compress:["Escolha ou arraste imagens (JPG / PNG / WebP, até 20). A compressão para o tamanho alvo começa automaticamente.","Ajuste tamanho alvo, formato, escala e modo de qualidade à direita; os resultados atualizam sem reenviar.","Confira a qualidade com o controle de comparação e salve ou baixe tudo em ZIP."],
  audio:["Escolha um arquivo de áudio; ferramentas compatíveis também aceitam vídeo.","No primeiro uso, o modelo de voz pode ser preparado no dispositivo; a mídia é processada no navegador.","Revise o texto e os tempos e exporte TXT, SRT ou VTT."],
  video:["Envie o arquivo de vídeo.","Escolha a função de vídeo e as configurações disponíveis nesta página.","Visualize e exporte; confira a imagem, o áudio e a reprodução."],
  text:["Digite ou cole o texto que deseja processar.","Escolha a codificação, o formato ou a direção da conversão.","Execute, confira o resultado e copie ou baixe."],
  qr:["Digite uma URL ou texto, ou escolha o tipo de conteúdo do QR.","Preencha os dados necessários, como Wi-Fi ou contato.","Gere o QR, leia com o celular para conferir e salve a imagem."],
  ocr:["Envie uma imagem ou PDF digitalizado.","Escolha o idioma usado no documento.","Reconheça todo o documento, revise o texto e copie ou salve PDF pesquisável, Word, Excel ou TXT."],
  privacy:["Escolha o conteúdo ou arquivo que deseja proteger ou limpar.","Confira as informações detectadas e a ação que será aplicada.","Confirme, baixe o resultado e verifique novamente."],
  translate:["Escolha o documento ou mídia que deseja traduzir.","Selecione os idiomas de origem e destino; confira qualquer confirmação de envio ou preço.","Revise nomes, números, termos e formatação e exporte a tradução."],
  pdfWord:["Envie um PDF. PDFs de texto restauram títulos, parágrafos, listas, tabelas e imagens; digitalizações passam por OCR automático.","Escolha a versão editável, a fiel ao layout ou ambas, e o idioma OCR das digitalizações.","Pré-visualize a versão editável na página e baixe o DOCX."],
  pdfToXlsx:["Envie um PDF com tabelas; intervalo vazio = todas as páginas, ou digite 1-3,5.","Escolha uma planilha por página ou combinar em uma para tabelas em várias páginas, saída XLSX ou CSV; valores, percentuais e datas viram valores de Excel calculáveis.","Confira a prévia antes de baixar; PDFs digitalizados sem camada de texto continuam para OCR sem novo envio."],
  batchPdf:["Solte até 20 PDFs — o lote inteiro conta como um uso gratuito e nada é enviado.","Marque as ações a combinar: limpar dados, rodar, marca d’água (Confidencial/Rascunho), números, comprimir, encriptar, dividir, imagens, juntar. Guarde fluxos repetidos ou copie uma ligação.","Confira os resultados e descarregue individualmente ou em ZIP. Guarde a palavra-passe de encriptação em local seguro."],
  pdfProtect:["Envie um ou vários PDF; ficam no navegador.","Defina a palavra-passe de abertura (medidor de força, gerador) e limite se quiser impressão, edição e cópia. Encriptação AES-256.","Processe e descarregue, em ZIP para lotes. Guarde a palavra-passe: não pode ser recuperada."],
  pdfUnlock:["Envie PDF encriptados seus ou autorizados; vários aceites.","Introduza a palavra-passe conhecida; palavras-passe desconhecidas não são quebradas.","Processe e descarregue cópias desbloqueadas, em ZIP para lotes."],
  pdfToImage:["Envie o PDF e toque nas páginas a exportar (sem seleção = todas), ou digite intervalos como 1-3,5.","Escolha JPG, PNG ou WebP e a nitidez: 72 DPI leve, 144 DPI para leitura, 288 DPI para impressão; os pixels estimados por página são mostrados.","Amplie cada imagem para conferir, salve uma a uma ou várias em ZIP."],
  imageToPdf:["Choose the images to combine; drag to reorder and rotate any that are sideways.","Pick page size (A4 or original), images per page and quality; set a target size for chat/email limits, or enable the OCR text layer to make it searchable.","Check page count and order, then download. One free PDF daily; the all-tools pass covers more."],
  office2pdf:["Choose Word, PowerPoint, Excel or other documents, up to 20 files.","Tick landscape A4 for wide layouts; legacy DOC/PPT/XLS only extract text, so save as the newer format first for full layout.","Convert, check the page preview, then download the PDF or ZIP. Files stay in your browser."],
  web:["Digite a URL de uma página pública.","Confira o título e o conteúdo extraído para confirmar a fonte.","Depois de verificar as informações, continue no SASI para criar o vídeo."],
  heic:["Escolha fotos HEIC / HEIF do iPhone; aceita lote e a decodificação fica no navegador, sem envio.","Escolha formato (JPG é o mais compatível), qualidade e tamanho. O EXIF de localização é removido por padrão e retratos giram automaticamente.","Confira orientação e nitidez de cada resultado e baixe um a um ou em ZIP."],
  exif:["Escolha fotos para ver local, câmara e hora localmente, sem enviar nada.","O GPS mostra um alerta vermelho; remova tudo, só o local ou só o dispositivo.","Exporte sem perda e confira o relatório antes de partilhar."],
  resize:["Envie imagens, até 20 de uma vez.","Escolha o tamanho pelo uso ou uma proporção e arraste para enquadrar; escala em % também funciona.","Salve uma a uma ou tudo em ZIP; 300 DPI para impressão."],
  docCopy:["Envie a foto da frente (verso opcional); ela fica no seu navegador.","Escolha o tipo para tamanho real 1:1 com endireitamento automático.","Confira a prévia A4, crie o PDF e imprima em tamanho real."],
  batchImage:["Solte até 50 imagens — o lote inteiro conta como um uso gratuito.","Aplique uma predefinição ou ajuste tamanho, formato e KB alvo; adicione marca d’água e renomeie se quiser.","Confira o detalhe por imagem e salve individualmente ou em ZIP."],
  imageTranslate:["Envie as imagens (até 20) e escolha o idioma da imagem e o idioma de destino. Tudo é processado no seu navegador.","Reveja linha a linha e corrija as assinaladas, difíceis de reconhecer. Valores, telefones, datas e URL são mantidos exatamente.","Recomponha com as correções, pré-visualize e guarde a imagem ou copie as traduções."],
 },
 ar:{
  file:["اختر ملفًا تدعمه هذه الأداة.","تحقق من صيغة الملف وحجمه والخيارات المعروضة.","ابدأ المعالجة، وراجع النتيجة ثم احفظها أو أرسلها."],
  pdf:["ارفع ملف PDF.","اختر العملية وخيارات الصفحات أو الإعدادات التي توفرها الأداة.","عاين النتيجة وصدّر PDF ثم افتحه مجددًا للتحقق."],
  pdfEditor:["ارفع ملف PDF وانتظر اكتمال معاينة الصفحات.","أضف النصوص أو الصور أو التوقيعات، ثم اسحب العناصر واضبط حجمها وموضعها.","راجع كل صفحة، وصدّر PDF ثم افتحه مجددًا للتحقق."],
  pdfSign:["ارفع ملف PDF المطلوب توقيعه.","ارسم توقيعًا أو ارفع صورة توقيع أو ختم وضعه في موضعه على الصفحة.","تحقق من الموضع والمعاينة ثم صدّر PDF."],
  pdfMerge:["اختر ملفات PDF التي تريد دمجها.","رتب الملفات وفق التسلسل المطلوب في المستند النهائي.","ادمج الملفات ونزّل النتيجة، ثم تحقق من عدد الصفحات وترتيبها."],
  pdfSplit:["ارفع ملف PDF وتحقق من عدد الصفحات والمصغرات.","اختر الوضع: نطاقات (الفاصلة المنقوطة تعني ملفات منفصلة)، كل صفحة، كل N صفحة، فردي/زوجي، الإشارات المرجعية أو حذف الصفحات. المصغرات قابلة للنقر أيضًا.","راجع المعاينة بصفحات كل ملف واسمه ثم نزّل منفردًا أو ZIP. المعالجة محلية دون رفع."],
  audioCleanup:["ارفع تسجيلًا أو ملفًا صوتيًا.","اختر إعدادات إزالة الضوضاء أو مستوى الصوت أو الوضوح المتاحة.","استمع إلى النتيجة وقارنها بالأصل قبل الحفظ."],
  image:["اختر ملف الصورة.","حدد صيغة الإخراج والأبعاد أو جودة الضغط.","عاين الصورة واحفظها، ثم تحقق من أبعادها وحجم الملف."],
  compress:["اختر الصور أو اسحبها (JPG / PNG / WebP، حتى 20 صورة). يبدأ الضغط إلى الحجم المستهدف تلقائياً.","عدّل الحجم المستهدف والصيغة والتحجيم ووضع الجودة على اليمين؛ تتحدث النتائج دون إعادة الرفع.","تحقق من الجودة بمنزلق المقارنة ثم احفظ كل صورة أو نزّل الكل كملف ZIP."],
  audio:["اختر ملفًا صوتيًا؛ ويمكن للأدوات التي تدعم الفيديو قبول ملف فيديو أيضًا.","في الاستخدام الأول قد يتم تجهيز نموذج الصوت على جهازك؛ وتتم معالجة الوسائط داخل المتصفح.","راجع النص والتوقيتات ثم صدّر TXT أو SRT أو VTT."],
  video:["ارفع ملف الفيديو.","اختر وظيفة معالجة الفيديو والإعدادات المتاحة في هذه الصفحة.","عاين النتيجة وصدّرها، ثم تحقق من الصورة والصوت والتشغيل."],
  text:["أدخل النص المطلوب أو الصقه.","اختر الترميز أو التنسيق أو اتجاه التحويل.","نفّذ العملية وراجع النتيجة ثم انسخها أو نزّلها."],
  qr:["أدخل رابطًا أو نصًا أو اختر نوع محتوى رمز QR.","أكمل البيانات المطلوبة مثل معلومات Wi-Fi أو جهة الاتصال.","أنشئ الرمز وامسحه بالهاتف للتحقق ثم احفظ الصورة."],
  ocr:["ارفع صورة أو ملف PDF ممسوحًا ضوئيًا.","اختر لغة النص الموجود في المستند.","تعرّف على المستند كاملاً وراجع النص ثم انسخه أو احفظ PDF قابلاً للبحث أو Word أو Excel أو TXT."],
  privacy:["اختر المحتوى أو الملف الذي تريد حمايته أو تنظيفه.","راجع المعلومات المكتشفة والإجراء الذي سيتم تطبيقه.","أكد العملية ونزّل النتيجة ثم تحقق منها."],
  translate:["اختر المستند أو الوسائط التي تريد ترجمتها.","حدد لغة المصدر واللغة المستهدفة، وراجع أي تأكيد للرفع أو السعر.","تحقق من الأسماء والأرقام والمصطلحات والتنسيق ثم صدّر الترجمة."],
  pdfWord:["ارفع ملف PDF. تستعيد ملفات PDF النصية العناوين والفقرات والقوائم والجداول والصور، وتُعالج النسخ الممسوحة بـ OCR تلقائيًا.","اختر النسخة القابلة للتحرير أو النسخة المطابقة للتخطيط أو كلتيهما، ولغة OCR للنسخ الممسوحة.","عاين النسخة القابلة للتحرير في الصفحة ثم نزّل ملف DOCX."],
  pdfToXlsx:["ارفع PDF يحتوي جداول؛ النطاق الفارغ يعني كل الصفحات، أو أدخل 1-3,5.","اختر ورقة لكل صفحة أو الدمج في ورقة واحدة للجداول عبر الصفحات، والإخراج XLSX أو CSV؛ تتحول المبالغ والنسب والتواريخ إلى قيم Excel قابلة للحساب.","راجع المعاينة قبل التنزيل؛ ملفات PDF الممسوحة بلا طبقة نص تتابع إلى OCR دون إعادة رفع."],
  batchPdf:["أفلت حتى 20 ملف PDF — الدفعة كلها تُحسب استخداماً مجانياً واحداً ولا يُرفع شيء.","اختر الإجراءات المراد جمعها: تنظيف المعلومات، التدوير، العلامة المائية (سري/مسودة)، أرقام الصفحات، الضغط، التشفير، التقسيم، الصور، الدمج. احفظ سير العمل المتكرر أو انسخ رابط مشاركة.","راجع النتائج ونزّلها منفردة أو كملف ZIP. احفظ كلمة مرور التشفير في مكان آمن."],
  pdfProtect:["ارفع ملف PDF واحداً أو أكثر؛ تبقى الملفات في المتصفح.","عيّن كلمة مرور الفتح (مقياس القوة وإمكانية الإنشاء) وقيّد عند الحاجة الطباعة والتعديل والنسخ. التشفير AES-256.","عالج ونزّل، وفي ZIP للدفعات. احفظ كلمة المرور؛ لا يمكن استعادتها."],
  pdfUnlock:["ارفع ملفات PDF مشفرة تملكها أو مصرحاً لك بها؛ يمكن اختيار عدة ملفات.","أدخل كلمة المرور التي تعرفها؛ لا يتم كسر كلمات المرور المجهولة.","عالج ونزّل نسخاً بدون حماية، وفي ZIP للدفعات."],
  pdfToImage:["ارفع ملف PDF واختر الصفحات المراد تصديرها (بدون اختيار يعني كل الصفحات)، أو أدخل نطاقات مثل 1-3,5.","اختر JPG أو PNG أو WebP والدقة: 72 DPI صغير، 144 DPI للقراءة، 288 DPI للطباعة، وتظهر البكسلات المتوقعة لكل صفحة.","كبّر كل صورة للتحقق، واحفظها منفردة أو اجمع عدة صور في ZIP."],
  imageToPdf:["Choose the images to combine; drag to reorder and rotate any that are sideways.","Pick page size (A4 or original), images per page and quality; set a target size for chat/email limits, or enable the OCR text layer to make it searchable.","Check page count and order, then download. One free PDF daily; the all-tools pass covers more."],
  office2pdf:["Choose Word, PowerPoint, Excel or other documents, up to 20 files.","Tick landscape A4 for wide layouts; legacy DOC/PPT/XLS only extract text, so save as the newer format first for full layout.","Convert, check the page preview, then download the PDF or ZIP. Files stay in your browser."],
  web:["أدخل عنوان صفحة ويب عامة.","تحقق من عنوان الصفحة والمحتوى المستخرج للتأكد من المصدر.","بعد مراجعة المعلومات، تابع إلى SASI لإنشاء الفيديو."],
  heic:["اختر صور HEIC / HEIF من آيفون؛ يدعم التحويل الجماعي ويبقى فك الترميز في متصفحك دون رفع.","اختر الصيغة (JPG الأكثر توافقًا) والجودة والحجم. تُحذف بيانات الموقع EXIF افتراضيًا وتدور الصور العمودية تلقائيًا.","تحقق من الاتجاه والوضوح لكل نتيجة ثم نزّلها منفردة أو في ZIP."],
  exif:["اختر الصور لعرض الموقع والكاميرا والوقت محليًا دون رفع أي شيء.","يظهر تحذير أحمر عند وجود GPS؛ احذف الكل أو الموقع فقط أو الجهاز فقط.","صدّر دون فقدان وراجع تقرير التحقق قبل المشاركة."],
  resize:["ارفع الصور، حتى 20 صورة دفعة واحدة.","اختر مقاسًا حسب الاستخدام أو نسبة ثم اسحب الصورة لضبط التركيز؛ يمكن أيضًا التكبير بالنسبة المئوية.","احفظ كل صورة أو الكل في ZIP؛ واضبط 300 DPI للطباعة."],
  docCopy:["ارفع صورة الوجه الأمامي (الخلفي اختياري)؛ تبقى في متصفحك.","اختر النوع للحجم الحقيقي 1:1 مع تصحيح تلقائي للميلان.","راجع معاينة A4 وأنشئ PDF واطبع بالحجم الفعلي."],
  batchImage:["أفلت حتى 50 صورة — الدُفعة كلها تُحسب استخداماً مجانياً واحداً.","طبّق إعداداً جاهزاً أو حدّد الحجم والصيغة والكيلوبايت المستهدف يدوياً، وأضف علامة مائية وأعد التسمية عند الحاجة.","راجع تفاصيل كل صورة ثم احفظ منفرداً أو كملف ZIP."],
  imageTranslate:["ارفع الصور (حتى 20) واختر لغة الصورة واللغة المستهدفة. تتم المعالجة داخل متصفحك فقط.","راجع سطراً بسطر وصحّح الأسطر المميزة الصعبة التعرف. تبقى المبالغ وأرقام الهاتف والتواريخ والروابط كما هي تماماً.","أعد التنسيق بالتعديلات، عاين، ثم احفظ الصورة أو انسخ الترجمات."],
 }
};
const AI_DETECT_GUIDES:Record<SeoLocale,{image:readonly [string,string,string];media:readonly [string,string,string]}>={
  "zh": {
    "image": [
      "上传图片（可批量 20 张），先看 C2PA 来源签名与元数据线索：生成工具痕迹、相机 EXIF。",
      "点「分析图片」在本机跑 AI 特征模型，再用 3×3 热力标注看可疑区域分布。",
      "对照来源、线索、分数三项下判断，导出报告图片或 PDF 分享；分数不能证明真伪。"
    ],
    "media": [
      "上传视频或录音，检查格式和 C2PA 来源签名。",
      "视频仅分析抽取的 3 帧；录音只分析开头最多 12 秒的人声。",
      "分别核对来源与内容指标；分析不能证明整段媒体真伪。"
    ]
  },
  "en": {
    "image": [
      "Upload images (up to 20). Check C2PA provenance and metadata clues first: generator traces, camera EXIF.",
      "Run the on-device AI indicator model, then use the 3×3 heatmap to see suspicious regions.",
      "Weigh provenance, clues and score together; export a report image or PDF. Scores cannot prove authenticity."
    ],
    "media": [
      "Upload video or audio and inspect its format and C2PA provenance.",
      "Video checks 3 sampled frames; speech analysis examines up to 12 seconds from the start.",
      "Check provenance and content signals separately; these do not certify the full file."
    ]
  },
  "ja": {
    "image": [
      "画像をアップロードし、形式とC2PA出所情報を確認します。",
      "必要に応じて端末内AI分析を実行します。初回はモデルがダウンロードされる場合があります。",
      "出所情報とAI指標を分けて確認します。スコアでは真偽を証明できません。"
    ],
    "media": [
      "動画や音声をアップロードし、形式とC2PA出所情報を確認します。",
      "動画は3フレーム、音声は冒頭最大12秒を分析します。",
      "出所情報と指標を分けて確認します。ファイル全体の真偽は証明できません。"
    ]
  },
  "ko": {
    "image": [
      "이미지를 업로드하고 파일 형식과 C2PA 출처를 확인하세요.",
      "필요하면 기기에서 AI 지표를 분석하세요. 첫 사용 시 모델을 다운로드할 수 있습니다.",
      "출처와 AI 지표를 따로 검토하세요. 점수만으로 진위를 증명할 수 없습니다."
    ],
    "media": [
      "영상이나 오디오를 업로드하고 C2PA 출처를 확인하세요.",
      "영상은 3프레임, 음성은 시작 부분 최대 12초만 분석합니다.",
      "출처와 콘텐츠 지표를 따로 검토하세요. 전체 파일의 진위를 증명하지 않습니다."
    ]
  },
  "fr": {
    "image": [
      "Importez une image et examinez son format et sa provenance C2PA.",
      "L’analyse IA locale est facultative ; le modèle peut être téléchargé au premier usage.",
      "Vérifiez séparément provenance et indices IA ; les scores ne prouvent pas l’authenticité."
    ],
    "media": [
      "Importez une vidéo ou un audio et vérifiez sa provenance C2PA.",
      "La vidéo utilise 3 images ; la voix, au maximum les 12 premières secondes.",
      "Examinez séparément la provenance et les indicateurs ; ils ne certifient pas tout le média."
    ]
  },
  "de": {
    "image": [
      "Bild hochladen und Dateiformat sowie C2PA-Herkunft prüfen.",
      "Optional KI-Merkmale lokal analysieren; beim ersten Einsatz können Modelldaten heruntergeladen werden.",
      "Herkunft und KI-Indikatoren getrennt prüfen; Scores beweisen keine Echtheit."
    ],
    "media": [
      "Video oder Audio hochladen und C2PA-Herkunft prüfen.",
      "Video: 3 Einzelbilder; Sprache: höchstens die ersten 12 Sekunden.",
      "Herkunft und Signale getrennt prüfen; dies bestätigt nicht die gesamte Datei."
    ]
  },
  "es": {
    "image": [
      "Sube una imagen y comprueba su formato y procedencia C2PA.",
      "Ejecuta opcionalmente el análisis de IA local; el modelo puede descargarse la primera vez.",
      "Revisa por separado procedencia e indicadores IA; la puntuación no prueba autenticidad."
    ],
    "media": [
      "Sube un vídeo o audio y comprueba su procedencia C2PA.",
      "El vídeo analiza 3 fotogramas; la voz, hasta los primeros 12 segundos.",
      "Revisa procedencia e indicadores por separado; no certifican todo el archivo."
    ]
  },
  "pt": {
    "image": [
      "Envie uma imagem e confira o formato e a procedência C2PA.",
      "Se desejar, analise sinais de IA no dispositivo; o modelo pode ser baixado no primeiro uso.",
      "Confira procedência e sinais de IA em separado; a pontuação não comprova autenticidade."
    ],
    "media": [
      "Envie vídeo ou áudio e confira a procedência C2PA.",
      "Vídeo: 3 quadros; voz: até os primeiros 12 segundos.",
      "Confira procedência e sinais em separado; eles não certificam todo o arquivo."
    ]
  },
  "ar": {
    "image": [
      "ارفع الصورة وتحقق من تنسيقها ومعلومات مصدر C2PA.",
      "يمكنك تحليل مؤشرات الذكاء الاصطناعي على الجهاز؛ وقد يلزم تنزيل النموذج أول مرة.",
      "راجع المصدر والمؤشرات بشكل منفصل؛ لا تثبت الدرجة أصالة الصورة."
    ],
    "media": [
      "ارفع فيديو أو صوتًا وتحقق من معلومات مصدر C2PA.",
      "يحلل الفيديو 3 إطارات، والصوت أول 12 ثانية من الكلام كحد أقصى.",
      "راجع المصدر والمؤشرات بشكل منفصل؛ لا تثبت صحة الملف بأكمله."
    ]
  }
};
const SUBMISSION_GUIDES:Partial<Record<SeoLocale,Record<string,readonly [string,string,string]>>>={
 zh:{
  "pdf-merge-split":["按提交顺序选取 PDF，例如先选申请表，再选证明材料。需要合成一个文件时，至少选择两份。","点「合并 PDF」。只交指定页面时，用首份文件提取所需页码，例如 1-3,5。","下载后核对页数、页面顺序和方向。上传前，再对照提交方的文件大小限制。"],
  "screenshot-redact":["选择截图（JPG / PNG / WebP，单张上限 30MB，最多 20 张）。全程本地处理，图片不上传。","点「智能识别一键打码」自动遮盖手机号、身份证、银行卡、邮箱、车牌和人脸，误检点标签取消；也可手动连续框选、椭圆框或涂抹画笔，黑块最适合保密。","选导出格式（默认 JPG）生成隐私截图，EXIF 已自动清除；多张可全部打包 ZIP。下载后放大核对没有漏遮。"],
  "pdf-redact":["上传 PDF（单文件上限 40MB）。文件只在你的浏览器里处理，不上传。每天免费脱敏 1 次，整份文件算 1 次。","点「自动查找敏感信息」，一键框选手机号、身份证、银行卡、邮箱和车牌（身份证、银行卡会先校验真伪）；逐项核对，误检可取消。也可手动框选，或把本页框选应用到所有页。扫描件没有文字层，智能查找用不上，请手动框选或先做 PDF OCR。","生成安全遮盖 PDF：每页重新生成成图片，遮住的文字不能靠复制恢复，但全文也将不可搜索。下载后逐页放大核对没有漏遮。"],
  ocr:["选择需要提取文字的图片，例如扫描件或截图。扫描 PDF 请使用 PDF OCR。","按原文选择识别语言。中文夹英文时选择「简体中文 + English」，再提取文字。","逐项核对姓名、日期和金额等容易识别错的内容，然后复制文字或下载 TXT。"]
 },
 en:{
  "pdf-merge-split":["Select your PDFs in submission order, such as the application form first and supporting files next. Select at least two to merge.","Choose Merge PDFs. To submit only certain pages, extract a range such as 1-3,5 from the first file.","After downloading, check the page count, order and orientation. Confirm the recipient’s file-size limit before submitting."],
  "screenshot-redact":["Choose screenshots (JPG / PNG / WebP, 30MB each, up to 20). Everything runs on your device.","Tap Smart detect to cover phone numbers, IDs, bank cards, emails, plates and faces; tap a label to undo a false positive. Or draw rectangles, ellipses or brush strokes — opaque black is safest.","Export (JPG by default); EXIF is stripped automatically. Multiple images download as a ZIP. Zoom in to verify nothing is missed."],
  "pdf-redact":["Upload a PDF (up to 40 MB). It is processed only in your browser, never uploaded. One free redaction a day, the whole document counts once.","Choose “Find sensitive info automatically” to box phone numbers, ID cards, bank cards, emails and plates in one click (ID and card numbers are checksum-validated). Review each hit and cancel false positives, draw boxes manually, or apply this page’s boxes to every page. Scans have no text layer, so smart find cannot run — box manually or run PDF OCR first.","Create the safely redacted PDF: pages are rebuilt as images, so covered text cannot be recovered by copy/paste, but the document also stops being searchable. Download and zoom through every page to check nothing was missed."],
  ocr:["Select an image such as a scan or screenshot. For a scanned PDF, use PDF OCR.","Choose the language printed in the image, then run recognition.","Check names, dates and amounts against the original before copying the text or saving it as TXT."]
 }
};
export function toolTutorialSteps(locale:SeoLocale,slug:string):readonly [string,string,string]{
 if(slug==="ai-image-check"||slug==="ai-video-audio-check")return AI_DETECT_GUIDES[locale][slug==="ai-image-check"?"image":"media"];
 const steps=SUBMISSION_GUIDES[locale]?.[slug];
 if(steps)return steps;
 const group=GUIDE_GROUP_BY_SLUG[slug]||"file";
 return TASK_GUIDES[locale]?.[group]||TASK_GUIDES.en[group];
}
