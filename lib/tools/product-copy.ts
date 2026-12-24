import type {LingxiLang} from "@/lib/lingxi-i18n";
export const DOCUMENT_TRANSLATION_PRIVACY = {
  zh: '在设备上翻译，文档和文字留在浏览器中。首次使用可能需要下载语言包。中英互译可使用下载模型，其他语言取决于设备支持。译文供初步阅读，专业内容请对照原文校对。',
  en: 'Translate on your device. Documents and text stay in your browser. The first run may download a language pack. Downloadable models support Chinese–English translation. Other languages depend on your device. Review specialist translations against the original.',
  ja: '端末内で翻訳し、文書とテキストはブラウザー内に保持します。初回は言語パックが必要な場合があります。中英翻訳にはモデルをダウンロードできます。他の言語は端末の対応状況によります。専門文書は原文と照合してください。',
  ko: '기기에서 번역하며 문서와 텍스트는 브라우저에 남습니다. 처음에는 언어 팩을 내려받을 수 있습니다. 중국어와 영어 간에는 다운로드 모델을 쓸 수 있습니다. 다른 언어는 기기 지원 여부를 확인하세요. 전문 번역은 원문과 대조하세요.',
  fr: 'La traduction se fait sur votre appareil. Les documents et le texte restent dans le navigateur. Un pack linguistique peut être téléchargé au premier usage. Des modèles téléchargeables couvrent le chinois et l’anglais. Les autres langues dépendent de votre appareil. Relisez les textes spécialisés avec l’original.',
  de: 'Die Übersetzung läuft auf deinem Gerät. Dokumente und Text bleiben im Browser. Beim ersten Start kann ein Sprachpaket geladen werden. Herunterladbare Modelle übersetzen zwischen Chinesisch und Englisch. Andere Sprachen hängen vom Gerät ab. Fachtexte mit dem Original abgleichen.',
  es: 'La traducción se realiza en tu dispositivo. Los documentos y el texto permanecen en el navegador. El primer uso puede descargar un paquete de idioma. Hay modelos descargables para chino e inglés. Los demás idiomas dependen del dispositivo. Revisa los textos especializados con el original.',
  pt: 'A tradução é feita no seu dispositivo. Os documentos e o texto ficam no navegador. No primeiro uso, pode ser necessário descarregar um pacote de idioma. Há modelos transferíveis para chinês e inglês. Os restantes idiomas dependem do dispositivo. Confira textos especializados com o original.',
  ar: 'تتم الترجمة على جهازك وتبقى المستندات والنصوص في المتصفح. قد يلزم تنزيل حزمة لغة عند الاستخدام الأول. تتوفر نماذج قابلة للتنزيل للترجمة بين الصينية والإنجليزية. تعتمد اللغات الأخرى على دعم جهازك. راجع النصوص المتخصصة بمقارنتها بالأصل.',
} satisfies Record<LingxiLang, string>;

export const TOOL_INTROS = {
 'image-translator':{
  zh:'识别图片中的文字，翻译成指定语言，并尽量保留原文字的位置与排版。支持单张和批量图片。',
  en:'Recognize text in images, translate it into your chosen language, and place the translated text near its original position. Supports single and batch images.',
  ja:'画像内の文字を認識して指定した言語に翻訳し、元の位置とレイアウトをできるだけ保ちます。単枚・一括に対応。',
  ko:'이미지의 텍스트를 인식해 선택한 언어로 번역하고 원래 위치와 레이아웃을 최대한 유지합니다. 단일 및 일괄 이미지를 지원합니다.',
  fr:'Reconnaît le texte des images, le traduit dans la langue choisie et conserve autant que possible sa position et sa mise en page. Une image ou un lot.',
  de:'Erkennt Text in Bildern, übersetzt ihn in die gewählte Sprache und behält Position und Layout möglichst bei. Einzel- und Stapelbilder.',
  es:'Reconoce el texto de las imágenes, lo traduce al idioma elegido y conserva en lo posible su posición y diseño. Admite imágenes individuales y por lotes.',
  pt:'Reconhece o texto nas imagens, traduz para o idioma escolhido e mantém, tanto quanto possível, a posição e o layout originais. Suporta imagens únicas e em lote.',
  ar:'يتعرّف على النص داخل الصور ويترجمه إلى اللغة المختارة مع الحفاظ قدر الإمكان على موضعه وتنسيقه الأصلي. يدعم صورة واحدة أو مجموعة صور.'
 },
 'document-translate':{
  zh:'翻译 PDF、Office、EPUB 与文本文件，可导出 PDF 原文译文对照。',en:'Translate PDFs, Office, EPUB and text files with original/translation PDF output.',ja:'PDF・Office・EPUB・テキストを翻訳し、原文と訳文のPDFを出力。',ko:'PDF, Office, EPUB, 텍스트를 번역하고 원문 대조 PDF를 만드세요.',fr:'Traduisez PDF, Office, EPUB et textes avec PDF original et traduction.',de:'PDF-, Office-, EPUB- und Textdateien übersetzen, mit Original und Übersetzung als PDF.',es:'Traduce PDF, Office, EPUB y texto con PDF original y traducido.',pt:'Traduza PDF, Office, EPUB e texto com PDF original e traduzido.',ar:'ترجم ملفات PDF وOffice وEPUB والنصوص مع الأصل والترجمة في PDF.'
 },
  "pdf-editor": {
    "zh": "添加文字、图片和签名，轻松整理你的 PDF。",
    "en": "Easily add text, images and signatures to your PDF.",
    "ja": "PDFに文字や画像、署名を手軽に追加。",
    "ko": "PDF에 텍스트와 이미지, 서명을 간편하게 추가하세요.",
    "fr": "Ajoutez facilement du texte, des images et des signatures à votre PDF.",
    "de": "PDF einfach mit Text, Bildern und Unterschriften ergänzen.",
    "es": "Añade fácilmente texto, imágenes y firmas a tu PDF.",
    "pt": "Adicione textos, imagens e assinaturas ao seu PDF com facilidade.",
    "ar": "أضف نصوصًا وصورًا وتوقيعات إلى ملف PDF بسهولة."
  },
  "e-sign-pdf": {
    "zh": "添加签名或印章，调整位置，预览后保存。",
    "en": "Add your signature or stamp, adjust its position, then preview and save.",
    "ja": "署名や印鑑を追加し、位置を調整。プレビューして保存できます。",
    "ko": "서명이나 도장을 추가하고 위치를 조정한 뒤, 미리 보고 저장하세요.",
    "fr": "Ajoutez une signature ou un tampon, ajustez sa position, puis vérifiez et enregistrez.",
    "de": "Unterschrift oder Stempel hinzufügen, positionieren, prüfen und speichern.",
    "es": "Añade tu firma o sello, ajusta su posición, revisa y guarda.",
    "pt": "Adicione sua assinatura ou carimbo, ajuste a posição, confira e salve.",
    "ar": "أضف توقيعك أو ختمك، واضبط موضعه، ثم عاين النتيجة واحفظها."
  },
  "audio-transcription": {
    "zh": "把录音转成文字和字幕，方便整理与分享。",
    "en": "Turn recordings into text and subtitles for easy editing and sharing.",
    "ja": "録音を文字や字幕にして、整理や共有を手軽に。",
    "ko": "녹음을 텍스트와 자막으로 바꿔 쉽게 정리하고 공유하세요.",
    "fr": "Transformez vos enregistrements en texte et en sous-titres pour les organiser et les partager.",
    "de": "Aufnahmen in Text und Untertitel umwandeln, einfach ordnen und teilen.",
    "es": "Convierte grabaciones en texto y subtítulos para organizarlos y compartirlos.",
    "pt": "Transforme gravações em texto e legendas para organizar e compartilhar.",
    "ar": "حوّل التسجيلات إلى نصوص وترجمات نصية يسهل تنظيمها ومشاركتها."
  },
  "ocr": {
    "zh": "提取图片和扫描件中的文字，方便复制与整理。",
    "en": "Extract text from images and scans to copy and organize it easily.",
    "ja": "画像やスキャンから文字を取り出し、コピーや整理を手軽に。",
    "ko": "이미지와 스캔 문서에서 텍스트를 추출해 쉽게 복사하고 정리하세요.",
    "fr": "Extrayez le texte d’images et de documents numérisés pour le copier et l’organiser.",
    "de": "Text aus Bildern und Scans entnehmen, einfach kopieren und ordnen.",
    "es": "Extrae texto de imágenes y documentos escaneados para copiarlo y organizarlo.",
    "pt": "Extraia texto de imagens e documentos digitalizados para copiar e organizar.",
    "ar": "استخرج النصوص من الصور والمستندات الممسوحة لنسخها وتنظيمها بسهولة."
  },
  "pdf-pages": {
    "zh": "删除多余页面，调整顺序和方向。",
    "en": "Remove unwanted pages and adjust their order and orientation.",
    "ja": "不要なページを削除し、順序や向きを調整。",
    "ko": "필요 없는 페이지를 삭제하고 순서와 방향을 조정하세요.",
    "fr": "Supprimez les pages inutiles et ajustez leur ordre et leur orientation.",
    "de": "Überflüssige Seiten entfernen, Reihenfolge und Ausrichtung anpassen.",
    "es": "Elimina páginas innecesarias y ajusta su orden y orientación.",
    "pt": "Remova páginas desnecessárias e ajuste a ordem e a orientação.",
    "ar": "احذف الصفحات غير المطلوبة واضبط ترتيبها واتجاهها."
  },
  "video-toolkit": {
    "zh": "压缩视频、裁剪片段或提取音频，按需保存。",
    "en": "Compress videos, trim clips or extract audio, then save what you need.",
    "ja": "動画を圧縮、切り取り、音声を抽出して、必要な形で保存。",
    "ko": "동영상을 압축하거나 자르고, 오디오를 추출해 원하는 형태로 저장하세요.",
    "fr": "Compressez des vidéos, coupez des extraits ou récupérez l’audio, puis enregistrez le résultat.",
    "de": "Videos komprimieren, Ausschnitte schneiden oder Audio entnehmen und passend speichern.",
    "es": "Comprime vídeos, recorta clips o extrae audio y guarda lo que necesites.",
    "pt": "Comprima vídeos, corte trechos ou extraia o áudio e salve como precisar.",
    "ar": "اضغط الفيديو أو قص المقاطع أو استخرج الصوت، ثم احفظ ما تحتاج إليه."
  },
  "privacy-cleaner": {
    "zh": "清理图片中的位置等隐藏信息，以及 PDF 文档信息。",
    "en": "Remove hidden details such as location from images, and document information from PDFs.",
    "ja": "画像の位置情報などの隠れた情報や、PDFの文書情報を削除。",
    "ko": "이미지의 위치 등 숨겨진 정보와 PDF 문서 정보를 지우세요.",
    "fr": "Supprimez les informations cachées des images, comme la localisation, et les informations des documents PDF.",
    "de": "Versteckte Bilddaten wie den Standort sowie PDF-Dokumentinformationen entfernen.",
    "es": "Elimina información oculta de imágenes, como la ubicación, y datos del documento PDF.",
    "pt": "Remova informações ocultas das imagens, como localização, e informações de documentos PDF.",
    "ar": "أزل المعلومات المخفية مثل الموقع من الصور، ومعلومات المستند من ملفات PDF."
  },
  "heic-to-jpg": {
    "zh": "批量把 iPhone 的 HEIC / HEIF 照片在浏览器本地转成 JPG、PNG 或 WebP，不上传，默认清除定位信息。",
    "en": "Batch-convert iPhone HEIC / HEIF photos to JPG, PNG or WebP locally in your browser — no upload, location data stripped by default.",
    "ja": "写真をJPGに変換して、閲覧や共有を手軽に。",
    "ko": "사진을 JPG로 바꿔 쉽게 보고 공유하세요.",
    "fr": "Convertissez vos photos en JPG pour les consulter et les partager facilement.",
    "de": "Fotos in JPG umwandeln, einfach ansehen und teilen.",
    "es": "Convierte fotos a JPG para verlas y compartirlas fácilmente.",
    "pt": "Converta fotos para JPG para visualizar e compartilhar com facilidade.",
    "ar": "حوّل الصور إلى JPG لعرضها ومشاركتها بسهولة."
  },
  "compress-image-to-100kb": {
    "zh": "把图片压缩到约 100KB，本地处理，方便上传与分享。",
    "en": "Compress images to about 100KB locally for easier uploads and sharing.",
    "ja": "画像を約100KBに圧縮。ローカル処理でアップロードや共有が手軽に。",
    "ko": "이미지를 약 100KB로 로컬에서 압축해 업로드와 공유를 쉽게 하세요.",
    "fr": "Compressez vos images à environ 100 Ko en local pour les envoyer et les partager plus facilement.",
    "de": "Bilder lokal auf etwa 100 KB komprimieren, einfacher hochladen und teilen.",
    "es": "Comprime imágenes a unos 100 KB en local para subirlas y compartirlas con facilidad.",
    "pt": "Comprima imagens para cerca de 100 KB localmente para enviar e partilhar com facilidade.",
    "ar": "اضغط الصور إلى حوالي 100 كيلوبايت محليًا لتسهيل الرفع والمشاركة."
  },
  "merge-pdf": {
    "zh": "把多个 PDF 合并成一个文件，本地处理并直接保存。",
    "en": "Merge multiple PDFs into one file locally, then save the result.",
    "ja": "複数のPDFを一つに結合。ローカル処理してそのまま保存。",
    "ko": "여러 PDF를 로컬에서 하나로 합친 뒤 바로 저장하세요.",
    "fr": "Fusionnez plusieurs PDF en un seul fichier en local, puis enregistrez le résultat.",
    "de": "Mehrere PDFs lokal zu einer Datei zusammenführen und speichern.",
    "es": "Une varios PDF en un solo archivo en local y guarda el resultado.",
    "pt": "Junte vários PDFs num único ficheiro localmente e guarde o resultado.",
    "ar": "ادمج عدة ملفات PDF في ملف واحد محليًا ثم احفظ النتيجة."
  },
  "remove-exif": {
    "zh": "查看照片的拍摄位置、相机与时间，再无损清除 EXIF，本地处理不上传。",
    "en": "View photo location, camera and time, then remove EXIF losslessly — locally, no upload.",
    "ja": "画像のEXIFやGPSなどのメタデータを削除し、プライバシーを守る。",
    "ko": "이미지의 EXIF, GPS 등 메타데이터를 지워 개인정보를 보호하세요.",
    "fr": "Supprimez les métadonnées EXIF, GPS et autres des images pour protéger votre vie privée.",
    "de": "EXIF-, GPS- und andere Metadaten aus Bildern entfernen und die Privatsphäre schützen.",
    "es": "Elimina EXIF, GPS y otros metadatos de las imágenes para proteger la privacidad.",
    "pt": "Remova EXIF, GPS e outros metadados das imagens para proteger a privacidade.",
    "ar": "أزل بيانات EXIF وGPS والبيانات الوصفية الأخرى من الصور لحماية الخصوصية."
  },

 "ai-image-check":{
  zh:"验证图片 C2PA 来源签名，并可选分析 AI 生成特征；检测指标不是图片真伪的证明。",
  en:"Check image C2PA provenance and optionally analyze AI-generation indicators; model scores do not prove authenticity.",
  ja:"画像のC2PA出所署名を確認し、AI生成の特徴を任意で分析します。スコアは真正性の証明ではありません。",
  ko:"이미지의 C2PA 출처 서명을 확인하고 AI 생성 특징을 선택적으로 분석합니다. 점수는 진위 증명이 아닙니다.",
  fr:"Vérifiez la provenance C2PA et les indicateurs IA d’une image. Les scores ne prouvent pas son authenticité.",
  de:"Prüfe die C2PA-Herkunft und optional KI-Merkmale eines Bildes. Scores belegen keine Echtheit.",
  es:"Comprueba la procedencia C2PA y los indicios de IA de una imagen. La puntuación no prueba autenticidad.",
  pt:"Verifique a procedência C2PA e sinais de IA numa imagem. A pontuação não prova autenticidade.",
  ar:"تحقق من مصدر صورة عبر C2PA، وحلل مؤشرات الذكاء الاصطناعي اختياريًا؛ النتائج لا تثبت الأصالة."
 },
 "ai-video-audio-check":{
  zh:"核验视频或音频的 C2PA 来源签名；视频仅抽取 3 帧，语音仅分析开头最多 12 秒。",
  en:"Check C2PA provenance for video or audio; optional analysis samples 3 video frames or up to 12 seconds of speech.",
  ja:"動画・音声のC2PA署名を確認します。動画は3フレーム、音声は冒頭最大12秒のみ任意分析します。",
  ko:"동영상·오디오의 C2PA 서명을 확인합니다. 영상은 3프레임, 음성은 첫 12초까지만 분석합니다.",
  fr:"Vérifiez la provenance C2PA des vidéos et sons ; l’analyse évalue 3 images ou 12 secondes de voix au maximum.",
  de:"Prüfe die C2PA-Herkunft von Video/Audio; optional 3 Bilder oder höchstens 12 Sekunden Sprache.",
  es:"Verifica C2PA en vídeo y audio; el análisis opcional utiliza 3 fotogramas o hasta 12 segundos de voz.",
  pt:"Verifique C2PA em vídeo e áudio; a análise opcional usa 3 quadros ou até 12 segundos de voz.",
  ar:"تحقق من مصدر الفيديو أو الصوت عبر C2PA؛ يحلل الاختبار اختياريًا 3 إطارات أو أول 12 ثانية من الكلام."
 },
} satisfies Record<string,Record<LingxiLang,string>>;
export function toolIntro(lang:LingxiLang,slug:string){return TOOL_INTROS[slug as keyof typeof TOOL_INTROS]?.[lang];}
