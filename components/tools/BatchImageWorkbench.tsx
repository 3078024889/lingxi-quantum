"use client";
import styles from "./ToolWorkspace.module.css";
import EditableNumberInput from "@/components/ui/EditableNumberInput";
import {useEffect,useMemo,useRef,useState} from "react";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import {convertBatchImagePro,batchRename,validateBatchImageDimensions,type BatchImageDimensions,type BatchImageMime,type WatermarkPosition} from "@/lib/tools/shared/batch-image-client";
import type {ToolResultFile} from "@/lib/tools/types";

import {trackToolEvent} from "@/lib/tools/analytics-client";

type C={maxW:string;quality:string;format:string;selected:string;run:string;busy:string;ready:string;error:string;source:string;size:string;balanced:string;best:string;original:string;failed:string;privacy:string;custom:string;success:string};
const D:Record<LingxiLang,C>={
 zh:{maxW:"最大宽度 px",quality:"图片质量",format:"输出格式",selected:"已选择",run:"开始批量处理",busy:"正在处理…",ready:"已生成，可核对后单独保存或打包 ZIP。",error:"有图片处理失败",source:"来源大小",size:"较小文件",balanced:"均衡（推荐）",best:"更清晰",original:"原尺寸",failed:"失败的文件",privacy:"图片只在当前浏览器处理；动图不会被误转换成单帧。",custom:"手动调整宽度（可选）",success:"成功"},
 en:{maxW:"Max width px",quality:"Image quality",format:"Output format",selected:"Selected",run:"Process batch",busy:"Processing…",ready:"Results are ready. Review before saving separately or as ZIP.",error:"Some images could not be processed",source:"Source size",size:"Smaller file",balanced:"Balanced (recommended)",best:"Higher quality",original:"Original size",failed:"Failed files",privacy:"Images are processed only in this browser. Animations are never silently flattened.",custom:"Custom width (optional)",success:"Successful"},
 ja:{maxW:"最大幅 px",quality:"画像品質",format:"出力形式",selected:"選択済み",run:"一括処理を開始",busy:"処理中…",ready:"完了しました。確認してから個別または ZIP で保存してください。",error:"一部の画像を処理できませんでした",source:"元のサイズ",size:"小さく",balanced:"標準（推奨）",best:"高画質",original:"元のサイズ",failed:"失敗したファイル",privacy:"画像はブラウザ内で処理されます。アニメーションは単一フレームに変換しません。",custom:"幅を指定（任意）",success:"成功"},
 ko:{maxW:"최대 너비 px",quality:"이미지 품질",format:"출력 형식",selected:"선택됨",run:"일괄 처리 시작",busy:"처리 중…",ready:"처리 완료. 확인 후 개별 또는 ZIP으로 저장하세요.",error:"일부 이미지 처리 실패",source:"원본 크기",size:"작은 파일",balanced:"균형(권장)",best:"고품질",original:"원본 크기",failed:"실패한 파일",privacy:"이미지는 브라우저에서만 처리됩니다. 움직이는 이미지를 한 프레임으로 바꾸지 않습니다.",custom:"너비 직접 입력(선택)",success:"성공"},
 fr:{maxW:"Largeur max px",quality:"Qualité de l’image",format:"Format de sortie",selected:"Sélection",run:"Traiter le lot",busy:"Traitement…",ready:"Résultats prêts. Vérifiez-les avant l’enregistrement.",error:"Certaines images ont échoué",source:"Taille source",size:"Fichier réduit",balanced:"Équilibrée (conseillée)",best:"Qualité supérieure",original:"Taille originale",failed:"Fichiers en erreur",privacy:"Images traitées uniquement dans ce navigateur. Les animations ne sont jamais aplaties sans avertissement.",custom:"Largeur personnalisée (option)",success:"Réussies"},
 de:{maxW:"Max. Breite px",quality:"Bildqualität",format:"Ausgabeformat",selected:"Ausgewählt",run:"Stapel verarbeiten",busy:"Verarbeitung…",ready:"Ergebnisse fertig. Vor dem Speichern prüfen.",error:"Einige Bilder sind fehlgeschlagen",source:"Originalgröße",size:"Kleinere Datei",balanced:"Ausgewogen (empfohlen)",best:"Hohe Qualität",original:"Originalgröße",failed:"Fehlgeschlagene Dateien",privacy:"Bilder werden nur im Browser verarbeitet. Animationen werden nicht stillschweigend auf ein Bild reduziert.",custom:"Breite anpassen (optional)",success:"Erfolgreich"},
 es:{maxW:"Ancho máximo px",quality:"Calidad de imagen",format:"Formato de salida",selected:"Seleccionadas",run:"Procesar lote",busy:"Procesando…",ready:"Resultados listos. Revísalos antes de guardar.",error:"Algunas imágenes fallaron",source:"Tamaño original",size:"Archivo menor",balanced:"Equilibrada (recomendado)",best:"Mayor calidad",original:"Tamaño original",failed:"Archivos fallidos",privacy:"Las imágenes se procesan solo en este navegador. Las animaciones no se convierten silenciosamente en un fotograma.",custom:"Ancho personalizado (opcional)",success:"Correctas"},
 pt:{maxW:"Largura máxima px",quality:"Qualidade da imagem",format:"Formato de saída",selected:"Selecionadas",run:"Processar lote",busy:"Processando…",ready:"Resultados prontos. Confira antes de salvar.",error:"Algumas imagens falharam",source:"Tamanho original",size:"Arquivo menor",balanced:"Equilibrada (recomendada)",best:"Qualidade maior",original:"Tamanho original",failed:"Arquivos com falha",privacy:"As imagens são processadas apenas no navegador. Animações não são convertidas silenciosamente em um quadro.",custom:"Largura personalizada (opcional)",success:"Sucesso"},
 ar:{maxW:"أقصى عرض px",quality:"جودة الصورة",format:"صيغة الإخراج",selected:"المحدد",run:"بدء المعالجة الدُفعية",busy:"جارٍ المعالجة…",ready:"النتائج جاهزة. راجعها قبل الحفظ.",error:"تعذرت معالجة بعض الصور",source:"الحجم الأصلي",size:"ملف أصغر",balanced:"متوازن (موصى به)",best:"جودة أعلى",original:"الأبعاد الأصلية",failed:"ملفات فاشلة",privacy:"تُعالج الصور في هذا المتصفح فقط. لا يتم تحويل الصور المتحركة إلى إطار واحد دون علمك.",custom:"عرض مخصص (اختياري)",success:"نجاح"}
};
const FAILURE_COPY:Record<LingxiLang,{animated:string;type:string;large:string;invalid:string;broken:string}>={
 zh:{animated:"这是动图，请使用支持动画的工具处理，避免丢失其他帧。",type:"文件内容不是受支持的 JPG、PNG 或 WebP 静态图片。",large:"图片尺寸太大，建议缩小原图后重试。",invalid:"请输入 1–16,384 之间的整数宽高。",broken:"无法读取或转换这张图片，请确认文件完好。"},
 en:{animated:"This is an animated image. Use an animation-aware tool to keep every frame.",type:"This file is not a supported static JPG, PNG or WebP image.",large:"Image dimensions are too large. Reduce the original image and retry.",invalid:"Enter a whole number from 1 to 16,384 for each dimension.",broken:"Could not read or convert this image. Check the original file."},
 ja:{animated:"アニメーション画像です。フレームを失わない対応ツールを使用してください。",type:"対応していない画像形式です。静止した JPG、PNG、WebP を選んでください。",large:"画像サイズが大きすぎます。元画像を小さくしてください。",invalid:"幅が正しくありません。",broken:"画像を読み込めません。元ファイルを確認してください。"},
 ko:{animated:"움직이는 이미지입니다. 모든 프레임을 유지하는 도구를 사용하세요.",type:"지원되지 않는 형식입니다. 정적 JPG, PNG, WebP를 사용하세요.",large:"이미지가 너무 큽니다. 원본 크기를 줄여 주세요.",invalid:"잘못된 너비입니다.",broken:"이미지를 읽거나 변환할 수 없습니다."},
 fr:{animated:"Image animée : utilisez un outil qui préserve toutes les images de l’animation.",type:"Ce fichier n’est pas une image JPG, PNG ou WebP fixe prise en charge.",large:"Dimensions trop grandes. Réduisez l’image d’origine.",invalid:"Largeur invalide.",broken:"Impossible de lire ou de convertir l’image."},
 de:{animated:"Animiertes Bild: Verwenden Sie ein Werkzeug, das alle Frames erhält.",type:"Keine unterstützte statische JPG-, PNG- oder WebP-Datei.",large:"Bild zu groß. Originalgröße reduzieren.",invalid:"Ungültige Breite.",broken:"Bild konnte nicht gelesen oder umgewandelt werden."},
 es:{animated:"Esta imagen es animada. Usa una herramienta que conserve todos los fotogramas.",type:"El archivo no es una imagen estática JPG, PNG o WebP compatible.",large:"Dimensiones demasiado grandes. Reduce el original.",invalid:"Ancho no válido.",broken:"No se pudo leer o convertir la imagen."},
 pt:{animated:"Imagem animada. Use uma ferramenta que preserve todos os quadros.",type:"O arquivo não é uma imagem estática JPG, PNG ou WebP compatível.",large:"Dimensões muito grandes. Reduza a imagem original.",invalid:"Largura inválida.",broken:"Não foi possível ler ou converter a imagem."},
 ar:{animated:"هذه صورة متحركة. استخدم أداة تحافظ على جميع الإطارات.",type:"هذا الملف ليس صورة JPG أو PNG أو WebP ثابتة مدعومة.",large:"أبعاد الصورة كبيرة جدًا. قلّل حجم الصورة الأصلية.",invalid:"عرض غير صالح.",broken:"تعذرت قراءة الصورة أو تحويلها."}
};
function failureReason(lang:LingxiLang,error:unknown){
 const code=error instanceof Error?error.message:"";
 const copy=FAILURE_COPY[lang]||FAILURE_COPY.en;
 return code==="ANIMATED_IMAGE_UNSUPPORTED"?copy.animated:
  code==="UNSUPPORTED_IMAGE_BYTES"||code==="IMAGE_MIME_MISMATCH"?copy.type:
  code==="IMAGE_DIMENSIONS_TOO_LARGE"?copy.large:code==="IMAGE_WIDTH_INVALID"?copy.invalid:copy.broken;
}

type FailedImage={name:string;reason:string};
const squareCopy:Record<LingxiLang,readonly [string,string,string]>={
 zh:["输出尺寸","按比例缩放","方图，白色留边"],
 en:["Output dimensions","Scale proportionally","Square with white padding"],
 ja:["出力サイズ","縦横比を維持","正方形・白い余白"],
 ko:["출력 크기","비율 유지","정사각형, 흰색 여백"],
 fr:["Dimensions de sortie","Mise à l’échelle proportionnelle","Carré avec marges blanches"],
 de:["Ausgabegröße","Proportional skalieren","Quadrat mit weißen Rändern"],
 es:["Dimensiones de salida","Escala proporcional","Cuadrado con márgenes blancos"],
 pt:["Dimensões de saída","Escala proporcional","Quadrado com margens brancas"],
 ar:["أبعاد الإخراج","تغيير الحجم مع الحفاظ على النسبة","مربع بهوامش بيضاء"],
};
const customCopy:Record<LingxiLang,readonly [string,string,string,string,string,string]>={
 zh:["自定义宽高","宽度 (px)","高度 (px)","填充方式","完整保留 · 白底补边","铺满画布 · 居中裁切"],
 en:["Custom width and height","Width (px)","Height (px)","Fit","Keep full image · white padding","Fill canvas · center crop"],
 ja:["幅と高さを指定","幅 (px)","高さ (px)","配置","全体を表示 · 白い余白","全面に表示 · 中央で切り抜き"],
 ko:["너비와 높이 지정","너비 (px)","높이 (px)","채우기","전체 이미지 · 흰 여백","꽉 채우기 · 가운데 자르기"],
 fr:["Largeur et hauteur personnalisées","Largeur (px)","Hauteur (px)","Ajustement","Image entière · marges blanches","Remplir · recadrage centré"],
 de:["Eigene Breite und Höhe","Breite (px)","Höhe (px)","Einpassung","Ganzes Bild · weiße Ränder","Ausfüllen · mittig zuschneiden"],
 es:["Ancho y alto personalizados","Ancho (px)","Alto (px)","Ajuste","Imagen completa · márgenes blancos","Rellenar · recorte centrado"],
 pt:["Largura e altura personalizadas","Largura (px)","Altura (px)","Ajuste","Imagem inteira · margens brancas","Preencher · recorte central"],
 ar:["عرض وارتفاع مخصصان","العرض (px)","الارتفاع (px)","الملاءمة","الصورة كاملة · هوامش بيضاء","ملء الإطار · اقتصاص مركزي"],
};

/* 极致版新增文案：额度人话 / 预设 / 水印 / 重命名 / 明细 */
const X:Record<LingxiLang,Record<string,string>>={
 zh:{quota:"每日免费限额内可用，超出开通工具包，有效期内无限使用全场100+实用工具，超级划算。用完后开通全场工具包，100+ 工具随便用，比单次付费划算得多。",preset:"场景预设",pNone:"不套预设，手动设置",pXhs:"小红书 3:4 · 1242×1656",pDy:"抖音 9:16 · 1080×1920",pEc:"电商主图 800×800",pMoments:"朋友圈 1080 宽",targetKB:"目标大小 KB（可选，0=不限）",rotate:"旋转",flipH:"左右翻转",flipV:"上下翻转",exif:"清除 EXIF 位置与设备信息（推荐）",wm:"批量水印",wmNone:"不加水印",wmText:"文字水印",wmImage:"图片水印（Logo）",wmPlaceholder:"输入水印文字，如 © 我的店铺",wmPos:"位置",wmOpacity:"透明度",wmScale:"大小",posBR:"右下",posBL:"左下",posTR:"右上",posTL:"左上",posC:"居中",posTile:"平铺",rename:"批量重命名",prefix:"文件名前缀（可选）",withDate:"文件名带日期",detail:"每张结果明细",before:"处理前",after:"处理后",met:"已达目标大小",notMet:"未达目标，已压到最小",chooseLogo:"选择 Logo 图片"},
 en:{quota:"Free within the daily limit. Beyond that, get a ToolPass for unlimited use of 100+ tools during its validity — great value.",preset:"Scene preset",pNone:"No preset, manual settings",pXhs:"Xiaohongshu 3:4 · 1242×1656",pDy:"Douyin/TikTok 9:16 · 1080×1920",pEc:"E-commerce main image 800×800",pMoments:"Moments width 1080",targetKB:"Target size KB (optional, 0 = no limit)",rotate:"Rotate",flipH:"Flip horizontal",flipV:"Flip vertical",exif:"Strip EXIF location & device info (recommended)",wm:"Batch watermark",wmNone:"No watermark",wmText:"Text watermark",wmImage:"Image watermark (logo)",wmPlaceholder:"Watermark text, e.g. © My Shop",wmPos:"Position",wmOpacity:"Opacity",wmScale:"Size",posBR:"Bottom right",posBL:"Bottom left",posTR:"Top right",posTL:"Top left",posC:"Center",posTile:"Tiled",rename:"Batch rename",prefix:"Filename prefix (optional)",withDate:"Include date in filename",detail:"Per-image details",before:"Before",after:"After",met:"Target size met",notMet:"Target not met; smallest possible",chooseLogo:"Choose logo image"},
 ja:{quota:"1日1回無料（まとめて1回分）。以降はツールパスで100以上のツールを自由に使えます。",preset:"シーン別プリセット",pNone:"プリセットなし",pXhs:"小紅書 3:4 · 1242×1656",pDy:"縦動画 9:16 · 1080×1920",pEc:"商品メイン画像 800×800",pMoments:"幅1080",targetKB:"目標サイズ KB（任意、0=無制限）",rotate:"回転",flipH:"左右反転",flipV:"上下反転",exif:"EXIF（位置・端末情報）を削除（推奨）",wm:"一括透かし",wmNone:"透かしなし",wmText:"文字の透かし",wmImage:"画像の透かし（ロゴ）",wmPlaceholder:"透かしの文字",wmPos:"位置",wmOpacity:"透明度",wmScale:"大きさ",posBR:"右下",posBL:"左下",posTR:"右上",posTL:"左上",posC:"中央",posTile:"タイル",rename:"一括リネーム",prefix:"ファイル名の接頭辞（任意）",withDate:"日付を含める",detail:"画像ごとの明細",before:"処理前",after:"処理後",met:"目標サイズ達成",notMet:"目標未達・最小化済み",chooseLogo:"ロゴ画像を選ぶ"},
 ko:{quota:"하루 1회 무료(전체 묶음이 1회). 이후에는 툴패스로 100개 이상 도구를 자유롭게 사용하세요.",preset:"장면 프리셋",pNone:"프리셋 없음",pXhs:"샤오홍슈 3:4 · 1242×1656",pDy:"세로 영상 9:16 · 1080×1920",pEc:"상품 대표 이미지 800×800",pMoments:"너비 1080",targetKB:"목표 크기 KB(선택, 0=제한 없음)",rotate:"회전",flipH:"좌우 뒤집기",flipV:"상하 뒤집기",exif:"EXIF 위치·기기 정보 제거(권장)",wm:"일괄 워터마크",wmNone:"워터마크 없음",wmText:"텍스트 워터마크",wmImage:"이미지 워터마크(로고)",wmPlaceholder:"워터마크 텍스트",wmPos:"위치",wmOpacity:"투명도",wmScale:"크기",posBR:"오른쪽 아래",posBL:"왼쪽 아래",posTR:"오른쪽 위",posTL:"왼쪽 위",posC:"가운데",posTile:"타일",rename:"일괄 이름 변경",prefix:"파일명 접두사(선택)",withDate:"파일명에 날짜 포함",detail:"이미지별 상세",before:"처리 전",after:"처리 후",met:"목표 크기 달성",notMet:"목표 미달·최소화 완료",chooseLogo:"로고 이미지 선택"},
 fr:{quota:"Gratuit une fois par jour — tout le lot compte pour une utilisation. Ensuite, le ToolPass débloque plus de 100 outils.",preset:"Préréglage",pNone:"Aucun préréglage",pXhs:"Xiaohongshu 3:4 · 1242×1656",pDy:"Vidéo verticale 9:16 · 1080×1920",pEc:"Image produit 800×800",pMoments:"Largeur 1080",targetKB:"Taille cible Ko (option, 0 = illimité)",rotate:"Rotation",flipH:"Miroir horizontal",flipV:"Miroir vertical",exif:"Supprimer EXIF (lieu et appareil, conseillé)",wm:"Filigrane par lot",wmNone:"Aucun filigrane",wmText:"Filigrane texte",wmImage:"Filigrane image (logo)",wmPlaceholder:"Texte du filigrane",wmPos:"Position",wmOpacity:"Opacité",wmScale:"Taille",posBR:"Bas droite",posBL:"Bas gauche",posTR:"Haut droite",posTL:"Haut gauche",posC:"Centre",posTile:"Mosaïque",rename:"Renommage par lot",prefix:"Préfixe de fichier (option)",withDate:"Inclure la date",detail:"Détail par image",before:"Avant",after:"Après",met:"Taille cible atteinte",notMet:"Cible non atteinte, minimum possible",chooseLogo:"Choisir le logo"},
 de:{quota:"Einmal täglich kostenlos – der ganze Stapel zählt als eine Nutzung. Danach schaltet der ToolPass 100+ Werkzeuge frei.",preset:"Szenen-Preset",pNone:"Kein Preset",pXhs:"Xiaohongshu 3:4 · 1242×1656",pDy:"Hochformat-Video 9:16 · 1080×1920",pEc:"Produktbild 800×800",pMoments:"Breite 1080",targetKB:"Zielgröße KB (optional, 0 = unbegrenzt)",rotate:"Drehen",flipH:"Horizontal spiegeln",flipV:"Vertikal spiegeln",exif:"EXIF (Ort & Gerät) entfernen (empfohlen)",wm:"Wasserzeichen für alle",wmNone:"Kein Wasserzeichen",wmText:"Text-Wasserzeichen",wmImage:"Bild-Wasserzeichen (Logo)",wmPlaceholder:"Wasserzeichen-Text",wmPos:"Position",wmOpacity:"Deckkraft",wmScale:"Größe",posBR:"Unten rechts",posBL:"Unten links",posTR:"Oben rechts",posTL:"Oben links",posC:"Mitte",posTile:"Gekachelt",rename:"Stapel umbenennen",prefix:"Dateinamen-Präfix (optional)",withDate:"Datum im Dateinamen",detail:"Details pro Bild",before:"Vorher",after:"Nachher",met:"Zielgröße erreicht",notMet:"Ziel nicht erreicht, Minimum",chooseLogo:"Logo wählen"},
 es:{quota:"Gratis una vez al día: todo el lote cuenta como un uso. Después, ToolPass desbloquea más de 100 herramientas.",preset:"Ajuste de escena",pNone:"Sin ajuste",pXhs:"Xiaohongshu 3:4 · 1242×1656",pDy:"Video vertical 9:16 · 1080×1920",pEc:"Imagen de producto 800×800",pMoments:"Ancho 1080",targetKB:"Tamaño objetivo KB (opcional, 0 = sin límite)",rotate:"Girar",flipH:"Voltear horizontal",flipV:"Voltear vertical",exif:"Eliminar EXIF (ubicación y dispositivo, recomendado)",wm:"Marca de agua por lotes",wmNone:"Sin marca",wmText:"Marca de texto",wmImage:"Marca de imagen (logo)",wmPlaceholder:"Texto de la marca",wmPos:"Posición",wmOpacity:"Opacidad",wmScale:"Tamaño",posBR:"Abajo derecha",posBL:"Abajo izquierda",posTR:"Arriba derecha",posTL:"Arriba izquierda",posC:"Centro",posTile:"Mosaico",rename:"Renombrar por lotes",prefix:"Prefijo de archivo (opcional)",withDate:"Incluir fecha",detail:"Detalle por imagen",before:"Antes",after:"Después",met:"Tamaño objetivo logrado",notMet:"Objetivo no logrado, mínimo posible",chooseLogo:"Elegir logo"},
 pt:{quota:"Grátis uma vez por dia — o lote inteiro conta como um uso. Depois, o ToolPass libera mais de 100 ferramentas.",preset:"Predefinição",pNone:"Sem predefinição",pXhs:"Xiaohongshu 3:4 · 1242×1656",pDy:"Vídeo vertical 9:16 · 1080×1920",pEc:"Imagem de produto 800×800",pMoments:"Largura 1080",targetKB:"Tamanho alvo KB (opcional, 0 = sem limite)",rotate:"Girar",flipH:"Espelhar horizontal",flipV:"Espelhar vertical",exif:"Remover EXIF (local e aparelho, recomendado)",wm:"Marca d’água em lote",wmNone:"Sem marca",wmText:"Marca de texto",wmImage:"Marca de imagem (logo)",wmPlaceholder:"Texto da marca",wmPos:"Posição",wmOpacity:"Opacidade",wmScale:"Tamanho",posBR:"Inferior direito",posBL:"Inferior esquerdo",posTR:"Superior direito",posTL:"Superior esquerdo",posC:"Centro",posTile:"Mosaico",rename:"Renomear em lote",prefix:"Prefixo do arquivo (opcional)",withDate:"Incluir data",detail:"Detalhe por imagem",before:"Antes",after:"Depois",met:"Tamanho alvo atingido",notMet:"Alvo não atingido, mínimo possível",chooseLogo:"Escolher logo"},
 ar:{quota:"مجاني مرة واحدة يومياً — الدُفعة كلها تُحسب مرة واحدة. بعدها يفتح ToolPass أكثر من 100 أداة.",preset:"إعداد جاهز",pNone:"بدون إعداد جاهز",pXhs:"Xiaohongshu 3:4 · 1242×1656",pDy:"فيديو عمودي 9:16 · 1080×1920",pEc:"صورة منتج 800×800",pMoments:"العرض 1080",targetKB:"الحجم المستهدف KB (اختياري، 0 = بلا حد)",rotate:"تدوير",flipH:"قلب أفقي",flipV:"قلب عمودي",exif:"إزالة EXIF (الموقع والجهاز، موصى به)",wm:"علامة مائية للدُفعة",wmNone:"بدون علامة",wmText:"علامة نصية",wmImage:"علامة صورة (شعار)",wmPlaceholder:"نص العلامة المائية",wmPos:"الموضع",wmOpacity:"الشفافية",wmScale:"الحجم",posBR:"أسفل اليمين",posBL:"أسفل اليسار",posTR:"أعلى اليمين",posTL:"أعلى اليسار",posC:"الوسط",posTile:"مبلّط",rename:"إعادة تسمية جماعية",prefix:"بادئة اسم الملف (اختياري)",withDate:"تضمين التاريخ",detail:"تفاصيل كل صورة",before:"قبل",after:"بعد",met:"تم بلوغ الحجم المستهدف",notMet:"لم يُبلغ الهدف، أصغر حجم ممكن",chooseLogo:"اختيار الشعار"},
};
type Detail={name:string;beforeSize:number;beforeDim:string;afterSize:number;afterDim:string;targetMet:boolean|null};
const dimensionField="mt-1 block min-h-[44px] w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2 text-[var(--lx-ink)]";
const extensions:Record<BatchImageMime,"jpg"|"png"|"webp">={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};
export default function BatchImageWorkbench(){
 const {lang}=useLingxiLang(),c=D[lang]??D.en;
 const[files,setFiles]=useState<File[]>([]),[maxW,setMaxW]=useState(1920),[quality,setQuality]=useState(.82),[type,setType]=useState<BatchImageMime>("image/jpeg");
 const[sizeMode,setSizeMode]=useState("");
 const[customWidth,setCustomWidth]=useState("1200"),[customHeight,setCustomHeight]=useState("1200");
 const[fit,setFit]=useState<BatchImageDimensions["fit"]>("contain");
 const dimensionLabels=customCopy[lang];
 const squareSide=Number(sizeMode);
 const dimensions:BatchImageDimensions|undefined=sizeMode==="custom"
  ? {width:Number(customWidth),height:Number(customHeight),fit}
  : sizeMode?{width:squareSide,height:squareSide,fit:"contain"}:undefined;
 let sizeError="";
 if(dimensions){
  try{validateBatchImageDimensions(dimensions)}
  catch(e){sizeError=failureReason(lang,e)}
 }
 const x=X[lang]??X.en;
 const[preset,setPreset]=useState(""),[targetKB,setTargetKB]=useState(0),[rotate,setRotate]=useState<0|90|180|270>(0),[flipH,setFlipH]=useState(false),[flipV,setFlipV]=useState(false),[stripExif,setStripExif]=useState(true);
 const[wmKind,setWmKind]=useState<"none"|"text"|"image">("none"),[wmText,setWmText]=useState(""),[wmPos,setWmPos]=useState<WatermarkPosition>("bottom-right"),[wmOpacity,setWmOpacity]=useState(.55),[wmScale,setWmScale]=useState(.25),[wmLogo,setWmLogo]=useState<ImageBitmap|null>(null);
 const[prefix,setPrefix]=useState(""),[withDate,setWithDate]=useState(false),[details,setDetails]=useState<Detail[]>([]);
 function applyPreset(v:string){invalidate();setPreset(v);
  if(v==="xhs"){setSizeMode("custom");setCustomWidth("1242");setCustomHeight("1656");setFit("cover")}
  else if(v==="dy"){setSizeMode("custom");setCustomWidth("1080");setCustomHeight("1920");setFit("cover")}
  else if(v==="ec"){setSizeMode("800")}
  else if(v==="moments"){setSizeMode("");setMaxW(1080)}}
 const[busy,setBusy]=useState(false),[stage,setStage]=useState(""),[error,setError]=useState("");
 const[results,setResults]=useState<ToolResultFile[]>([]),[failed,setFailed]=useState<FailedImage[]>([]),[sourceBytes,setSourceBytes]=useState(0);
 const version=useRef(0),opened=useRef(false);
 useEffect(()=>{if(!opened.current){opened.current=true;trackToolEvent("tool_open","batch-image")}},[]);
 function invalidate(){version.current++;setResults([]);setFailed([]);setDetails([]);setSourceBytes(0);setError("");}
 async function run(){
  if(!files.length||busy||sizeError)return;
  const token=++version.current,inputs=[...files],opts={maxW,quality,type,dimensions,rotate,flipH,flipV,targetKB,stripExif,watermark:{kind:wmKind,text:wmText,image:wmLogo,position:wmPos,opacity:wmOpacity,scale:wmScale}};
  const started=performance.now();trackToolEvent("process_started","batch-image",{file_count:inputs.length});
  setBusy(true);setStage(c.busy);setError("");setResults([]);setFailed([]);setSourceBytes(0);
  const out:ToolResultFile[]=[],failedItems:FailedImage[]=[],used=new Set<string>(),detailItems:Detail[]=[];let originalBytes=0;
  try{
   for(let i=0;i<inputs.length;i++){
    const file=inputs[i];
    setStage(c.busy+" "+(i+1)+"/"+inputs.length+" · "+file.name);
    try{
     const r=await convertBatchImagePro(file,{maxWidth:opts.maxW,quality:opts.quality,mime:opts.type,dimensions:opts.dimensions,rotate:opts.rotate,flipH:opts.flipH,flipV:opts.flipV,targetKB:opts.targetKB,stripExif:opts.stripExif,watermark:opts.watermark});
     const outName=batchRename(file.name,extensions[opts.type],out.length,inputs.length,{prefix,withDate,used});
     out.push({name:outName,blob:r.blob,mime:opts.type,size:r.blob.size});
     detailItems.push({name:outName,beforeSize:file.size,beforeDim:r.sourceWidth+"×"+r.sourceHeight,afterSize:r.blob.size,afterDim:r.width+"×"+r.height,targetMet:r.targetMet});
     originalBytes+=file.size;
    }catch(e){
     failedItems.push({name:file.name,reason:failureReason(lang,e)});
    }
   }
   if(token===version.current){
    trackToolEvent(out.length?"process_completed":"process_failed","batch-image",{file_count:out.length,failed_count:failedItems.length,duration_ms:performance.now()-started});
    setResults(out);setFailed(failedItems);setDetails(detailItems);setSourceBytes(originalBytes);
    if(failedItems.length)setError(c.error);
   }
  }finally{setStage("");setBusy(false)}
 }
 const total=useMemo(()=>results.reduce((n,x)=>n+x.size,0),[results]);
 return <div className={styles.split} data-batch-image="true"><div className="space-y-3">
  <FileDropzone accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" multiple append maxFiles={50} maxSizeMB={50}
   files={files} onChange={f=>{invalidate();setFiles(f);if(f.length)trackToolEvent("file_selected","batch-image",{file_count:f.length})}} disabled={busy} kind="image"/>
  <p className="text-sm leading-6 text-[var(--lx-muted)]">{c.privacy}</p>
  <p className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-4 py-3 text-sm leading-6 text-[var(--lx-ink)]">{x.quota}</p>
  </div><div className={`${styles.settings} space-y-4`}>
  <label className="block text-sm text-[var(--lx-muted)]">{squareCopy[lang][0]}
   <select value={sizeMode} disabled={busy} onChange={e=>{invalidate();setSizeMode(e.target.value)}}
    className="mt-1 block min-h-[44px] w-full max-w-sm rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2 text-[var(--lx-ink)]">
    <option value="">{squareCopy[lang][1]}</option>
    {[800,1200,1600].map(size=><option key={size} value={size}>{squareCopy[lang][2]} · {size} × {size} px</option>)}
   <option value="custom">{dimensionLabels[0]}</option>
   </select>
  </label>
  {sizeMode==="custom"&&<div className="grid gap-3 sm:grid-cols-3">
   <label className="text-sm text-[var(--lx-muted)]">{dimensionLabels[1]}
    <input type="number" min={1} max={16384} step={1} value={customWidth} disabled={busy} aria-invalid={!!sizeError} onChange={e=>{invalidate();setCustomWidth(e.target.value)}} className={dimensionField}/>
   </label>
   <label className="text-sm text-[var(--lx-muted)]">{dimensionLabels[2]}
    <input type="number" min={1} max={16384} step={1} value={customHeight} disabled={busy} aria-invalid={!!sizeError} onChange={e=>{invalidate();setCustomHeight(e.target.value)}} className={dimensionField}/>
   </label>
   <label className="text-sm text-[var(--lx-muted)]">{dimensionLabels[3]}
    <select value={fit} disabled={busy} onChange={e=>{invalidate();setFit(e.target.value==="cover"?"cover":"contain")}} className={dimensionField}>
     <option value="contain">{dimensionLabels[4]}</option>
     <option value="cover">{dimensionLabels[5]}</option>
    </select>
   </label>
  </div>}
  {sizeError&&<p role="alert" className="text-sm text-[var(--lx-danger)]">{sizeError}</p>}
  {!sizeMode&&<div className="flex flex-wrap gap-2" aria-label={c.maxW}>
   {([[0,c.original],[1080,"1080 px"],[1920,"1920 px"],[2560,"2560 px"]] as const).map(([value,label])=>
    <button type="button" key={value} disabled={busy} aria-pressed={maxW===value} onClick={()=>{invalidate();setMaxW(value)}}
     className={"min-h-[44px] rounded-xl border px-4 py-2 text-sm "+(maxW===value?"border-[var(--lx-ink)] bg-[var(--lx-soft)] text-[var(--lx-ink)]":"border-[var(--lx-line)] text-[var(--lx-muted)]")}>{label}</button>
   )}
  </div>}
  <div className="grid gap-3 sm:grid-cols-3">
   {!sizeMode&&<label className="text-sm text-[var(--lx-muted)]">{c.maxW}<EditableNumberInput type="number" min={0} max={16384} value={maxW} disabled={busy}
    onChange={e=>{invalidate();setMaxW(Math.min(16384,Math.max(0,Math.round(Number(e.target.value)))))}} className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2 text-[var(--lx-ink)]"/></label>}
   <label className="text-sm text-[var(--lx-muted)]">{c.format}<select disabled={busy} value={type}
    onChange={e=>{invalidate();setType(e.target.value as BatchImageMime)}} className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2 text-[var(--lx-ink)]">
    <option value="image/jpeg">JPG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select></label>
   {type!=="image/png"&&<label className="text-sm text-[var(--lx-muted)]">{c.quality}<select disabled={busy} value={quality}
    onChange={e=>{invalidate();setQuality(Number(e.target.value))}} className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-2 text-[var(--lx-ink)]">
    <option value={.65}>{c.size}</option><option value={.82}>{c.balanced}</option><option value={.95}>{c.best}</option>
   </select></label>}
  </div>
  
  <label className="block text-sm text-[var(--lx-muted)]">{x.preset}
   <select value={preset} disabled={busy} onChange={e=>applyPreset(e.target.value)} className={dimensionField+" max-w-sm"}>
    <option value="">{x.pNone}</option><option value="xhs">{x.pXhs}</option><option value="dy">{x.pDy}</option><option value="ec">{x.pEc}</option><option value="moments">{x.pMoments}</option>
   </select></label>
  <div className="grid gap-3 sm:grid-cols-3">
   <label className="text-sm text-[var(--lx-muted)]">{x.targetKB}<input type="number" min={0} max={51200} value={targetKB} disabled={busy} onChange={e=>{invalidate();setTargetKB(Math.max(0,Math.round(Number(e.target.value))||0))}} className={dimensionField}/></label>
   <label className="text-sm text-[var(--lx-muted)]">{x.rotate}<select value={rotate} disabled={busy} onChange={e=>{invalidate();setRotate(Number(e.target.value) as 0|90|180|270)}} className={dimensionField}><option value={0}>0°</option><option value={90}>90°</option><option value={180}>180°</option><option value={270}>270°</option></select></label>
   <div className="flex items-end gap-4 pb-2 text-sm text-[var(--lx-muted)]">
    <label className="flex items-center gap-2"><input type="checkbox" checked={flipH} disabled={busy} onChange={e=>{invalidate();setFlipH(e.target.checked)}}/>{x.flipH}</label>
    <label className="flex items-center gap-2"><input type="checkbox" checked={flipV} disabled={busy} onChange={e=>{invalidate();setFlipV(e.target.checked)}}/>{x.flipV}</label>
   </div>
  </div>
  <label className="flex items-center gap-2 text-sm text-[var(--lx-muted)]"><input type="checkbox" checked={stripExif} disabled={busy} onChange={e=>{invalidate();setStripExif(e.target.checked)}}/>{x.exif}</label>
  <fieldset className="space-y-3 rounded-xl border border-[var(--lx-line)] p-4">
   <legend className="px-1 text-sm text-[var(--lx-ink)]">{x.wm}</legend>
   <div className="flex flex-wrap gap-2">{([["none",x.wmNone],["text",x.wmText],["image",x.wmImage]] as const).map(([v,label])=>
    <button type="button" key={v} disabled={busy} aria-pressed={wmKind===v} onClick={()=>{invalidate();setWmKind(v)}}
     className={"min-h-[44px] rounded-xl border px-4 py-2 text-sm "+(wmKind===v?"border-[var(--lx-ink)] bg-[var(--lx-soft)] text-[var(--lx-ink)]":"border-[var(--lx-line)] text-[var(--lx-muted)]")}>{label}</button>)}
   </div>
   {wmKind==="text"&&<input value={wmText} disabled={busy} placeholder={x.wmPlaceholder} onChange={e=>{invalidate();setWmText(e.target.value)}} className={dimensionField}/>}
   {wmKind==="image"&&<label className="block text-sm text-[var(--lx-muted)]">{x.chooseLogo}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} className="mt-1 block text-sm" onChange={async e=>{const f=e.target.files?.[0];invalidate();setWmLogo(f?await createImageBitmap(f).catch(()=>null):null)}}/></label>}
   {wmKind!=="none"&&<div className="grid gap-3 sm:grid-cols-3">
    <label className="text-sm text-[var(--lx-muted)]">{x.wmPos}<select value={wmPos} disabled={busy} onChange={e=>{invalidate();setWmPos(e.target.value as WatermarkPosition)}} className={dimensionField}>
     <option value="bottom-right">{x.posBR}</option><option value="bottom-left">{x.posBL}</option><option value="top-right">{x.posTR}</option><option value="top-left">{x.posTL}</option><option value="center">{x.posC}</option><option value="tile">{x.posTile}</option></select></label>
    <label className="text-sm text-[var(--lx-muted)]">{x.wmOpacity} {Math.round(wmOpacity*100)}%<input type="range" min={5} max={100} value={Math.round(wmOpacity*100)} disabled={busy} onChange={e=>{invalidate();setWmOpacity(Number(e.target.value)/100)}} className="mt-3 w-full"/></label>
    <label className="text-sm text-[var(--lx-muted)]">{x.wmScale} {Math.round(wmScale*100)}%<input type="range" min={5} max={60} value={Math.round(wmScale*100)} disabled={busy} onChange={e=>{invalidate();setWmScale(Number(e.target.value)/100)}} className="mt-3 w-full"/></label>
   </div>}
  </fieldset>
  <fieldset className="space-y-3 rounded-xl border border-[var(--lx-line)] p-4">
   <legend className="px-1 text-sm text-[var(--lx-ink)]">{x.rename}</legend>
   <div className="grid gap-3 sm:grid-cols-2">
    <label className="text-sm text-[var(--lx-muted)]">{x.prefix}<input value={prefix} disabled={busy} placeholder="product" onChange={e=>{invalidate();setPrefix(e.target.value)}} className={dimensionField}/></label>
    <label className="flex items-center gap-2 pt-6 text-sm text-[var(--lx-muted)]"><input type="checkbox" checked={withDate} disabled={busy} onChange={e=>{invalidate();setWithDate(e.target.checked)}}/>{x.withDate}</label>
   </div>
  </fieldset>
{files.length>0&&<p className="text-sm text-[var(--lx-muted)]">{c.selected} {files.length}</p>}
  <button disabled={!files.length||busy||!!sizeError} onClick={run} className="min-h-[44px] rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-40">{busy?c.busy:c.run}</button>
  {stage&&<p className="text-sm text-[var(--lx-muted)]" role="status">{stage}</p>}
  {!!results.length&&<ResultPanel files={results} sourceSlug="batch-image" messageZh={c.ready} messageEn={c.ready}
    details={{files:results.length,[c.source]:Number((sourceBytes/1024).toFixed(1))+" KB",resultKB:Number((total/1024).toFixed(1))}}/>}
  
  {!!details.length&&<section className="rounded-xl border border-[var(--lx-line)] p-4 text-sm" aria-label={x.detail}>
   <strong>{x.detail}</strong>
   <ul className="mt-2 space-y-1">{details.map((d,i)=><li key={i} className="break-all">{d.name} · {x.before} {d.beforeDim} / {(d.beforeSize/1024).toFixed(1)} KB → {x.after} {d.afterDim} / {(d.afterSize/1024).toFixed(1)} KB{d.targetMet===true?" · "+x.met:d.targetMet===false?" · "+x.notMet:""}</li>)}</ul>
  </section>}
  {!!failed.length&&<section className="rounded-xl border border-[var(--lx-line)] p-4 text-sm" aria-label={c.failed}>
   <strong>{c.failed} ({failed.length})</strong>
   <ul className="mt-2 space-y-1">{failed.map((item,i)=><li key={i} className="break-all">{item.name} · {item.reason}</li>)}</ul>
  </section>}
  {error&&<p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}
 </div></div>;
}
