"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import FileDropzone from "@/components/tools/FileDropzone";
import { useLingxiLang, type LingxiLang } from "@/lib/lingxi-i18n";
import { downloadBlob } from "@/lib/tools/shared/download";
import {
  detectImageFormat, convertImageFormat, OUTPUT_FORMATS, FORMAT_LABEL,
  type ImageFormatId, type OutputFormatId,
} from "@/lib/tools/shared/image-format";

type Copy = {
  quota: string; local: string; output: string; perFile: string; quality: string;
  scale: string; maxWidth: string; noLimit: string; background: string; transparent: string;
  white: string; black: string; custom: string; naming: string; keepName: string;
  suffixName: string; numberedName: string; run: string; busy: string; download: string;
  downloadZip: string; before: string; after: string; bigger: string; smaller: string;
  inflateWarn: string; compressLink: string; retrySmaller: string; failed: string;
  unsupportedOut: string; gifNote: string; inputOnly: string; steps: [string, string, string];
  detected: string; clear: string;
};
const D: Record<LingxiLang, Copy> = {
  zh: { quota: "每天免费转换 1 次（整批算 1 次）。用完后开通全场工具包，100+ 工具随便用，比单次付费划算得多。", local: "全部在你的浏览器里转换，图片不上传。支持 JPG、PNG、WebP、AVIF、BMP、GIF、TIFF、HEIC、SVG、ICO，自动识别真实格式。", output: "转成", perFile: "每张可单独改", quality: "画质", scale: "缩放", maxWidth: "最大宽度", noLimit: "不限", background: "透明区域底色", transparent: "保留透明", white: "白底", black: "黑底", custom: "自选颜色", naming: "文件命名", keepName: "原名换后缀", suffixName: "原名加格式后缀", numberedName: "统一前缀加序号", run: "开始转换", busy: "正在转换…", download: "下载", downloadZip: "打包下载 ZIP", before: "转换前", after: "转换后", bigger: "变大", smaller: "变小", inflateWarn: "这张图转完反而变大了。照片转 PNG 常见这种情况，换 JPG 或 WebP 通常小很多。", compressLink: "去图片压缩再压小", retrySmaller: "改转 WebP 重试", failed: "这张没能转换，换个文件或格式再试。", unsupportedOut: "这个浏览器还不能生成该格式，换 JPG、PNG 或 WebP 试试。", gifNote: "动图只取第一帧", inputOnly: "GIF、TIFF、HEIC 可作为输入；浏览器无法生成这三种，所以输出里没有它们。", steps: ["把图片拖进来，任意格式混着放也可以，一次最多 50 张。", "选要转成的格式，需要的话调画质、缩放和底色。", "开始转换，对比前后大小，单张下载或打包 ZIP。"], detected: "识别为", clear: "清空" },
  en: { quota: "One free conversion a day (a whole batch counts once). After that, an all-tools pass unlocks 100+ tools — far better value than paying per use.", local: "Everything converts in your browser; images never upload. JPG, PNG, WebP, AVIF, BMP, GIF, TIFF, HEIC, SVG and ICO in, real format auto-detected.", output: "Convert to", perFile: "adjustable per file", quality: "Quality", scale: "Scale", maxWidth: "Max width", noLimit: "No limit", background: "Transparency background", transparent: "Keep transparent", white: "White", black: "Black", custom: "Custom color", naming: "File naming", keepName: "Same name, new extension", suffixName: "Name + format suffix", numberedName: "Prefix + number", run: "Convert", busy: "Converting…", download: "Download", downloadZip: "Download all as ZIP", before: "Before", after: "After", bigger: "larger", smaller: "smaller", inflateWarn: "This one got bigger. Photos converted to PNG often do — JPG or WebP is usually much smaller.", compressLink: "Shrink it with Image Compress", retrySmaller: "Retry as WebP", failed: "This file could not be converted. Try another file or format.", unsupportedOut: "This browser cannot create that format yet. Try JPG, PNG or WebP.", gifNote: "first frame only", inputOnly: "GIF, TIFF and HEIC work as input; browsers cannot encode them, so they are not output options.", steps: ["Drop images in — mixed formats are fine, up to 50 at once.", "Pick the target format; adjust quality, scale and background if needed.", "Convert, compare before/after sizes, download singly or as ZIP."], detected: "detected", clear: "Clear" },
  ja: { quota: "毎日1回無料（まとめて変換しても1回）。以降はツールパスで100以上のツールが使い放題でお得です。", local: "すべてブラウザ内で変換し、画像はアップロードされません。JPG・PNG・WebP・AVIF・BMP・GIF・TIFF・HEIC・SVG・ICO対応、形式は自動判定。", output: "変換先", perFile: "ファイルごとに変更可", quality: "画質", scale: "拡大縮小", maxWidth: "最大幅", noLimit: "制限なし", background: "透明部分の背景", transparent: "透明を保持", white: "白", black: "黒", custom: "色を指定", naming: "ファイル名", keepName: "同名で拡張子変更", suffixName: "名前に形式を追加", numberedName: "接頭辞＋番号", run: "変換する", busy: "変換中…", download: "ダウンロード", downloadZip: "ZIPでまとめて保存", before: "変換前", after: "変換後", bigger: "増加", smaller: "減少", inflateWarn: "この画像は大きくなりました。写真をPNGにするとよくあります。JPGやWebPの方が小さいです。", compressLink: "画像圧縮で小さくする", retrySmaller: "WebPで再試行", failed: "変換できませんでした。別のファイルや形式をお試しください。", unsupportedOut: "このブラウザではその形式を作成できません。JPG・PNG・WebPをお試しください。", gifNote: "最初のフレームのみ", inputOnly: "GIF・TIFF・HEICは入力のみ対応。ブラウザで生成できないため出力にはありません。", steps: ["画像をドラッグ。形式が混ざっていても最大50枚までOK。", "変換先を選び、必要なら画質・サイズ・背景を調整。", "変換して前後のサイズを比べ、個別またはZIPで保存。"], detected: "判定", clear: "クリア" },
  ko: { quota: "매일 1회 무료(여러 장을 한 번에 변환해도 1회). 이후에는 툴패스로 100개 이상 도구를 마음껏 쓰는 것이 이득입니다.", local: "모두 브라우저에서 변환되며 이미지는 업로드되지 않습니다. JPG·PNG·WebP·AVIF·BMP·GIF·TIFF·HEIC·SVG·ICO 지원, 실제 형식 자동 인식.", output: "변환 형식", perFile: "파일별 변경 가능", quality: "화질", scale: "크기 비율", maxWidth: "최대 너비", noLimit: "제한 없음", background: "투명 영역 배경", transparent: "투명 유지", white: "흰색", black: "검은색", custom: "색상 선택", naming: "파일 이름", keepName: "같은 이름, 확장자만 변경", suffixName: "이름+형식 접미사", numberedName: "접두사+번호", run: "변환 시작", busy: "변환 중…", download: "다운로드", downloadZip: "ZIP으로 모두 받기", before: "변환 전", after: "변환 후", bigger: "커짐", smaller: "작아짐", inflateWarn: "이 이미지는 오히려 커졌습니다. 사진을 PNG로 바꾸면 흔합니다. JPG나 WebP가 보통 훨씬 작습니다.", compressLink: "이미지 압축으로 줄이기", retrySmaller: "WebP로 다시 시도", failed: "변환하지 못했습니다. 다른 파일이나 형식을 시도하세요.", unsupportedOut: "이 브라우저에서는 해당 형식을 만들 수 없습니다. JPG·PNG·WebP를 시도하세요.", gifNote: "첫 프레임만", inputOnly: "GIF·TIFF·HEIC는 입력만 가능하며 브라우저에서 생성할 수 없어 출력에 없습니다.", steps: ["이미지를 끌어다 놓으세요. 형식이 섞여도 최대 50장까지 가능합니다.", "변환할 형식을 고르고 필요하면 화질·크기·배경을 조정하세요.", "변환 후 전후 크기를 비교하고 개별 또는 ZIP으로 받으세요."], detected: "인식됨", clear: "지우기" },
  fr: { quota: "Une conversion gratuite par jour (un lot entier compte pour une). Ensuite, le pass tout-en-un débloque plus de 100 outils, bien plus avantageux.", local: "Tout se convertit dans votre navigateur, sans envoi. JPG, PNG, WebP, AVIF, BMP, GIF, TIFF, HEIC, SVG et ICO, format réel détecté automatiquement.", output: "Convertir en", perFile: "modifiable par fichier", quality: "Qualité", scale: "Échelle", maxWidth: "Largeur max", noLimit: "Sans limite", background: "Fond de transparence", transparent: "Garder la transparence", white: "Blanc", black: "Noir", custom: "Couleur libre", naming: "Nom des fichiers", keepName: "Même nom, nouvelle extension", suffixName: "Nom + suffixe de format", numberedName: "Préfixe + numéro", run: "Convertir", busy: "Conversion…", download: "Télécharger", downloadZip: "Tout télécharger en ZIP", before: "Avant", after: "Après", bigger: "plus grand", smaller: "plus petit", inflateWarn: "Celui-ci a grossi. Les photos en PNG font souvent cela ; JPG ou WebP est bien plus léger.", compressLink: "Le réduire avec Compression d'image", retrySmaller: "Réessayer en WebP", failed: "Conversion impossible pour ce fichier. Essayez un autre fichier ou format.", unsupportedOut: "Ce navigateur ne peut pas créer ce format. Essayez JPG, PNG ou WebP.", gifNote: "première image seulement", inputOnly: "GIF, TIFF et HEIC sont acceptés en entrée ; les navigateurs ne savent pas les créer.", steps: ["Déposez les images, formats mélangés acceptés, jusqu'à 50.", "Choisissez le format cible ; ajustez qualité, échelle et fond si besoin.", "Convertissez, comparez les tailles, téléchargez un par un ou en ZIP."], detected: "détecté", clear: "Effacer" },
  de: { quota: "Eine kostenlose Konvertierung pro Tag (ein ganzer Stapel zählt einmal). Danach schaltet der All-Tools-Pass über 100 Werkzeuge frei – deutlich günstiger.", local: "Alles wird im Browser konvertiert, nichts wird hochgeladen. JPG, PNG, WebP, AVIF, BMP, GIF, TIFF, HEIC, SVG und ICO, echtes Format wird erkannt.", output: "Konvertieren zu", perFile: "pro Datei änderbar", quality: "Qualität", scale: "Skalierung", maxWidth: "Max. Breite", noLimit: "Keine Grenze", background: "Hintergrund für Transparenz", transparent: "Transparenz behalten", white: "Weiß", black: "Schwarz", custom: "Eigene Farbe", naming: "Dateinamen", keepName: "Gleicher Name, neue Endung", suffixName: "Name + Format-Suffix", numberedName: "Präfix + Nummer", run: "Konvertieren", busy: "Konvertierung…", download: "Herunterladen", downloadZip: "Alle als ZIP laden", before: "Vorher", after: "Nachher", bigger: "größer", smaller: "kleiner", inflateWarn: "Diese Datei wurde größer. Fotos als PNG tun das oft – JPG oder WebP ist meist viel kleiner.", compressLink: "Mit Bildkomprimierung verkleinern", retrySmaller: "Als WebP erneut versuchen", failed: "Diese Datei konnte nicht konvertiert werden. Andere Datei oder Format versuchen.", unsupportedOut: "Dieser Browser kann das Format nicht erstellen. JPG, PNG oder WebP versuchen.", gifNote: "nur erstes Bild", inputOnly: "GIF, TIFF und HEIC gehen als Eingabe; Browser können sie nicht erzeugen.", steps: ["Bilder hierher ziehen – gemischte Formate, bis zu 50 Stück.", "Zielformat wählen; Qualität, Skalierung und Hintergrund bei Bedarf anpassen.", "Konvertieren, Größen vergleichen, einzeln oder als ZIP laden."], detected: "erkannt", clear: "Leeren" },
  es: { quota: "Una conversión gratis al día (un lote entero cuenta una vez). Después, el pase completo desbloquea más de 100 herramientas, mucho más rentable.", local: "Todo se convierte en tu navegador, sin subir nada. JPG, PNG, WebP, AVIF, BMP, GIF, TIFF, HEIC, SVG e ICO, con detección del formato real.", output: "Convertir a", perFile: "ajustable por archivo", quality: "Calidad", scale: "Escala", maxWidth: "Ancho máximo", noLimit: "Sin límite", background: "Fondo de transparencia", transparent: "Mantener transparencia", white: "Blanco", black: "Negro", custom: "Color libre", naming: "Nombre de archivos", keepName: "Mismo nombre, nueva extensión", suffixName: "Nombre + sufijo de formato", numberedName: "Prefijo + número", run: "Convertir", busy: "Convirtiendo…", download: "Descargar", downloadZip: "Descargar todo en ZIP", before: "Antes", after: "Después", bigger: "más grande", smaller: "más pequeño", inflateWarn: "Este archivo creció. Las fotos a PNG suelen hacerlo; JPG o WebP es mucho más ligero.", compressLink: "Reducirlo con Comprimir imagen", retrySmaller: "Reintentar como WebP", failed: "No se pudo convertir este archivo. Prueba otro archivo o formato.", unsupportedOut: "Este navegador no puede crear ese formato. Prueba JPG, PNG o WebP.", gifNote: "solo el primer fotograma", inputOnly: "GIF, TIFF y HEIC sirven de entrada; los navegadores no pueden crearlos.", steps: ["Suelta las imágenes, formatos mezclados, hasta 50.", "Elige el formato destino; ajusta calidad, escala y fondo si hace falta.", "Convierte, compara tamaños y descarga uno a uno o en ZIP."], detected: "detectado", clear: "Limpiar" },
  pt: { quota: "Uma conversão grátis por dia (um lote inteiro conta uma vez). Depois, o passe completo libera mais de 100 ferramentas, bem mais vantajoso.", local: "Tudo converte no seu navegador, sem enviar nada. JPG, PNG, WebP, AVIF, BMP, GIF, TIFF, HEIC, SVG e ICO, com detecção do formato real.", output: "Converter para", perFile: "ajustável por arquivo", quality: "Qualidade", scale: "Escala", maxWidth: "Largura máxima", noLimit: "Sem limite", background: "Fundo da transparência", transparent: "Manter transparência", white: "Branco", black: "Preto", custom: "Cor livre", naming: "Nome dos arquivos", keepName: "Mesmo nome, nova extensão", suffixName: "Nome + sufixo de formato", numberedName: "Prefixo + número", run: "Converter", busy: "Convertendo…", download: "Baixar", downloadZip: "Baixar tudo em ZIP", before: "Antes", after: "Depois", bigger: "maior", smaller: "menor", inflateWarn: "Este arquivo cresceu. Fotos para PNG costumam fazer isso; JPG ou WebP é bem mais leve.", compressLink: "Reduzir com Comprimir imagem", retrySmaller: "Tentar como WebP", failed: "Não foi possível converter este arquivo. Tente outro arquivo ou formato.", unsupportedOut: "Este navegador não consegue criar esse formato. Tente JPG, PNG ou WebP.", gifNote: "só o primeiro quadro", inputOnly: "GIF, TIFF e HEIC servem de entrada; navegadores não conseguem criá-los.", steps: ["Solte as imagens, formatos misturados, até 50.", "Escolha o formato de destino; ajuste qualidade, escala e fundo se precisar.", "Converta, compare os tamanhos e baixe um a um ou em ZIP."], detected: "detectado", clear: "Limpar" },
  ar: { quota: "تحويل مجاني واحد يوميًا (الدفعة كاملة تُحسب مرة). بعدها تفتح باقة الأدوات أكثر من 100 أداة، وهي أوفر بكثير.", local: "كل شيء يتحول داخل متصفحك دون رفع. يدعم JPG وPNG وWebP وAVIF وBMP وGIF وTIFF وHEIC وSVG وICO مع كشف الصيغة الحقيقية.", output: "التحويل إلى", perFile: "قابل للتعديل لكل ملف", quality: "الجودة", scale: "المقياس", maxWidth: "أقصى عرض", noLimit: "بدون حد", background: "خلفية الشفافية", transparent: "إبقاء الشفافية", white: "أبيض", black: "أسود", custom: "لون مخصص", naming: "تسمية الملفات", keepName: "نفس الاسم بامتداد جديد", suffixName: "الاسم + لاحقة الصيغة", numberedName: "بادئة + رقم", run: "ابدأ التحويل", busy: "جارٍ التحويل…", download: "تنزيل", downloadZip: "تنزيل الكل ZIP", before: "قبل", after: "بعد", bigger: "أكبر", smaller: "أصغر", inflateWarn: "هذا الملف كبر حجمه. الصور إلى PNG تفعل ذلك غالبًا؛ JPG أو WebP أصغر بكثير.", compressLink: "تصغيره بأداة ضغط الصور", retrySmaller: "إعادة المحاولة WebP", failed: "تعذر تحويل هذا الملف. جرّب ملفًا أو صيغة أخرى.", unsupportedOut: "لا يستطيع هذا المتصفح إنشاء تلك الصيغة. جرّب JPG أو PNG أو WebP.", gifNote: "الإطار الأول فقط", inputOnly: "GIF وTIFF وHEIC للإدخال فقط؛ المتصفحات لا تستطيع إنشاءها.", steps: ["اسحب الصور هنا، صيغ مختلطة حتى 50 صورة.", "اختر صيغة الهدف واضبط الجودة والمقياس والخلفية عند الحاجة.", "حوّل وقارن الأحجام ثم نزّل منفردًا أو ZIP."], detected: "تم كشفه", clear: "مسح" },
};

type Item = {
  file: File; format: ImageFormatId; output: OutputFormatId;
  result?: { blob: Blob; name: string; width: number; height: number; sourceWidth: number; sourceHeight: number };
  error?: string;
};

const fmtSize = (n: number) => n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(2)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

export default function ImageConverterWorkbench() {
  const { lang } = useLingxiLang();
  const c = D[lang] ?? D.en;
  const [items, setItems] = useState<Item[]>([]);
  const [output, setOutput] = useState<OutputFormatId>("jpeg");
  const [quality, setQuality] = useState(0.92);
  const [scale, setScale] = useState(100);
  const [maxWidth, setMaxWidth] = useState(0);
  const [background, setBackground] = useState("transparent");
  const [customColor, setCustomColor] = useState("#ffffff");
  const [naming, setNaming] = useState<"keep" | "suffix" | "numbered">("keep");
  const [prefix, setPrefix] = useState("image");
  const [busy, setBusy] = useState(false);
  const thumbs = useRef<Map<string, string>>(new Map());
  const [, force] = useState(0);

  const files = useMemo(() => items.map(i => i.file), [items]);

  useEffect(() => () => { thumbs.current.forEach(u => URL.revokeObjectURL(u)); }, []);

  async function onFiles(next: File[]) {
    const detected = await Promise.all(next.map(async file => {
      const format = await detectImageFormat(file);
      return { file, format, output } as Item;
    }));
    setItems(detected);
  }

  function thumb(file: File, format: ImageFormatId) {
    if (["heic", "heif", "tiff"].includes(format)) return null;
    const key = `${file.name}-${file.size}-${file.lastModified}`;
    if (!thumbs.current.has(key)) thumbs.current.set(key, URL.createObjectURL(file));
    return thumbs.current.get(key)!;
  }

  function resultName(item: Item, index: number) {
    const ext = OUTPUT_FORMATS.find(f => f.id === item.output)!.ext;
    const base = item.file.name.replace(/\.[^.]+$/, "") || "image";
    if (naming === "suffix") return `${base}-${ext}.${ext}`;
    if (naming === "numbered") return `${prefix || "image"}-${String(index + 1).padStart(2, "0")}.${ext}`;
    return `${base}.${ext}`;
  }

  async function convertOne(item: Item, index: number, override?: OutputFormatId): Promise<Item> {
    const out = override ?? item.output;
    try {
      const r = await convertImageFormat(item.file, item.format, {
        output: out, quality, scalePercent: scale, maxWidth,
        background: background === "custom" ? customColor : background,
      });
      return { ...item, output: out, error: undefined, result: { ...r, name: resultName({ ...item, output: out }, index) } };
    } catch (e) {
      const msg = e instanceof Error && e.message === "IMAGE_OUTPUT_FORMAT_UNSUPPORTED" ? c.unsupportedOut : c.failed;
      return { ...item, output: out, result: undefined, error: msg };
    }
  }

  async function run() {
    setBusy(true);
    const next: Item[] = [];
    for (let i = 0; i < items.length; i++) {
      next.push(await convertOne(items[i], i));
      setItems([...next, ...items.slice(i + 1)]);
    }
    setBusy(false);
    force(x => x + 1);
  }

  async function retrySmaller(index: number) {
    setBusy(true);
    const updated = await convertOne(items[index], index, "webp");
    setItems(items.map((it, i) => i === index ? updated : it));
    setBusy(false);
  }

  async function downloadZip() {
    const done = items.filter(i => i.result);
    if (!done.length) return;
    const { filesToZip } = await import("@/lib/tools/shared/batch-files");
    const archive = await filesToZip(done.map(i => ({
      name: i.result!.name, blob: i.result!.blob, mime: i.result!.blob.type, size: i.result!.blob.size,
    })));
    await downloadBlob(archive.blob, archive.name);
  }

  const doneCount = items.filter(i => i.result).length;
  const totalBefore = items.reduce((s, i) => s + i.file.size, 0);
  const totalAfter = items.reduce((s, i) => s + (i.result?.blob.size ?? 0), 0);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-4 py-3 text-sm leading-6">
        <p>{c.local}</p>
        <p className="mt-1 text-[var(--lx-muted)]">{c.quota}</p>
      </div>

      <FileDropzone
        accept="image/*,.heic,.heif,.tif,.tiff,.avif,.bmp,.ico,.jfif"
        multiple append maxFiles={50} maxSizeMB={40}
        files={files} onChange={onFiles} disabled={busy} kind="image"
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="block text-sm">{c.output} <span className="text-[var(--lx-muted)]">({c.perFile})</span>
          <select value={output} disabled={busy} onChange={e => {
            const v = e.target.value as OutputFormatId;
            setOutput(v);
            setItems(items.map(i => ({ ...i, output: v, result: undefined, error: undefined })));
          }} className="mt-1 block w-full rounded-lg border bg-[var(--lx-panel)] px-3 py-2">
            {OUTPUT_FORMATS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
        </label>
        <label className="block text-sm">{c.quality} {Math.round(quality * 100)}%
          <input type="range" min="0.4" max="1" step="0.02" value={quality} disabled={busy}
            onChange={e => setQuality(Number(e.target.value))} className="mt-2 block w-full" />
        </label>
        <label className="block text-sm">{c.scale} {scale}%
          <input type="range" min="10" max="200" step="5" value={scale} disabled={busy}
            onChange={e => setScale(Number(e.target.value))} className="mt-2 block w-full" />
        </label>
        <label className="block text-sm">{c.maxWidth}
          <select value={maxWidth} disabled={busy} onChange={e => setMaxWidth(Number(e.target.value))}
            className="mt-1 block w-full rounded-lg border bg-[var(--lx-panel)] px-3 py-2">
            <option value={0}>{c.noLimit}</option>
            {[800, 1280, 1920, 2560, 3840].map(w => <option key={w} value={w}>{w}px</option>)}
          </select>
        </label>
        <label className="block text-sm">{c.background}
          <span className="mt-1 flex gap-2">
            <select value={background} disabled={busy} onChange={e => setBackground(e.target.value)}
              className="block w-full rounded-lg border bg-[var(--lx-panel)] px-3 py-2">
              <option value="transparent">{c.transparent}</option>
              <option value="#ffffff">{c.white}</option>
              <option value="#000000">{c.black}</option>
              <option value="custom">{c.custom}</option>
            </select>
            {background === "custom" && (
              <input type="color" value={customColor} disabled={busy}
                onChange={e => setCustomColor(e.target.value)} className="h-10 w-12 shrink-0" />
            )}
          </span>
        </label>
        <label className="block text-sm">{c.naming}
          <span className="mt-1 flex gap-2">
            <select value={naming} disabled={busy} onChange={e => setNaming(e.target.value as typeof naming)}
              className="block w-full rounded-lg border bg-[var(--lx-panel)] px-3 py-2">
              <option value="keep">{c.keepName}</option>
              <option value="suffix">{c.suffixName}</option>
              <option value="numbered">{c.numberedName}</option>
            </select>
            {naming === "numbered" && (
              <input value={prefix} disabled={busy} onChange={e => setPrefix(e.target.value)}
                className="w-24 shrink-0 rounded-lg border bg-[var(--lx-panel)] px-2 py-2" />
            )}
          </span>
        </label>
      </div>
      <p className="text-xs text-[var(--lx-muted)]">{c.inputOnly}</p>

      {!!items.length && (
        <ul className="divide-y divide-[var(--lx-line)] rounded-2xl border border-[var(--lx-line)]">
          {items.map((item, index) => {
            const url = thumb(item.file, item.format);
            const ratio = item.result ? item.result.blob.size / item.file.size : 0;
            const inflated = item.result && ratio > 1.5;
            return (
              <li key={index} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                {url
                  ? <img src={url} alt="" className="h-12 w-12 rounded-lg object-cover" />
                  : <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--lx-soft)] text-xs">{FORMAT_LABEL[item.format]}</span>}
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{item.file.name}</span>
                  <span className="text-[var(--lx-muted)]">
                    {c.detected} {FORMAT_LABEL[item.format]}
                    {item.format === "gif" ? ` · ${c.gifNote}` : ""}
                    {" · "}{c.before} {fmtSize(item.file.size)}
                    {item.result && <> → {c.after} {fmtSize(item.result.blob.size)}
                      {" "}({ratio >= 1 ? "+" : ""}{Math.round((ratio - 1) * 100)}% {ratio >= 1 ? c.bigger : c.smaller})
                      {" · "}{item.result.sourceWidth}×{item.result.sourceHeight} → {item.result.width}×{item.result.height}</>}
                  </span>
                  {inflated && (
                    <span className="mt-1 block text-[var(--lx-danger)]">
                      {c.inflateWarn}{" "}
                      <button type="button" disabled={busy} onClick={() => retrySmaller(index)} className="underline">{c.retrySmaller}</button>
                      {" · "}<Link href="/tools/compress-image" className="underline">{c.compressLink}</Link>
                    </span>
                  )}
                  {item.error && <span role="alert" className="mt-1 block text-[var(--lx-danger)]">{item.error}</span>}
                </span>
                <select value={item.output} disabled={busy} aria-label={c.output}
                  onChange={e => setItems(items.map((it, i) => i === index
                    ? { ...it, output: e.target.value as OutputFormatId, result: undefined, error: undefined } : it))}
                  className="rounded-lg border bg-[var(--lx-panel)] px-2 py-1.5">
                  {OUTPUT_FORMATS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                </select>
                {item.result && (
                  <button type="button" onClick={() => downloadBlob(item.result!.blob, item.result!.name)}
                    className="rounded-lg border border-[var(--lx-line)] px-3 py-1.5">{c.download}</button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={!items.length || busy} onClick={run}
          className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-40">
          {busy ? c.busy : `${c.run}${items.length ? ` (${items.length})` : ""}`}
        </button>
        {doneCount > 1 && (
          <button type="button" disabled={busy} onClick={downloadZip}
            className="rounded-xl border border-[var(--lx-line)] px-5 py-2.5 text-sm">{c.downloadZip}</button>
        )}
        {!!items.length && (
          <button type="button" disabled={busy} onClick={() => setItems([])}
            className="text-sm text-[var(--lx-muted)] underline">{c.clear}</button>
        )}
        {doneCount > 0 && (
          <span className="text-sm text-[var(--lx-muted)]">
            {c.before} {fmtSize(totalBefore)} → {c.after} {fmtSize(totalAfter)}
          </span>
        )}
      </div>

      <ol className="list-decimal space-y-1 pl-5 text-sm leading-6 text-[var(--lx-muted)]">
        {c.steps.map((s, i) => <li key={i}>{s}</li>)}
      </ol>
    </div>
  );
}
