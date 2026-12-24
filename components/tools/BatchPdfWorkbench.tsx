"use client";

import {useEffect,useMemo,useState} from "react";
import {clearPdfMetadata} from "@/lib/tools/shared/pdf-metadata";
import {degrees,PDFDocument,rgb} from "pdf-lib";
import FileDropzone from "@/components/tools/FileDropzone";
import {preparePdfLabel} from "@/lib/tools/shared/pdf-label";
import PaidActionButton from "@/components/tools/PaidActionButton";
import {TOOL_PASS_ENFORCED} from "@/lib/tools/commerce/tool-start-client";
import {isFreeLocalAcceptanceTool} from "@/lib/tools/commerce/free-acceptance";
import ResultPanel from "@/components/tools/ResultPanel";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import type {ToolResultFile} from "@/lib/tools/types";

type Rotation=0|90|180|270;
type CompressPreset="balanced"|"small"|"high";
type Settings={
  removeMetadata:boolean;rotation:Rotation;watermark:string;watermarkOpacity:number;
  pageNumbers:boolean;flattenForms:boolean;mergeOutput:boolean;
  compress:boolean;compressPreset:CompressPreset;
  encrypt:boolean;split:boolean;splitEvery:number;
  toImages:boolean;imageFormat:"jpg"|"png";imageScale:number;
};
const DEFAULT_SETTINGS:Settings={
  removeMetadata:true,rotation:0,watermark:"",watermarkOpacity:.16,
  pageNumbers:false,flattenForms:false,mergeOutput:false,
  compress:false,compressPreset:"balanced",
  encrypt:false,split:false,splitEvery:1,
  toImages:false,imageFormat:"jpg",imageScale:2,
};
type FlowPreset={name:string;settings:Settings};
const PRESET_KEY="lingxi-batch-pdf-presets-v1";

type Copy={
  quota:string;batch:string;limit:string;removeMeta:string;rotate:string;noRotate:string;
  watermark:string;watermarkPh:string;watermarkPresets:string[];opacity:string;pageNumbers:string;
  flatten:string;merge:string;compress:string;compressNote:string;compressBalanced:string;compressSmall:string;compressHigh:string;
  encrypt:string;encryptNote:string;password:string;confirmPassword:string;passwordMismatch:string;passwordRequired:string;
  split:string;splitEvery:string;splitNote:string;toImages:string;imageNote:string;
  presets:string;presetNamePh:string;savePreset:string;sharePreset:string;copied:string;deletePreset:string;presetSaved:string;presetNote:string;
  chooseOne:string;selected:string;run:(n:number)=>string;processing:string;done:string;doneMerge:string;
  tooLarge:string;tooManyOutputs:string;failedFiles:string;
  stepRemove:string;stepRotate:(n:number)=>string;stepWatermark:string;stepPage:string;stepFlatten:string;stepMerge:string;
  stepCompress:string;stepEncrypt:string;stepSplit:string;stepImages:string;
};
const T:Record<LingxiLang,Copy>={
zh:{quota:"每天免费处理 1 次，整批（最多 20 个 PDF）只算 1 次；管理员每天 10 次。用完后开通全场工具包更划算：7 天 ¥29、30 天 ¥99，100+ 工具随便用。文件只在你的浏览器里处理，不上传。",batch:"这一批",limit:"最多 20 个 PDF，总大小最多 400 MB。",removeMeta:"清除标题、作者、关键词等文件信息",rotate:"全部页面旋转",noRotate:"不旋转",watermark:"文字水印",watermarkPh:"例如：内部资料",watermarkPresets:["保密","草稿","样本","仅供内部使用","内部资料"],opacity:"透明度",pageNumbers:"给每个 PDF 添加页码",flatten:"固定表单内容，避免不同软件显示不一致",merge:"处理完成后合并为一个 PDF",compress:"批量压缩（减小文件体积）",compressNote:"压缩会把页面转成图片，文字将不能再选中复制；压不小时自动保留原文件。",compressBalanced:"均衡（推荐）",compressSmall:"体积优先",compressHigh:"清晰优先",encrypt:"批量加密（AES-256）",encryptNote:"整批用同一个打开密码。请妥善保存，忘记密码无法找回。密码不会存进流程预设或分享链接。",password:"打开密码",confirmPassword:"再次输入打开密码",passwordMismatch:"两次输入的密码不一致。",passwordRequired:"已选择加密，请先设置打开密码。",split:"批量拆分",splitEvery:"每几页拆成一个文件",splitNote:"1 = 每页一个文件。拆分后不能再合并为一个。",toImages:"批量转图片",imageNote:"每页生成一张图片，可打包 ZIP 下载。转图片后不能再合并或加密。",presets:"我的流程预设",presetNamePh:"给这个流程起个名字，如：合同归档",savePreset:"保存当前流程",sharePreset:"复制分享链接",copied:"链接已复制",deletePreset:"删除",presetSaved:"已保存到本机，下次打开自动可用。",presetNote:"预设只保存在这台设备的浏览器里；分享链接只包含动作设置，不含文件和密码。",chooseOne:"至少选择一项要做的事。",selected:"这次要做",run:n=>`处理这 ${n} 个 PDF`,processing:"正在处理…",done:"处理完成，可直接下载。",doneMerge:"处理完成，已合并为一个 PDF。",tooLarge:"这一批超过 400 MB，请拆成两批。",tooManyOutputs:"拆分/转图片后文件太多（超过 500 个），请减少文件或调大每份页数。",failedFiles:"这些文件没能处理，已跳过：",stepRemove:"清除文件信息",stepRotate:n=>`旋转 ${n}°`,stepWatermark:"添加水印",stepPage:"添加页码",stepFlatten:"固定表单内容",stepMerge:"合并为一个 PDF",stepCompress:"批量压缩",stepEncrypt:"批量加密",stepSplit:"批量拆分",stepImages:"批量转图片"},
en:{quota:"One free batch a day — up to 20 PDFs count as a single use (admins: 10 a day). After that, the all-tools pass is better value: ¥29 for 7 days or ¥99 for 30 days, 100+ tools included. Files are processed only in your browser, never uploaded.",batch:"This batch",limit:"Up to 20 PDFs and 400 MB total.",removeMeta:"Remove title, author, keywords and common file details",rotate:"Rotate every page",noRotate:"No rotation",watermark:"Text watermark",watermarkPh:"Example: Internal",watermarkPresets:["Confidential","Draft","Sample","Internal only","Internal"],opacity:"Opacity",pageNumbers:"Add page numbers to each PDF",flatten:"Fix form fields into the PDF for consistent display",merge:"Merge into one PDF after processing",compress:"Compress all (smaller files)",compressNote:"Compression turns pages into images, so text can no longer be selected; if a file does not get smaller, the original is kept.",compressBalanced:"Balanced (recommended)",compressSmall:"Smallest size",compressHigh:"Best quality",encrypt:"Encrypt all (AES-256)",encryptNote:"The whole batch shares one open password. Keep it safe — it cannot be recovered. Passwords are never stored in presets or share links.",password:"Open password",confirmPassword:"Confirm open password",passwordMismatch:"The two passwords do not match.",passwordRequired:"Encryption is on — set an open password first.",split:"Split all",splitEvery:"Pages per output file",splitNote:"1 = one file per page. Splitting cannot be combined with merging.",toImages:"Convert all to images",imageNote:"One image per page, downloadable as a ZIP. Images cannot be merged or encrypted.",presets:"My workflow presets",presetNamePh:"Name this workflow, e.g. Contract archive",savePreset:"Save current workflow",sharePreset:"Copy share link",copied:"Link copied",deletePreset:"Delete",presetSaved:"Saved on this device for next time.",presetNote:"Presets live only in this browser. Share links contain settings only — no files, no password.",chooseOne:"Choose at least one change.",selected:"This time",run:n=>`Process ${n} PDF${n===1?"":"s"}`,processing:"Processing…",done:"Done. Your files are ready.",doneMerge:"Done. The PDFs were merged into one file.",tooLarge:"This batch is over 400 MB. Split it into two batches.",tooManyOutputs:"That would create over 500 files. Use fewer PDFs or more pages per file.",failedFiles:"These files could not be processed and were skipped: ",stepRemove:"Remove file details",stepRotate:n=>`Rotate ${n}°`,stepWatermark:"Add watermark",stepPage:"Add page numbers",stepFlatten:"Fix form fields",stepMerge:"Merge into one PDF",stepCompress:"Compress all",stepEncrypt:"Encrypt all",stepSplit:"Split all",stepImages:"Convert to images"},
ja:{quota:"毎日1バッチ無料（最大20個で1回分、管理者は1日10回）。以降は全ツールパスがお得：7日¥29／30日¥99で100以上のツールが使い放題。ファイルはブラウザ内だけで処理され、アップロードされません。",batch:"このバッチ",limit:"最大20個、合計400MBまで。",removeMeta:"タイトル・作成者・キーワードなどの情報を削除",rotate:"全ページを回転",noRotate:"回転しない",watermark:"文字透かし",watermarkPh:"例：社内資料",watermarkPresets:["機密","下書き","サンプル","社内限定","社内資料"],opacity:"透明度",pageNumbers:"各PDFにページ番号を追加",flatten:"フォーム内容を固定して表示差を減らす",merge:"処理後に1つのPDFへ結合",compress:"一括圧縮（容量削減）",compressNote:"圧縮するとページが画像化され、文字は選択できなくなります。小さくならない場合は元ファイルを保持します。",compressBalanced:"バランス（推奨）",compressSmall:"容量優先",compressHigh:"画質優先",encrypt:"一括暗号化（AES-256）",encryptNote:"全体で同じ開くパスワードを使います。忘れると復旧できません。パスワードはプリセットや共有リンクに保存されません。",password:"開くパスワード",confirmPassword:"開くパスワードを再入力",passwordMismatch:"パスワードが一致しません。",passwordRequired:"暗号化がオンです。先にパスワードを設定してください。",split:"一括分割",splitEvery:"1ファイルあたりのページ数",splitNote:"1＝1ページ1ファイル。分割と結合は併用できません。",toImages:"一括で画像に変換",imageNote:"1ページ1画像、ZIPで保存できます。画像は結合・暗号化できません。",presets:"ワークフローのプリセット",presetNamePh:"名前を付ける（例：契約アーカイブ）",savePreset:"現在の手順を保存",sharePreset:"共有リンクをコピー",copied:"コピーしました",deletePreset:"削除",presetSaved:"この端末に保存しました。",presetNote:"プリセットはこのブラウザ内のみ。共有リンクには設定だけが含まれ、ファイルやパスワードは含まれません。",chooseOne:"少なくとも1つ選んでください。",selected:"今回の内容",run:n=>`${n}個のPDFを処理`,processing:"処理中…",done:"完了しました。ダウンロードできます。",doneMerge:"完了し、1つのPDFに結合しました。",tooLarge:"400MBを超えています。2回に分けてください。",tooManyOutputs:"500ファイルを超えます。ファイル数を減らすか、1ファイルのページ数を増やしてください。",failedFiles:"処理できずスキップしたファイル：",stepRemove:"ファイル情報を削除",stepRotate:n=>`${n}°回転`,stepWatermark:"透かしを追加",stepPage:"ページ番号を追加",stepFlatten:"フォームを固定",stepMerge:"1つのPDFに結合",stepCompress:"一括圧縮",stepEncrypt:"一括暗号化",stepSplit:"一括分割",stepImages:"画像に変換"},
ko:{quota:"매일 1묶음 무료(최대 20개가 1회, 관리자는 하루 10회). 이후에는 전체 도구 패스가 유리합니다: 7일 ¥29, 30일 ¥99, 100개 이상 도구 무제한. 파일은 브라우저 안에서만 처리되며 업로드되지 않습니다.",batch:"이번 묶음",limit:"최대 20개 PDF, 총 400MB.",removeMeta:"제목·작성자·키워드 등 파일 정보 삭제",rotate:"모든 페이지 회전",noRotate:"회전 안 함",watermark:"텍스트 워터마크",watermarkPh:"예: 내부 자료",watermarkPresets:["기밀","초안","샘플","내부 전용","내부 자료"],opacity:"투명도",pageNumbers:"각 PDF에 페이지 번호 추가",flatten:"양식 내용을 고정해 표시 차이 줄이기",merge:"처리 후 PDF 하나로 합치기",compress:"일괄 압축(용량 줄이기)",compressNote:"압축하면 페이지가 이미지로 바뀌어 텍스트를 선택할 수 없습니다. 작아지지 않으면 원본을 유지합니다.",compressBalanced:"균형(추천)",compressSmall:"용량 우선",compressHigh:"화질 우선",encrypt:"일괄 암호화(AES-256)",encryptNote:"전체 묶음이 같은 열기 비밀번호를 사용합니다. 잊으면 복구할 수 없습니다. 비밀번호는 프리셋이나 공유 링크에 저장되지 않습니다.",password:"열기 비밀번호",confirmPassword:"열기 비밀번호 확인",passwordMismatch:"비밀번호가 일치하지 않습니다.",passwordRequired:"암호화가 켜져 있습니다. 먼저 비밀번호를 설정하세요.",split:"일괄 분할",splitEvery:"파일당 페이지 수",splitNote:"1 = 페이지마다 파일 하나. 분할과 합치기는 함께 쓸 수 없습니다.",toImages:"일괄 이미지 변환",imageNote:"페이지마다 이미지 하나, ZIP으로 받을 수 있습니다. 이미지는 합치기·암호화가 안 됩니다.",presets:"내 작업 프리셋",presetNamePh:"작업 이름(예: 계약 보관)",savePreset:"현재 작업 저장",sharePreset:"공유 링크 복사",copied:"복사됨",deletePreset:"삭제",presetSaved:"이 기기에 저장했습니다.",presetNote:"프리셋은 이 브라우저에만 저장됩니다. 공유 링크에는 설정만 들어가며 파일과 비밀번호는 없습니다.",chooseOne:"한 가지 이상 선택하세요.",selected:"이번에 할 일",run:n=>`PDF ${n}개 처리`,processing:"처리 중…",done:"완료되었습니다. 다운로드할 수 있습니다.",doneMerge:"완료되어 하나의 PDF로 합쳤습니다.",tooLarge:"400MB를 초과했습니다. 두 묶음으로 나눠 주세요.",tooManyOutputs:"500개를 초과합니다. 파일 수를 줄이거나 파일당 페이지 수를 늘리세요.",failedFiles:"처리하지 못해 건너뛴 파일: ",stepRemove:"파일 정보 삭제",stepRotate:n=>`${n}° 회전`,stepWatermark:"워터마크 추가",stepPage:"페이지 번호 추가",stepFlatten:"양식 고정",stepMerge:"PDF 하나로 합치기",stepCompress:"일괄 압축",stepEncrypt:"일괄 암호화",stepSplit:"일괄 분할",stepImages:"이미지로 변환"},
fr:{quota:"Un lot gratuit par jour — jusqu’à 20 PDF comptent pour une utilisation (admin : 10 par jour). Ensuite, le pass tous outils est plus rentable : ¥29 / 7 jours ou ¥99 / 30 jours, 100+ outils. Les fichiers restent dans votre navigateur, sans envoi.",batch:"Ce lot",limit:"Jusqu’à 20 PDF et 400 Mo au total.",removeMeta:"Supprimer titre, auteur, mots-clés et informations courantes",rotate:"Faire pivoter toutes les pages",noRotate:"Aucune rotation",watermark:"Filigrane texte",watermarkPh:"Ex. : Interne",watermarkPresets:["Confidentiel","Brouillon","Échantillon","Usage interne","Interne"],opacity:"Opacité",pageNumbers:"Ajouter les numéros de page à chaque PDF",flatten:"Figer les champs de formulaire pour un affichage stable",merge:"Fusionner en un seul PDF après traitement",compress:"Compresser tout (fichiers plus légers)",compressNote:"La compression transforme les pages en images : le texte ne sera plus sélectionnable. Si le fichier ne diminue pas, l’original est conservé.",compressBalanced:"Équilibré (recommandé)",compressSmall:"Taille minimale",compressHigh:"Meilleure qualité",encrypt:"Chiffrer tout (AES-256)",encryptNote:"Tout le lot partage un mot de passe d’ouverture. Conservez-le : il est irrécupérable. Il n’est jamais stocké dans les préréglages ni les liens partagés.",password:"Mot de passe d’ouverture",confirmPassword:"Confirmer le mot de passe",passwordMismatch:"Les mots de passe ne correspondent pas.",passwordRequired:"Le chiffrement est activé : définissez d’abord un mot de passe.",split:"Diviser tout",splitEvery:"Pages par fichier",splitNote:"1 = un fichier par page. Division et fusion sont incompatibles.",toImages:"Tout convertir en images",imageNote:"Une image par page, téléchargeable en ZIP. Les images ne peuvent être ni fusionnées ni chiffrées.",presets:"Mes préréglages de flux",presetNamePh:"Nom du flux, ex. Archive contrats",savePreset:"Enregistrer ce flux",sharePreset:"Copier le lien de partage",copied:"Lien copié",deletePreset:"Supprimer",presetSaved:"Enregistré sur cet appareil.",presetNote:"Les préréglages restent dans ce navigateur. Le lien partagé ne contient que les réglages, ni fichiers ni mot de passe.",chooseOne:"Choisissez au moins une action.",selected:"À faire",run:n=>`Traiter ${n} PDF`,processing:"Traitement…",done:"Terminé. Les fichiers sont prêts.",doneMerge:"Terminé. Les PDF ont été fusionnés.",tooLarge:"Ce lot dépasse 400 Mo. Divisez-le en deux.",tooManyOutputs:"Plus de 500 fichiers seraient créés. Réduisez le nombre de PDF ou augmentez les pages par fichier.",failedFiles:"Fichiers ignorés car non traités : ",stepRemove:"Supprimer les informations",stepRotate:n=>`Rotation ${n}°`,stepWatermark:"Ajouter un filigrane",stepPage:"Ajouter les numéros",stepFlatten:"Figer les formulaires",stepMerge:"Fusionner en un PDF",stepCompress:"Compresser tout",stepEncrypt:"Chiffrer tout",stepSplit:"Diviser tout",stepImages:"Convertir en images"},
de:{quota:"Ein Stapel pro Tag kostenlos – bis zu 20 PDFs zählen als eine Nutzung (Admin: 10 pro Tag). Danach lohnt sich der Alles-Pass: ¥29 / 7 Tage oder ¥99 / 30 Tage, über 100 Tools. Dateien bleiben im Browser und werden nicht hochgeladen.",batch:"Dieser Stapel",limit:"Bis zu 20 PDFs und insgesamt 400 MB.",removeMeta:"Titel, Autor, Schlüsselwörter und Dateiinformationen entfernen",rotate:"Alle Seiten drehen",noRotate:"Nicht drehen",watermark:"Text-Wasserzeichen",watermarkPh:"z. B. Intern",watermarkPresets:["Vertraulich","Entwurf","Muster","Nur intern","Intern"],opacity:"Deckkraft",pageNumbers:"Seitennummern zu jedem PDF hinzufügen",flatten:"Formularfelder festschreiben",merge:"Nach der Verarbeitung zu einer PDF zusammenführen",compress:"Alle komprimieren (kleinere Dateien)",compressNote:"Komprimieren wandelt Seiten in Bilder um; Text ist dann nicht mehr markierbar. Wird eine Datei nicht kleiner, bleibt das Original.",compressBalanced:"Ausgewogen (empfohlen)",compressSmall:"Kleinste Größe",compressHigh:"Beste Qualität",encrypt:"Alle verschlüsseln (AES-256)",encryptNote:"Der ganze Stapel nutzt ein Öffnungspasswort. Gut aufbewahren – es ist nicht wiederherstellbar. Passwörter landen nie in Vorlagen oder Links.",password:"Öffnungspasswort",confirmPassword:"Öffnungspasswort bestätigen",passwordMismatch:"Die Passwörter stimmen nicht überein.",passwordRequired:"Verschlüsselung ist an – zuerst ein Passwort setzen.",split:"Alle aufteilen",splitEvery:"Seiten pro Datei",splitNote:"1 = eine Datei pro Seite. Aufteilen und Zusammenführen schließen sich aus.",toImages:"Alle in Bilder umwandeln",imageNote:"Ein Bild pro Seite, als ZIP ladbar. Bilder können nicht zusammengeführt oder verschlüsselt werden.",presets:"Meine Ablauf-Vorlagen",presetNamePh:"Name, z. B. Vertragsarchiv",savePreset:"Aktuellen Ablauf speichern",sharePreset:"Teilen-Link kopieren",copied:"Link kopiert",deletePreset:"Löschen",presetSaved:"Auf diesem Gerät gespeichert.",presetNote:"Vorlagen bleiben in diesem Browser. Teilen-Links enthalten nur Einstellungen, keine Dateien und kein Passwort.",chooseOne:"Mindestens eine Änderung auswählen.",selected:"Diesmal",run:n=>`${n} PDFs verarbeiten`,processing:"Wird verarbeitet…",done:"Fertig. Die Dateien können heruntergeladen werden.",doneMerge:"Fertig. Die PDFs wurden zusammengeführt.",tooLarge:"Mehr als 400 MB. Bitte in zwei Stapel teilen.",tooManyOutputs:"Über 500 Dateien würden entstehen. Weniger PDFs oder mehr Seiten pro Datei wählen.",failedFiles:"Übersprungene Dateien: ",stepRemove:"Dateiinformationen entfernen",stepRotate:n=>`${n}° drehen`,stepWatermark:"Wasserzeichen hinzufügen",stepPage:"Seitennummern hinzufügen",stepFlatten:"Formulare festschreiben",stepMerge:"Zu einer PDF zusammenführen",stepCompress:"Alle komprimieren",stepEncrypt:"Alle verschlüsseln",stepSplit:"Alle aufteilen",stepImages:"In Bilder umwandeln"},
es:{quota:"Un lote gratis al día: hasta 20 PDF cuentan como un uso (admin: 10 al día). Después, el pase de todas las herramientas sale mejor: ¥29 / 7 días o ¥99 / 30 días, más de 100 herramientas. Los archivos se procesan solo en tu navegador, sin subirse.",batch:"Este lote",limit:"Hasta 20 PDF y 400 MB en total.",removeMeta:"Eliminar título, autor, palabras clave y datos comunes",rotate:"Girar todas las páginas",noRotate:"Sin giro",watermark:"Marca de agua de texto",watermarkPh:"Ej.: Interno",watermarkPresets:["Confidencial","Borrador","Muestra","Solo interno","Interno"],opacity:"Opacidad",pageNumbers:"Añadir números de página a cada PDF",flatten:"Fijar los campos de formulario para una visualización estable",merge:"Unir en un solo PDF al terminar",compress:"Comprimir todo (archivos más pequeños)",compressNote:"Al comprimir, las páginas se vuelven imágenes y el texto ya no se puede seleccionar. Si un archivo no se reduce, se conserva el original.",compressBalanced:"Equilibrado (recomendado)",compressSmall:"Tamaño mínimo",compressHigh:"Mejor calidad",encrypt:"Cifrar todo (AES-256)",encryptNote:"Todo el lote comparte una contraseña de apertura. Guárdala bien: no se puede recuperar. Nunca se guarda en ajustes ni enlaces.",password:"Contraseña de apertura",confirmPassword:"Confirmar contraseña",passwordMismatch:"Las contraseñas no coinciden.",passwordRequired:"El cifrado está activado: define primero una contraseña.",split:"Dividir todo",splitEvery:"Páginas por archivo",splitNote:"1 = un archivo por página. Dividir y unir no se pueden combinar.",toImages:"Convertir todo a imágenes",imageNote:"Una imagen por página, descargable en ZIP. Las imágenes no se pueden unir ni cifrar.",presets:"Mis flujos guardados",presetNamePh:"Nombre del flujo, ej. Archivo de contratos",savePreset:"Guardar este flujo",sharePreset:"Copiar enlace para compartir",copied:"Enlace copiado",deletePreset:"Eliminar",presetSaved:"Guardado en este dispositivo.",presetNote:"Los flujos viven solo en este navegador. El enlace solo contiene ajustes, sin archivos ni contraseña.",chooseOne:"Elige al menos un cambio.",selected:"Esta vez",run:n=>`Procesar ${n} PDF`,processing:"Procesando…",done:"Listo. Los archivos están preparados.",doneMerge:"Listo. Los PDF se unieron en un archivo.",tooLarge:"Este lote supera 400 MB. Divídelo en dos.",tooManyOutputs:"Se crearían más de 500 archivos. Usa menos PDF o más páginas por archivo.",failedFiles:"Archivos omitidos por no poder procesarse: ",stepRemove:"Eliminar datos del archivo",stepRotate:n=>`Girar ${n}°`,stepWatermark:"Añadir marca de agua",stepPage:"Añadir números",stepFlatten:"Fijar formularios",stepMerge:"Unir en un PDF",stepCompress:"Comprimir todo",stepEncrypt:"Cifrar todo",stepSplit:"Dividir todo",stepImages:"Convertir a imágenes"},
pt:{quota:"Um lote grátis por dia — até 20 PDFs contam como um uso (admin: 10 por dia). Depois, o passe de todas as ferramentas compensa mais: ¥29 / 7 dias ou ¥99 / 30 dias, mais de 100 ferramentas. Os ficheiros ficam no navegador, sem envio.",batch:"Este lote",limit:"Até 20 PDFs e 400 MB no total.",removeMeta:"Remover título, autor, palavras-chave e dados comuns",rotate:"Rodar todas as páginas",noRotate:"Sem rotação",watermark:"Marca d’água de texto",watermarkPh:"Ex.: Interno",watermarkPresets:["Confidencial","Rascunho","Amostra","Só interno","Interno"],opacity:"Opacidade",pageNumbers:"Adicionar números de página a cada PDF",flatten:"Fixar campos de formulário para exibição consistente",merge:"Juntar num único PDF após o processamento",compress:"Comprimir tudo (ficheiros menores)",compressNote:"Comprimir transforma páginas em imagens e o texto deixa de ser selecionável. Se um ficheiro não diminuir, o original é mantido.",compressBalanced:"Equilibrado (recomendado)",compressSmall:"Menor tamanho",compressHigh:"Melhor qualidade",encrypt:"Encriptar tudo (AES-256)",encryptNote:"Todo o lote partilha uma palavra-passe de abertura. Guarde-a bem: não pode ser recuperada. Nunca é guardada em predefinições ou ligações.",password:"Palavra-passe de abertura",confirmPassword:"Confirmar palavra-passe",passwordMismatch:"As palavras-passe não coincidem.",passwordRequired:"A encriptação está ativa: defina primeiro uma palavra-passe.",split:"Dividir tudo",splitEvery:"Páginas por ficheiro",splitNote:"1 = um ficheiro por página. Dividir e juntar não combinam.",toImages:"Converter tudo em imagens",imageNote:"Uma imagem por página, descarregável em ZIP. Imagens não podem ser juntas nem encriptadas.",presets:"Os meus fluxos guardados",presetNamePh:"Nome do fluxo, ex. Arquivo de contratos",savePreset:"Guardar este fluxo",sharePreset:"Copiar ligação de partilha",copied:"Ligação copiada",deletePreset:"Eliminar",presetSaved:"Guardado neste dispositivo.",presetNote:"Os fluxos ficam só neste navegador. A ligação contém apenas definições, sem ficheiros nem palavra-passe.",chooseOne:"Escolha pelo menos uma alteração.",selected:"Desta vez",run:n=>`Processar ${n} PDFs`,processing:"A processar…",done:"Concluído. Os ficheiros estão prontos.",doneMerge:"Concluído. Os PDFs foram reunidos num ficheiro.",tooLarge:"Este lote ultrapassa 400 MB. Divida em dois.",tooManyOutputs:"Seriam criados mais de 500 ficheiros. Use menos PDFs ou mais páginas por ficheiro.",failedFiles:"Ficheiros ignorados por não poderem ser processados: ",stepRemove:"Remover dados do ficheiro",stepRotate:n=>`Rodar ${n}°`,stepWatermark:"Adicionar marca d’água",stepPage:"Adicionar números",stepFlatten:"Fixar formulários",stepMerge:"Juntar num PDF",stepCompress:"Comprimir tudo",stepEncrypt:"Encriptar tudo",stepSplit:"Dividir tudo",stepImages:"Converter em imagens"},
ar:{quota:"دفعة مجانية واحدة يومياً — حتى 20 ملف PDF تُحسب استخداماً واحداً (للمدير 10 يومياً). بعدها تصبح باقة كل الأدوات أوفر: ¥29 لسبعة أيام أو ¥99 لثلاثين يوماً، أكثر من 100 أداة. تُعالج الملفات في متصفحك فقط ولا تُرفع.",batch:"هذه الدفعة",limit:"حتى 20 ملف PDF وبإجمالي 400MB.",removeMeta:"إزالة العنوان والمؤلف والكلمات المفتاحية ومعلومات الملف الشائعة",rotate:"تدوير جميع الصفحات",noRotate:"بدون تدوير",watermark:"علامة مائية نصية",watermarkPh:"مثال: داخلي",watermarkPresets:["سري","مسودة","عيّنة","للاستخدام الداخلي","داخلي"],opacity:"الشفافية",pageNumbers:"إضافة أرقام الصفحات لكل PDF",flatten:"تثبيت حقول النماذج لضمان عرض متناسق",merge:"دمج الملفات في PDF واحد بعد المعالجة",compress:"ضغط الكل (ملفات أصغر)",compressNote:"الضغط يحوّل الصفحات إلى صور فلا يعود النص قابلاً للتحديد. إن لم يصغر الملف يُحتفظ بالأصل.",compressBalanced:"متوازن (موصى به)",compressSmall:"أصغر حجم",compressHigh:"أفضل جودة",encrypt:"تشفير الكل (AES-256)",encryptNote:"الدفعة كلها بكلمة مرور فتح واحدة. احفظها جيداً فلا يمكن استرجاعها. لا تُحفظ أبداً في الإعدادات أو روابط المشاركة.",password:"كلمة مرور الفتح",confirmPassword:"تأكيد كلمة المرور",passwordMismatch:"كلمتا المرور غير متطابقتين.",passwordRequired:"التشفير مفعّل: عيّن كلمة مرور أولاً.",split:"تقسيم الكل",splitEvery:"عدد الصفحات في كل ملف",splitNote:"1 = ملف لكل صفحة. لا يجتمع التقسيم مع الدمج.",toImages:"تحويل الكل إلى صور",imageNote:"صورة لكل صفحة، قابلة للتنزيل كملف ZIP. لا يمكن دمج الصور أو تشفيرها.",presets:"إعدادات سير العمل الخاصة بي",presetNamePh:"اسم سير العمل، مثل أرشيف العقود",savePreset:"حفظ سير العمل الحالي",sharePreset:"نسخ رابط المشاركة",copied:"تم نسخ الرابط",deletePreset:"حذف",presetSaved:"حُفظ على هذا الجهاز.",presetNote:"الإعدادات تبقى في هذا المتصفح فقط. رابط المشاركة يحتوي الإعدادات فقط، بلا ملفات أو كلمة مرور.",chooseOne:"اختر تغييراً واحداً على الأقل.",selected:"ما سيتم عمله",run:n=>`معالجة ${n} ملف PDF`,processing:"جارٍ المعالجة…",done:"اكتملت المعالجة والملفات جاهزة.",doneMerge:"اكتملت المعالجة وتم الدمج في ملف واحد.",tooLarge:"تتجاوز هذه الدفعة 400MB. قسّمها إلى دفعتين.",tooManyOutputs:"سينتج أكثر من 500 ملف. قلّل عدد الملفات أو زد صفحات كل ملف.",failedFiles:"ملفات تعذّرت معالجتها وتم تخطيها: ",stepRemove:"إزالة معلومات الملف",stepRotate:n=>`تدوير ${n}°`,stepWatermark:"إضافة علامة مائية",stepPage:"إضافة أرقام الصفحات",stepFlatten:"تثبيت النماذج",stepMerge:"دمج في PDF واحد",stepCompress:"ضغط الكل",stepEncrypt:"تشفير الكل",stepSplit:"تقسيم الكل",stepImages:"تحويل إلى صور"},
};

function cloneBytes(bytes:Uint8Array){const copy=new Uint8Array(bytes.byteLength);copy.set(bytes);return copy}
function asResult(name:string,bytes:Uint8Array,mime:string):ToolResultFile{const copy=cloneBytes(bytes);const blob=new Blob([copy.buffer],{type:mime});return{name,blob,mime,size:blob.size}}
function sanitizeSettings(raw:unknown):Settings{
  const s=(raw&&typeof raw==="object")?raw as Partial<Settings>:{};
  const merged={...DEFAULT_SETTINGS,...s};
  merged.rotation=([0,90,180,270].includes(merged.rotation)?merged.rotation:0) as Rotation;
  merged.watermark=typeof merged.watermark==="string"?merged.watermark.slice(0,80):"";
  merged.watermarkOpacity=Math.min(.5,Math.max(.06,Number(merged.watermarkOpacity)||.16));
  merged.splitEvery=Math.min(100,Math.max(1,Math.floor(Number(merged.splitEvery)||1)));
  merged.imageScale=[1.5,2,3].includes(merged.imageScale)?merged.imageScale:2;
  if(merged.toImages){merged.mergeOutput=false;merged.encrypt=false}
  if(merged.split)merged.mergeOutput=false;
  return merged;
}
function encodeShare(settings:Settings):string{
  const bytes=new TextEncoder().encode(JSON.stringify(settings));
  let binary="";bytes.forEach(b=>{binary+=String.fromCharCode(b)});
  return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
function decodeShare(value:string):Settings|null{
  try{
    const binary=atob(value.replace(/-/g,"+").replace(/_/g,"/"));
    const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
    return sanitizeSettings(JSON.parse(new TextDecoder().decode(bytes)));
  }catch{return null}
}

const PROCESS_AUTHORIZED_INPUT=TOOL_PASS_ENFORCED||isFreeLocalAcceptanceTool("batch-pdf");

export default function BatchPdfWorkbench(){
  const{lang}=useLingxiLang();const t=T[lang];
  const[files,setFiles]=useState<File[]>([]);
  const[settings,setSettings]=useState<Settings>(DEFAULT_SETTINGS);
  const[password,setPassword]=useState("");const[confirmPassword,setConfirmPassword]=useState("");
  const[busy,setBusy]=useState(false);const[stage,setStage]=useState("");const[error,setError]=useState("");
  const[results,setResults]=useState<ToolResultFile[]>([]);
  const[presets,setPresets]=useState<FlowPreset[]>([]);
  const[presetName,setPresetName]=useState("");const[notice,setNotice]=useState("");

  const patch=(part:Partial<Settings>)=>{setSettings(prev=>sanitizeSettings({...prev,...part}));setResults([]);setError("");setStage("");setNotice("")};

  useEffect(()=>{
    try{
      const saved=JSON.parse(localStorage.getItem(PRESET_KEY)||"[]") as FlowPreset[];
      if(Array.isArray(saved))setPresets(saved.filter(p=>p&&typeof p.name==="string").map(p=>({name:p.name.slice(0,40),settings:sanitizeSettings(p.settings)})));
    }catch{/* ignore */}
    const shared=new URLSearchParams(window.location.search).get("flow");
    if(shared){const decoded=decodeShare(shared);if(decoded)setSettings(decoded)}
  },[]);

  function savePreset(){
    const name=presetName.trim().slice(0,40);if(!name)return;
    const next=[...presets.filter(p=>p.name!==name),{name,settings}].slice(-20);
    setPresets(next);setPresetName("");
    try{localStorage.setItem(PRESET_KEY,JSON.stringify(next))}catch{/* ignore */}
    setNotice(t.presetSaved);
  }
  function deletePreset(name:string){
    const next=presets.filter(p=>p.name!==name);setPresets(next);
    try{localStorage.setItem(PRESET_KEY,JSON.stringify(next))}catch{/* ignore */}
  }
  async function sharePreset(){
    const url=`${window.location.origin}${window.location.pathname}?flow=${encodeShare(settings)}`;
    try{await navigator.clipboard.writeText(url);setNotice(t.copied)}catch{setNotice(url)}
  }

  const fixFormFields=settings.flattenForms||settings.mergeOutput;
  const totalBytes=useMemo(()=>files.reduce((s,f)=>s+f.size,0),[files]);
  const actions=useMemo(()=>{const a:string[]=[];
    if(settings.removeMetadata)a.push(t.stepRemove);
    if(settings.rotation)a.push(t.stepRotate(settings.rotation));
    if(settings.watermark.trim())a.push(t.stepWatermark);
    if(settings.pageNumbers)a.push(t.stepPage);
    if(fixFormFields)a.push(t.stepFlatten);
    if(settings.compress)a.push(t.stepCompress);
    if(settings.split)a.push(t.stepSplit);
    if(settings.toImages)a.push(t.stepImages);
    if(settings.encrypt)a.push(t.stepEncrypt);
    if(settings.mergeOutput)a.push(t.stepMerge);
    return a;
  },[settings,fixFormFields,t]);
  const passwordOk=!settings.encrypt||(password.length>0&&password===confirmPassword);
  const valid=files.length>0&&files.length<=20&&totalBytes<=400*1024*1024&&actions.length>0&&passwordOk;

  async function transformOne(file:File,fileIndex:number){
    const doc=await PDFDocument.load(await file.arrayBuffer(),{ignoreEncryption:false,updateMetadata:false});
    const pages=doc.getPages();
    if(settings.removeMetadata)clearPdfMetadata(doc);
    if(settings.rotation)for(const page of pages)page.setRotation(degrees((page.getRotation().angle+settings.rotation)%360));
    if(fixFormFields)doc.getForm().flatten();
    if(fixFormFields&&doc.getForm().getFields().length)throw Error("PDF_FLATTEN_INCOMPLETE");
    if(settings.watermark.trim()||settings.pageNumbers){
      for(let i=0;i<pages.length;i++){
        setStage(`${fileIndex+1}/${files.length} · ${i+1}/${pages.length}`);
        const page=pages[i],{width,height}=page.getSize();
        if(settings.watermark.trim()){
          const text=Array.from(settings.watermark.trim()).slice(0,80).join("");
          const size=Math.max(18,Math.min(54,width/Math.max(10,Array.from(text).length*.75)));
          const label=await preparePdfLabel(doc,text,size,rgb(.45,.45,.45));
          label.draw(page,{x:Math.max(16,(width-label.width)/2),y:height/2,opacity:settings.watermarkOpacity,rotate:degrees(-28)});
        }
        if(settings.pageNumbers){
          const label=await preparePdfLabel(doc,`${i+1} / ${pages.length}`,10,rgb(.25,.25,.25));
          label.draw(page,{x:(width-label.width)/2,y:18,opacity:.8});
        }
      }
    }
    return doc;
  }

  async function maybeCompress(name:string,bytes:Uint8Array):Promise<Uint8Array>{
    if(!settings.compress)return bytes;
    const{rebuildCompressedPdf}=await import("@/lib/tools/shared/pdf-rebuild-compress");
    const file=new File([cloneBytes(bytes).buffer],name,{type:"application/pdf"});
    const blob=await rebuildCompressedPdf(file,settings.compressPreset,{onProgress:(page,total)=>setStage(`${name} · ${page}/${total}`)});
    const compressed=new Uint8Array(await blob.arrayBuffer());
    return compressed.byteLength<bytes.byteLength?compressed:bytes;
  }

  async function maybeEncrypt(bytes:Uint8Array):Promise<Uint8Array>{
    if(!settings.encrypt)return bytes;
    const{getQpdfRuntime}=await import("@/lib/tools/shared/qpdf-runtime");
    const runner=await getQpdfRuntime();
    // qpdf --bits=256 = AES-256 (PDF 2.0, R6), same as the protect tool.
    return runner.runOne({input:bytes,args:["--encrypt",`--user-password=${password}`,`--owner-password=${password}`,"--bits=256","--print=full","--modify=all","--extract=y","--","input.pdf","output.pdf"]});
  }

  async function run(){
    if(!valid)return;
    setBusy(true);setStage("");setError("");setResults([]);setNotice("");
    try{
      const transformed:Array<{name:string;doc:PDFDocument}>=[];const failed:string[]=[];
      for(let i=0;i<files.length;i++){
        setStage(`${i+1}/${files.length} · ${files[i].name}`);
        try{transformed.push({name:files[i].name,doc:await transformOne(files[i],i)})}
        catch{failed.push(files[i].name)}
      }
      if(!transformed.length)throw Error(failed.join(", "));
      const output:ToolResultFile[]=[];
      if(settings.toImages){
        const{openPdf,renderPdfPage,canvasToBlob}=await import("@/lib/tools/pdf-render-client");
        for(const item of transformed){
          const bytes=await item.doc.save({useObjectStreams:true});
          const pdf=await openPdf(new File([cloneBytes(bytes).buffer],item.name,{type:"application/pdf"}));
          try{
            for(let page=1;page<=pdf.numPages;page++){
              if(output.length>=500)throw Error("TOO_MANY_OUTPUTS");
              setStage(`${item.name} · ${page}/${pdf.numPages}`);
              const rendered=await renderPdfPage(pdf,page,settings.imageScale);
              try{
                const mime=settings.imageFormat==="png"?"image/png":"image/jpeg";
                const blob=await canvasToBlob(rendered.canvas,mime,.9);
                const base=item.name.replace(/\.pdf$/i,"");
                output.push({name:`${base}-p${String(page).padStart(3,"0")}.${settings.imageFormat}`,blob,mime,size:blob.size});
              }finally{rendered.canvas.width=1;rendered.canvas.height=1}
            }
          }finally{await pdf.destroy?.()}
        }
      }else if(settings.split){
        for(const item of transformed){
          const total=item.doc.getPageCount();const base=item.name.replace(/\.pdf$/i,"");
          for(let start=0;start<total;start+=settings.splitEvery){
            if(output.length>=500)throw Error("TOO_MANY_OUTPUTS");
            const part=await PDFDocument.create();
            const indices=Array.from({length:Math.min(settings.splitEvery,total-start)},(_,k)=>start+k);
            const copied=await part.copyPages(item.doc,indices);copied.forEach(p=>part.addPage(p));
            if(settings.removeMetadata)clearPdfMetadata(part);
            let bytes=await part.save({useObjectStreams:true});
            bytes=await maybeCompress(item.name,bytes);
            bytes=await maybeEncrypt(bytes);
            const label=settings.splitEvery===1?`p${String(start+1).padStart(3,"0")}`:`p${String(start+1).padStart(3,"0")}-${String(start+indices.length).padStart(3,"0")}`;
            output.push(asResult(`${base}-${label}.pdf`,bytes,"application/pdf"));
          }
        }
      }else if(settings.mergeOutput){
        const merged=await PDFDocument.create();
        for(const item of transformed){const copied=await merged.copyPages(item.doc,item.doc.getPageIndices());copied.forEach(p=>merged.addPage(p))}
        if(settings.removeMetadata)clearPdfMetadata(merged);
        let bytes=await merged.save({useObjectStreams:true});
        bytes=await maybeCompress("lingxifield-batch-merged.pdf",bytes);
        bytes=await maybeEncrypt(bytes);
        output.push(asResult("lingxifield-batch-merged.pdf",bytes,"application/pdf"));
      }else{
        for(const item of transformed){
          let bytes=await item.doc.save({useObjectStreams:true});
          bytes=await maybeCompress(item.name,bytes);
          bytes=await maybeEncrypt(bytes);
          output.push(asResult(item.name.replace(/\.pdf$/i,"")+"-batch.pdf",bytes,"application/pdf"));
        }
      }
      setResults(output);
      setStage(settings.mergeOutput?t.doneMerge:t.done);
      if(failed.length)setError(t.failedFiles+failed.join(", "));
    }catch(cause){
      setStage("");
      setError(cause instanceof Error&&cause.message==="TOO_MANY_OUTPUTS"?t.tooManyOutputs:(cause instanceof Error?cause.message:String(cause)));
      throw cause;
    }finally{setBusy(false)}
  }

  const card="rounded-xl border p-4 text-sm";
  return <div dir={lang==="ar"?"rtl":"ltr"} className="space-y-5">
    <p className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-4 text-sm leading-6">{t.quota}</p>
    <FileDropzone accept="application/pdf,.pdf" multiple append maxFiles={20} maxSizeMB={200} files={files} onChange={n=>{setFiles(n);setResults([]);setError("");setStage("")}} disabled={busy} kind="pdf"/>
    <div className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-4 text-sm">
      <div className="font-medium">{t.batch}</div>
      <div className="mt-1 text-[var(--lx-muted)]">{files.length} PDF · {(totalBytes/1024/1024).toFixed(1)} MB · {t.limit}</div>
      {totalBytes>400*1024*1024&&<p className="mt-2 text-[var(--lx-danger)]">{t.tooLarge}</p>}
    </div>
    <fieldset disabled={busy} className="grid gap-3 md:grid-cols-2">
      <label className={`flex items-center gap-3 ${card}`}><input type="checkbox" checked={settings.removeMetadata} onChange={e=>patch({removeMetadata:e.target.checked})}/>{t.removeMeta}</label>
      <label className={card}>{t.rotate}<select value={settings.rotation} onChange={e=>patch({rotation:Number(e.target.value) as Rotation})} className="ml-3 rounded-lg border bg-[var(--lx-panel)] px-3 py-2"><option value={0}>{t.noRotate}</option><option value={90}>90°</option><option value={180}>180°</option><option value={270}>270°</option></select></label>
      <div className={card}>{t.watermark}
        <div className="mt-2 flex flex-wrap gap-2">{t.watermarkPresets.map(word=><button key={word} type="button" onClick={()=>patch({watermark:settings.watermark===word?"":word})} className={`rounded-full border px-3 py-1 text-xs ${settings.watermark===word?"bg-[var(--lx-ink)] text-[var(--lx-bg)]":""}`}>{word}</button>)}</div>
        <input value={settings.watermark} onChange={e=>patch({watermark:e.target.value})} placeholder={t.watermarkPh} maxLength={80} className="mt-2 w-full rounded-lg border bg-[var(--lx-panel)] px-3 py-2"/>
        {settings.watermark.trim()&&<div className="mt-3">{t.opacity} {Math.round(settings.watermarkOpacity*100)}%<input type="range" min={.06} max={.5} step={.01} value={settings.watermarkOpacity} onChange={e=>patch({watermarkOpacity:Number(e.target.value)})} className="mt-2 w-full"/></div>}
      </div>
      <label className={`flex items-center gap-3 ${card}`}><input type="checkbox" checked={settings.pageNumbers} onChange={e=>patch({pageNumbers:e.target.checked})}/>{t.pageNumbers}</label>
      <label className={`flex items-center gap-3 ${card}`}><input type="checkbox" checked={fixFormFields} disabled={settings.mergeOutput} onChange={e=>patch({flattenForms:e.target.checked})}/>{t.flatten}</label>
      <div className={card}>
        <label className="flex items-center gap-3"><input type="checkbox" checked={settings.compress} onChange={e=>patch({compress:e.target.checked})}/>{t.compress}</label>
        {settings.compress&&<><select value={settings.compressPreset} onChange={e=>patch({compressPreset:e.target.value as CompressPreset})} className="mt-3 rounded-lg border bg-[var(--lx-panel)] px-3 py-2"><option value="balanced">{t.compressBalanced}</option><option value="small">{t.compressSmall}</option><option value="high">{t.compressHigh}</option></select><p className="mt-2 text-xs leading-5 text-[var(--lx-muted)]">{t.compressNote}</p></>}
      </div>
      <div className={card}>
        <label className="flex items-center gap-3"><input type="checkbox" checked={settings.split} onChange={e=>patch({split:e.target.checked,mergeOutput:e.target.checked?false:settings.mergeOutput})}/>{t.split}</label>
        {settings.split&&<><label className="mt-3 block">{t.splitEvery}<input type="number" min={1} max={100} value={settings.splitEvery} onChange={e=>patch({splitEvery:Number(e.target.value)})} className="ml-3 w-20 rounded-lg border bg-[var(--lx-panel)] px-3 py-2"/></label><p className="mt-2 text-xs leading-5 text-[var(--lx-muted)]">{t.splitNote}</p></>}
      </div>
      <div className={card}>
        <label className="flex items-center gap-3"><input type="checkbox" checked={settings.toImages} onChange={e=>patch({toImages:e.target.checked,mergeOutput:e.target.checked?false:settings.mergeOutput,encrypt:e.target.checked?false:settings.encrypt})}/>{t.toImages}</label>
        {settings.toImages&&<><div className="mt-3 flex gap-2"><select value={settings.imageFormat} onChange={e=>patch({imageFormat:e.target.value as "jpg"|"png"})} className="rounded-lg border bg-[var(--lx-panel)] px-3 py-2"><option value="jpg">JPG</option><option value="png">PNG</option></select><select value={settings.imageScale} onChange={e=>patch({imageScale:Number(e.target.value)})} className="rounded-lg border bg-[var(--lx-panel)] px-3 py-2"><option value={1.5}>150 DPI</option><option value={2}>200 DPI</option><option value={3}>300 DPI</option></select></div><p className="mt-2 text-xs leading-5 text-[var(--lx-muted)]">{t.imageNote}</p></>}
      </div>
      <div className={card}>
        <label className="flex items-center gap-3"><input type="checkbox" checked={settings.encrypt} disabled={settings.toImages} onChange={e=>patch({encrypt:e.target.checked})}/>{t.encrypt}</label>
        {settings.encrypt&&<><input type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder={t.password} className="mt-3 w-full rounded-lg border bg-[var(--lx-panel)] px-3 py-2"/><input type="password" autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder={t.confirmPassword} className="mt-2 w-full rounded-lg border bg-[var(--lx-panel)] px-3 py-2"/><p className="mt-2 text-xs leading-5 text-[var(--lx-muted)]">{t.encryptNote}</p>{password&&confirmPassword&&password!==confirmPassword&&<p className="mt-1 text-xs text-[var(--lx-danger)]">{t.passwordMismatch}</p>}{!password&&<p className="mt-1 text-xs text-[var(--lx-muted)]">{t.passwordRequired}</p>}</>}
      </div>
      <label className={`flex items-center gap-3 ${card}`}><input type="checkbox" checked={settings.mergeOutput} disabled={settings.split||settings.toImages} onChange={e=>patch({mergeOutput:e.target.checked})}/>{t.merge}</label>
    </fieldset>
    <div className="rounded-xl border p-4 text-sm">
      <div className="font-medium">{t.presets}</div>
      {presets.length>0&&<div className="mt-2 flex flex-wrap gap-2">{presets.map(p=><span key={p.name} className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs"><button type="button" onClick={()=>patch(p.settings)}>{p.name}</button><button type="button" aria-label={t.deletePreset} onClick={()=>deletePreset(p.name)} className="text-[var(--lx-muted)]">×</button></span>)}</div>}
      <div className="mt-3 flex flex-wrap gap-2">
        <input value={presetName} onChange={e=>setPresetName(e.target.value)} placeholder={t.presetNamePh} maxLength={40} className="min-w-56 flex-1 rounded-lg border bg-[var(--lx-panel)] px-3 py-2"/>
        <button type="button" disabled={!presetName.trim()} onClick={savePreset} className="rounded-lg border px-4 py-2 disabled:opacity-40">{t.savePreset}</button>
        <button type="button" onClick={()=>void sharePreset()} className="rounded-lg border px-4 py-2">{t.sharePreset}</button>
      </div>
      <p className="mt-2 text-xs leading-5 text-[var(--lx-muted)]">{t.presetNote}</p>
      {notice&&<p className="mt-1 break-all text-xs text-[var(--lx-muted)]">{notice}</p>}
    </div>
    <div className="rounded-xl border p-4 text-sm">
      <div className="font-medium">{t.selected}</div>
      {actions.length?<ul className="mt-2 space-y-1 text-[var(--lx-muted)]">{actions.map(a=><li key={a}>✓ {a}</li>)}</ul>:<p className="mt-2 text-[var(--lx-muted)]">{t.chooseOne}</p>}
    </div>
    {valid&&(PROCESS_AUTHORIZED_INPUT
      ?<button data-testid="batch-pdf-process" type="button" disabled={busy} onClick={()=>void run().catch(()=>{})} className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-40">{t.run(files.length)}</button>
      :<PaidActionButton toolId="batch-pdf" quantity={1} draftReady={!busy} metadata={{files:files.length,totalBytes,actions,mergeOutput:settings.mergeOutput}} onPaid={run} label={t.run(files.length)}/>)}
    {busy&&<p className="text-sm text-[var(--lx-muted)]">{stage||t.processing}</p>}
    {!busy&&stage&&results.length===0&&<p className="text-sm text-[var(--lx-muted)]">{stage}</p>}
    {results.length>0&&<ResultPanel sourceSlug="batch-pdf" files={results} messageZh={settings.mergeOutput?t.doneMerge:t.done} messageEn={settings.mergeOutput?t.doneMerge:t.done}/>}
    {error&&<p className="text-sm text-[var(--lx-danger)]">{error}</p>}
  </div>;
}
