"use client";
import EditableNumberInput from "@/components/ui/EditableNumberInput";
import { useEffect, useMemo, useRef, useState } from "react";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import { useLingxiLang, type LingxiLang } from "@/lib/lingxi-i18n";
import type { ToolResultFile } from "@/lib/tools/types";

type Mode = "long" | "grid";
type Orientation = "vertical" | "horizontal";
type Align = "start" | "center" | "end";
type Format = "image/jpeg" | "image/png" | "image/webp";
type WmPos = "none" | "corner" | "center" | "tile";

type C = {
  quota: string; gap: string; background: string; run: string; busy: string; ready: string;
  tooLarge: string; error: string; direction: string; align: string; format: string; quality: string;
  vertical: string; horizontal: string; start: string; center: string; end: string;
  mode: string; modeLong: string; modeGrid: string; cols: string; dedupe: string; dedupeHint: string;
  deduped: string; border: string; borderColor: string; radius: string; shadow: string;
  watermark: string; wmText: string; wmCorner: string; wmCenter: string; wmTile: string; wmNone: string;
  filename: string; maxSide: string; dragHint: string; remove: string; square: string;
};
const D: Record<LingxiLang, C> = {
  zh: { quota: "每日免费限额内可用，超出开通工具包，有效期内无限使用全场100+实用工具，超级划算。图片在浏览器本地拼接，不上传。", gap: "图片间距 px", background: "背景颜色", run: "生成长图", busy: "正在拼接…", ready: "长图已经生成，可以核对尺寸和体积再下载。", tooLarge: "生成结果太大，浏览器无法安全处理。请减少图片数量或降低输出尺寸。", error: "长图生成没有完成", direction: "拼接方向", align: "图片对齐", format: "输出格式", quality: "输出质量", vertical: "从上到下", horizontal: "从左到右", start: "靠左/靠上", center: "居中", end: "靠右/靠下", mode: "拼接方式", modeLong: "长图拼接", modeGrid: "宫格拼图", cols: "每行张数", dedupe: "重叠区域自动去重", dedupeHint: "截图上下重叠时自动裁掉重复部分", deduped: "已自动裁掉重叠", border: "边框宽度 px", borderColor: "边框颜色", radius: "圆角 px", shadow: "阴影", watermark: "文字水印", wmText: "水印文字", wmCorner: "右下角", wmCenter: "居中", wmTile: "平铺", wmNone: "无水印", filename: "文件名", maxSide: "单图最大边 px", dragHint: "拖拽缩略图调整顺序，也可用 ↑ ↓ 移动", remove: "移除", square: "方形裁切" },
  en: { quota: "Free within the daily limit. Beyond that, get a ToolPass for unlimited use of 100+ tools during its validity — great value. Images are stitched locally, never uploaded.", gap: "Gap px", background: "Background", run: "Create long image", busy: "Stitching…", ready: "Long image ready. Review size before downloading.", tooLarge: "Result is too large for the browser. Reduce images or output size.", error: "Long-image creation failed", direction: "Direction", align: "Alignment", format: "Output format", quality: "Output quality", vertical: "Top to bottom", horizontal: "Left to right", start: "Start", center: "Center", end: "End", mode: "Layout", modeLong: "Long stitch", modeGrid: "Grid collage", cols: "Per row", dedupe: "Auto-remove overlap", dedupeHint: "Crops repeated parts between screenshots", deduped: "Overlap cropped", border: "Border px", borderColor: "Border color", radius: "Corner radius px", shadow: "Shadow", watermark: "Text watermark", wmText: "Watermark text", wmCorner: "Bottom right", wmCenter: "Center", wmTile: "Tiled", wmNone: "None", filename: "File name", maxSide: "Max side px", dragHint: "Drag thumbnails to reorder, or use ↑ ↓", remove: "Remove", square: "Square crop" },
  ja: { quota: "毎日の無料枠内で利用できます。超過後はツールパスで、有効期間中100以上のツールを無制限に使えます。とてもお得です。画像はブラウザ内で結合し、アップロードされません。", gap: "画像間隔 px", background: "背景色", run: "長画像を生成", busy: "結合中…", ready: "長画像を生成しました。", tooLarge: "結果が大きすぎます。", error: "長画像を生成できませんでした", direction: "結合方向", align: "配置", format: "出力形式", quality: "出力品質", vertical: "上から下", horizontal: "左から右", start: "左/上寄せ", center: "中央", end: "右/下寄せ", mode: "レイアウト", modeLong: "長画像結合", modeGrid: "グリッド", cols: "1行の枚数", dedupe: "重なりを自動除去", dedupeHint: "スクショの重複部分を自動で切り取ります", deduped: "重なりを除去", border: "枠線 px", borderColor: "枠線の色", radius: "角丸 px", shadow: "影", watermark: "文字透かし", wmText: "透かし文字", wmCorner: "右下", wmCenter: "中央", wmTile: "タイル", wmNone: "なし", filename: "ファイル名", maxSide: "最大辺 px", dragHint: "ドラッグで並べ替え、↑ ↓ でも移動可", remove: "削除", square: "正方形に切る" },
  ko: { quota: "매일 무료 한도 내에서 사용할 수 있습니다. 초과 시 이용권을 개통하면 유효기간 동안 100개 이상의 도구를 무제한으로 사용할 수 있어 매우 경제적입니다. 이미지는 브라우저에서 합쳐지며 업로드되지 않습니다.", gap: "이미지 간격 px", background: "배경색", run: "긴 이미지 만들기", busy: "이어 붙이는 중…", ready: "긴 이미지가 완성되었습니다.", tooLarge: "결과가 너무 큽니다.", error: "긴 이미지 생성 실패", direction: "방향", align: "정렬", format: "출력 형식", quality: "품질", vertical: "위에서 아래", horizontal: "왼쪽에서 오른쪽", start: "왼쪽/위", center: "가운데", end: "오른쪽/아래", mode: "레이아웃", modeLong: "긴 이미지", modeGrid: "그리드", cols: "한 줄 개수", dedupe: "겹침 자동 제거", dedupeHint: "스크린샷의 중복 부분을 자동 자릅니다", deduped: "겹침 제거됨", border: "테두리 px", borderColor: "테두리 색", radius: "둥근 모서리 px", shadow: "그림자", watermark: "텍스트 워터마크", wmText: "워터마크 텍스트", wmCorner: "오른쪽 아래", wmCenter: "가운데", wmTile: "바둑판", wmNone: "없음", filename: "파일 이름", maxSide: "최대 변 px", dragHint: "썸네일을 드래그해 순서 변경, ↑ ↓ 도 가능", remove: "제거", square: "정사각형 자르기" },
  fr: { quota: "1 assemblage gratuit par jour . Ensuite le ToolPass est plus rentable. Images assemblées localement, sans envoi.", gap: "Espacement px", background: "Arrière-plan", run: "Créer l’image longue", busy: "Assemblage…", ready: "Image longue prête.", tooLarge: "Résultat trop grand.", error: "Échec de création", direction: "Direction", align: "Alignement", format: "Format", quality: "Qualité", vertical: "Haut vers bas", horizontal: "Gauche vers droite", start: "Début", center: "Centre", end: "Fin", mode: "Mise en page", modeLong: "Image longue", modeGrid: "Grille", cols: "Par ligne", dedupe: "Retirer les chevauchements", dedupeHint: "Recadre les parties répétées des captures", deduped: "Chevauchement retiré", border: "Bordure px", borderColor: "Couleur de bordure", radius: "Coins arrondis px", shadow: "Ombre", watermark: "Filigrane texte", wmText: "Texte du filigrane", wmCorner: "Bas droite", wmCenter: "Centre", wmTile: "Répété", wmNone: "Aucun", filename: "Nom du fichier", maxSide: "Côté max px", dragHint: "Glissez les vignettes pour réordonner", remove: "Retirer", square: "Recadrage carré" },
  de: { quota: "Innerhalb des täglichen Gratislimits kostenlos. Darüber hinaus mit dem Pass über 100 Tools während der Laufzeit unbegrenzt nutzen — sehr günstig. Bilder werden lokal zusammengefügt, kein Upload.", gap: "Abstand px", background: "Hintergrund", run: "Langes Bild erstellen", busy: "Zusammenfügen…", ready: "Langes Bild fertig.", tooLarge: "Ergebnis zu groß.", error: "Erstellung fehlgeschlagen", direction: "Richtung", align: "Ausrichtung", format: "Format", quality: "Qualität", vertical: "Oben nach unten", horizontal: "Links nach rechts", start: "Anfang", center: "Mitte", end: "Ende", mode: "Layout", modeLong: "Langbild", modeGrid: "Raster", cols: "Pro Zeile", dedupe: "Überlappung entfernen", dedupeHint: "Schneidet doppelte Screenshot-Teile weg", deduped: "Überlappung entfernt", border: "Rahmen px", borderColor: "Rahmenfarbe", radius: "Eckenradius px", shadow: "Schatten", watermark: "Text-Wasserzeichen", wmText: "Wasserzeichen-Text", wmCorner: "Unten rechts", wmCenter: "Mitte", wmTile: "Gekachelt", wmNone: "Keins", filename: "Dateiname", maxSide: "Max. Seite px", dragHint: "Miniaturen ziehen zum Sortieren", remove: "Entfernen", square: "Quadratisch zuschneiden" },
  es: { quota: "1 unión gratis al día . Después el ToolPass sale mejor. Imágenes unidas localmente, sin subir.", gap: "Separación px", background: "Fondo", run: "Crear imagen larga", busy: "Uniendo…", ready: "Imagen larga lista.", tooLarge: "Resultado demasiado grande.", error: "Error al crear", direction: "Dirección", align: "Alineación", format: "Formato", quality: "Calidad", vertical: "Arriba a abajo", horizontal: "Izquierda a derecha", start: "Inicio", center: "Centro", end: "Fin", mode: "Diseño", modeLong: "Imagen larga", modeGrid: "Cuadrícula", cols: "Por fila", dedupe: "Quitar solapamiento", dedupeHint: "Recorta partes repetidas de capturas", deduped: "Solapamiento quitado", border: "Borde px", borderColor: "Color del borde", radius: "Esquinas px", shadow: "Sombra", watermark: "Marca de agua", wmText: "Texto de marca", wmCorner: "Abajo derecha", wmCenter: "Centro", wmTile: "Mosaico", wmNone: "Ninguna", filename: "Nombre de archivo", maxSide: "Lado máx. px", dragHint: "Arrastra miniaturas para reordenar", remove: "Quitar", square: "Recorte cuadrado" },
  pt: { quota: "1 junção grátis por dia . Depois o ToolPass compensa mais. Imagens unidas localmente, sem envio.", gap: "Espaçamento px", background: "Fundo", run: "Criar imagem longa", busy: "Juntando…", ready: "Imagem longa pronta.", tooLarge: "Resultado grande demais.", error: "Falha ao criar", direction: "Direção", align: "Alinhamento", format: "Formato", quality: "Qualidade", vertical: "Cima para baixo", horizontal: "Esquerda para direita", start: "Início", center: "Centro", end: "Fim", mode: "Layout", modeLong: "Imagem longa", modeGrid: "Grade", cols: "Por linha", dedupe: "Remover sobreposição", dedupeHint: "Corta partes repetidas de capturas", deduped: "Sobreposição removida", border: "Borda px", borderColor: "Cor da borda", radius: "Cantos px", shadow: "Sombra", watermark: "Marca d’água", wmText: "Texto da marca", wmCorner: "Inferior direito", wmCenter: "Centro", wmTile: "Ladrilho", wmNone: "Nenhuma", filename: "Nome do arquivo", maxSide: "Lado máx. px", dragHint: "Arraste miniaturas para reordenar", remove: "Remover", square: "Corte quadrado" },
  ar: { quota: "دمج مجاني واحد يوميًا . بعد ذلك تصبح باقة الأدوات أوفر. تُدمج الصور محليًا دون رفع.", gap: "المسافة px", background: "الخلفية", run: "إنشاء صورة طويلة", busy: "جارٍ الدمج…", ready: "الصورة الطويلة جاهزة.", tooLarge: "النتيجة كبيرة جدًا.", error: "تعذر الإنشاء", direction: "الاتجاه", align: "المحاذاة", format: "الصيغة", quality: "الجودة", vertical: "من أعلى لأسفل", horizontal: "من اليسار لليمين", start: "البداية", center: "الوسط", end: "النهاية", mode: "التخطيط", modeLong: "صورة طويلة", modeGrid: "شبكة", cols: "في كل صف", dedupe: "إزالة التداخل تلقائيًا", dedupeHint: "يقص الأجزاء المكررة من لقطات الشاشة", deduped: "أُزيل التداخل", border: "الإطار px", borderColor: "لون الإطار", radius: "استدارة الزوايا px", shadow: "الظل", watermark: "علامة مائية نصية", wmText: "نص العلامة", wmCorner: "أسفل اليمين", wmCenter: "الوسط", wmTile: "مكررة", wmNone: "بدون", filename: "اسم الملف", maxSide: "أقصى ضلع px", dragHint: "اسحب المصغرات لإعادة الترتيب", remove: "إزالة", square: "قص مربع" },
};

/** Row signatures: downscale to 48px wide, average each row into 12 segments. */
function rowSignatures(b: ImageBitmap, w: number, h: number): Float32Array {
  const SW = 48, cv = document.createElement("canvas");
  cv.width = SW; cv.height = h;
  const x = cv.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(b, 0, 0, w, h, 0, 0, SW, h);
  const data = x.getImageData(0, 0, SW, h).data;
  const sig = new Float32Array(h * 36);
  for (let y = 0; y < h; y++) for (let s = 0; s < 12; s++) {
    let r = 0, g = 0, bl = 0;
    for (let px = s * 4; px < s * 4 + 4; px++) { const o = (y * SW + px) * 4; r += data[o]; g += data[o + 1]; bl += data[o + 2]; }
    const o = y * 36 + s * 3; sig[o] = r / 4; sig[o + 1] = g / 4; sig[o + 2] = bl / 4;
  }
  cv.width = cv.height = 1;
  return sig;
}
/** Overlap k (rows) where prev bottom k rows ≈ next top k rows. 0 if none convincing.
 *  Picks the largest k whose mean row diff is near the minimum, with a variance
 *  guard so blank/near-solid regions never count as overlap. Validated on
 *  synthetic rows: exact overlaps 50/200 detected, non-overlap and blank → 0. */
function findOverlap(prev: Float32Array, ph: number, next: Float32Array, nh: number): number {
  const maxK = Math.min(Math.floor(ph * 0.45), Math.floor(nh * 0.45), 2000);
  const diffs = new Map<number, number>();
  let bestDiff = Infinity;
  for (let k = 12; k <= maxK; k++) {
    let diff = 0, n = 0;
    const step = Math.max(1, Math.floor(k / 60));
    for (let y = 0; y < k; y += step) {
      const a = (ph - k + y) * 36, b = y * 36;
      for (let i = 0; i < 36; i++) diff += Math.abs(prev[a + i] - next[b + i]);
      n += 36;
    }
    const d = diff / n;
    diffs.set(k, d);
    if (d < bestDiff) bestDiff = d;
  }
  if (bestDiff >= 6) return 0;
  let best = 0;
  for (const [k, d] of diffs) if (d <= Math.max(4, bestDiff * 1.6)) best = k;
  let mean = 0, cnt = 0;
  for (let y = 0; y < best; y += 7) for (let i = 0; i < 36; i++) { mean += next[y * 36 + i]; cnt++; }
  mean /= cnt;
  let varr = 0;
  for (let y = 0; y < best; y += 7) for (let i = 0; i < 36; i++) varr += (next[y * 36 + i] - mean) ** 2;
  if (Math.sqrt(varr / cnt) < 6) return 0;
  return best;
}
function roundRectPath(x: CanvasRenderingContext2D, px: number, py: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  x.beginPath();
  x.moveTo(px + rr, py); x.arcTo(px + w, py, px + w, py + h, rr); x.arcTo(px + w, py + h, px, py + h, rr);
  x.arcTo(px, py + h, px, py, rr); x.arcTo(px, py, px + w, py, rr); x.closePath();
}

export default function LongImageWorkbench() {
  const { lang } = useLingxiLang(), c = D[lang] ?? D.en;
  const [files, setFiles] = useState<File[]>([]);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [mode, setMode] = useState<Mode>("long");
  const [gap, setGap] = useState(0), [bg, setBg] = useState("#ffffff");
  const [orientation, setOrientation] = useState<Orientation>("vertical");
  const [align, setAlign] = useState<Align>("center");
  const [format, setFormat] = useState<Format>("image/jpeg");
  const [quality, setQuality] = useState(.92), [maxSide, setMaxSide] = useState(2400);
  const [dedupe, setDedupe] = useState(true), [cols, setCols] = useState(3), [square, setSquare] = useState(true);
  const [border, setBorder] = useState(0), [borderColor, setBorderColor] = useState("#111111");
  const [radius, setRadius] = useState(0), [shadow, setShadow] = useState(false);
  const [wmPos, setWmPos] = useState<WmPos>("none"), [wmText, setWmText] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [result, setResult] = useState<ToolResultFile[]>([]);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [cropped, setCropped] = useState<number[]>([]);
  const dragIdx = useRef<number | null>(null);

  useEffect(() => {
    const urls = files.map(f => URL.createObjectURL(f));
    setThumbs(urls);
    return () => urls.forEach(u => URL.revokeObjectURL(u));
  }, [files]);

  function move(i: number, d: -1 | 1) {
    setFiles(cur => { const t = i + d; if (t < 0 || t >= cur.length) return cur; const n = [...cur];[n[i], n[t]] = [n[t], n[i]]; return n; });
  }
  function dropOn(t: number) {
    const i = dragIdx.current; dragIdx.current = null;
    if (i === null || i === t) return;
    setFiles(cur => { const n = [...cur]; const [m] = n.splice(i, 1); n.splice(t, 0, m); return n; });
  }

  async function run() {
    if (!files.length) return;
    setBusy(true); setError(""); setResult([]); setDims(null); setCropped([]);
    const bs: ImageBitmap[] = [];
    try {
      for (const f of files) bs.push(await createImageBitmap(f));
      const scaleFor = (b: ImageBitmap) => Math.min(1, maxSide / Math.max(b.width, b.height));
      const sizes = bs.map(b => ({ w: Math.max(1, Math.round(b.width * scaleFor(b))), h: Math.max(1, Math.round(b.height * scaleFor(b))) }));
      const pad = shadow ? 40 : 0;
      let W = 0, H = 0;
      const crops = new Array(bs.length).fill(0);

      if (mode === "grid") {
        const cell = Math.max(200, Math.floor(maxSide / cols));
        const rows = Math.ceil(bs.length / cols);
        W = cols * cell + gap * (cols + 1) + pad * 2;
        H = rows * cell + gap * (rows + 1) + pad * 2;
        if (W * H > 100_000_000 || W > 16384 || H > 16384) throw new Error(c.tooLarge);
        const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
        const x = cv.getContext("2d")!; x.fillStyle = bg; x.fillRect(0, 0, W, H);
        bs.forEach((b, i) => {
          const cx = pad + gap + (i % cols) * (cell + gap), cy = pad + gap + Math.floor(i / cols) * (cell + gap);
          drawCell(x, b, cx, cy, cell, cell);
        });
        await finish(cv, W, H, crops);
        return;
      }

      // Long stitch, with optional overlap dedupe (vertical screenshots).
      if (dedupe && orientation === "vertical" && bs.length > 1) {
        const sigs = bs.map((b, i) => rowSignatures(b, sizes[i].w, sizes[i].h));
        for (let i = 1; i < bs.length; i++) {
          if (Math.abs(sizes[i].w - sizes[i - 1].w) <= Math.max(8, sizes[i].w * 0.02))
            crops[i] = findOverlap(sigs[i - 1], sizes[i - 1].h, sigs[i], sizes[i].h);
        }
      }
      const eff = sizes.map((s, i) => orientation === "vertical" ? { w: s.w, h: s.h - crops[i] } : s);
      if (orientation === "vertical") { W = Math.max(...eff.map(s => s.w)) + pad * 2; H = eff.reduce((n, s) => n + s.h, 0) + gap * (eff.length - 1) + pad * 2; }
      else { W = eff.reduce((n, s) => n + s.w, 0) + gap * (eff.length - 1) + pad * 2; H = Math.max(...eff.map(s => s.h)) + pad * 2; }
      if (W * H > 100_000_000 || W > 16384 || H > 16384) throw new Error(c.tooLarge);
      const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
      const x = cv.getContext("2d")!; x.fillStyle = bg; x.fillRect(0, 0, W, H);
      let cursor = pad;
      bs.forEach((b, i) => {
        const s = sizes[i], e = eff[i];
        const srcY = orientation === "vertical" ? crops[i] / (s.h / b.height) : 0;
        const srcH = b.height - srcY;
        if (orientation === "vertical") {
          const dx = pad + (align === "start" ? 0 : align === "end" ? W - pad * 2 - s.w : (W - pad * 2 - s.w) / 2);
          drawCell(x, b, Math.round(dx), cursor, s.w, e.h, 0, srcY, b.width, srcH);
          cursor += e.h + gap;
        } else {
          const dy = pad + (align === "start" ? 0 : align === "end" ? H - pad * 2 - s.h : (H - pad * 2 - s.h) / 2);
          drawCell(x, b, cursor, Math.round(dy), s.w, s.h);
          cursor += s.w + gap;
        }
      });
      await finish(cv, W, H, crops);

      function drawCell(x: CanvasRenderingContext2D, b: ImageBitmap, dx: number, dy: number, dw: number, dh: number,
        sx = 0, sy = 0, sw = b.width, sh = b.height) {
        x.save();
        if (shadow) { x.shadowColor = "rgba(0,0,0,.35)"; x.shadowBlur = 24; x.shadowOffsetY = 8; }
        if (radius > 0) { roundRectPath(x, dx, dy, dw, dh, radius); x.clip(); }
        if (mode === "grid" && square) {
          const side = Math.min(b.width, b.height);
          x.drawImage(b, (b.width - side) / 2, (b.height - side) / 2, side, side, dx, dy, dw, dh);
        } else if (mode === "grid") {
          const sc = Math.max(dw / b.width, dh / b.height), w2 = b.width * sc, h2 = b.height * sc;
          x.drawImage(b, dx + (dw - w2) / 2, dy + (dh - h2) / 2, w2, h2);
        } else x.drawImage(b, sx, sy, sw, sh, dx, dy, dw, dh);
        x.restore();
        if (border > 0) {
          x.save(); x.strokeStyle = borderColor; x.lineWidth = border;
          if (radius > 0) { roundRectPath(x, dx + border / 2, dy + border / 2, dw - border, dh - border, radius); x.stroke(); }
          else x.strokeRect(dx + border / 2, dy + border / 2, dw - border, dh - border);
          x.restore();
        }
      }
      async function finish(cv: HTMLCanvasElement, W: number, H: number, crops: number[]) {
        const x = cv.getContext("2d")!;
        if (wmPos !== "none" && wmText.trim()) {
          const fs = Math.max(18, Math.round(Math.min(W, 1200) / 28));
          x.save(); x.font = `600 ${fs}px sans-serif`; x.fillStyle = "rgba(255,255,255,.85)";
          x.shadowColor = "rgba(0,0,0,.55)"; x.shadowBlur = 4;
          if (wmPos === "corner") { x.textAlign = "right"; x.fillText(wmText, W - fs, H - fs); }
          else if (wmPos === "center") { x.textAlign = "center"; x.globalAlpha = .5; x.fillText(wmText, W / 2, H / 2); }
          else {
            x.globalAlpha = .28; x.textAlign = "center";
            const stepX = Math.max(260, x.measureText(wmText).width + 160), stepY = fs * 7;
            for (let ty = stepY / 2; ty < H + stepY; ty += stepY)
              for (let tx = stepX / 2; tx < W + stepX; tx += stepX) {
                x.save(); x.translate(tx, ty); x.rotate(-0.35); x.fillText(wmText, 0, 0); x.restore();
              }
          }
          x.restore();
        }
        const out = await new Promise<Blob>((res, rej) => cv.toBlob(v => v ? res(v) : rej(new Error("EXPORT_FAILED")), format, format === "image/png" ? undefined : quality));
        const ext = format === "image/png" ? "png" : format === "image/webp" ? "webp" : "jpg";
        const d = new Date(), p2 = (n: number) => String(n).padStart(2, "0");
        const stamp = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}`;
        const base = (name.trim() || `long-image-${stamp}-${files.length}`).replace(/[\\/:*?"<>|]/g, "-");
        setDims({ w: W, h: H }); setCropped(crops);
        setResult([{ name: `${base}.${ext}`, blob: out, mime: format, size: out.size }]);
        cv.width = cv.height = 1;
      }
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { for (const b of bs) b.close?.(); setBusy(false); }
  }

  const details = useMemo(() => dims ? { width: dims.w, height: dims.h, images: files.length, mode, orientation } : undefined, [dims, files.length, mode, orientation]);
  const sel = "mt-1 w-full rounded-lg border border-[var(--lx-line)] bg-[var(--lx-panel)] p-2";
  const lab = "text-sm text-[var(--lx-muted)]";

  return <div className="space-y-4">
    <p className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-3 text-sm text-[var(--lx-muted)]">{c.quota}</p>
    <FileDropzone accept="image/*" multiple append maxFiles={50} maxSizeMB={50} files={files}
      onChange={f => { setFiles(f); setResult([]); setError(""); }} disabled={busy} kind="image" />
    {files.length > 0 && <div>
      <p className="mb-2 text-xs text-[var(--lx-muted)]">{c.dragHint}</p>
      <div className="flex flex-wrap gap-2">{files.map((f, i) =>
        <span key={`${f.name}-${i}`} draggable
          onDragStart={() => { dragIdx.current = i; }}
          onDragOver={e => e.preventDefault()}
          onDrop={() => dropOn(i)}
          className="inline-flex cursor-grab items-center gap-1 rounded-lg border border-[var(--lx-line)] px-2 py-1 text-xs active:cursor-grabbing">
          {thumbs[i] && <img src={thumbs[i]} alt="" className="h-10 w-10 rounded object-cover" draggable={false} />}
          <span>{i + 1}. {f.name}</span>
          <button type="button" aria-label="↑" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
          <button type="button" aria-label="↓" disabled={i === files.length - 1} onClick={() => move(i, 1)}>↓</button>
          <button type="button" aria-label={c.remove} onClick={() => setFiles(cur => cur.filter((_, j) => j !== i))}>✕</button>
        </span>)}
      </div>
      {cropped.some(n => n > 0) && <p className="mt-2 text-xs text-[var(--lx-muted)]">{c.deduped}：{cropped.map((n, i) => n > 0 ? `#${i + 1} −${n}px` : null).filter(Boolean).join("，")}</p>}
    </div>}
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <label className={lab}>{c.mode}<select value={mode} onChange={e => setMode(e.target.value as Mode)} className={sel}>
        <option value="long">{c.modeLong}</option><option value="grid">{c.modeGrid}</option></select></label>
      {mode === "long" && <>
        <label className={lab}>{c.direction}<select value={orientation} onChange={e => setOrientation(e.target.value as Orientation)} className={sel}>
          <option value="vertical">{c.vertical}</option><option value="horizontal">{c.horizontal}</option></select></label>
        <label className={lab}>{c.align}<select value={align} onChange={e => setAlign(e.target.value as Align)} className={sel}>
          <option value="start">{c.start}</option><option value="center">{c.center}</option><option value="end">{c.end}</option></select></label>
        <label className={`${lab} flex items-end gap-2 pb-2`}><input type="checkbox" checked={dedupe} onChange={e => setDedupe(e.target.checked)} />
          <span>{c.dedupe}<span className="block text-xs">{c.dedupeHint}</span></span></label>
      </>}
      {mode === "grid" && <>
        <label className={lab}>{c.cols}<select value={cols} onChange={e => setCols(Number(e.target.value))} className={sel}>
          {[2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
        <label className={`${lab} flex items-end gap-2 pb-2`}><input type="checkbox" checked={square} onChange={e => setSquare(e.target.checked)} />{c.square}</label>
      </>}
      <label className={lab}>{c.gap}<EditableNumberInput type="number" min={0} max={300} value={gap} onChange={e => setGap(Math.min(300, Math.max(0, Number(e.target.value))))} className={sel} /></label>
      <label className={lab}>{c.maxSide}<EditableNumberInput type="number" min={320} max={8000} value={maxSide} onChange={e => setMaxSide(Math.min(8000, Math.max(320, Number(e.target.value))))} className={sel} /></label>
      <label className={lab}>{c.background}<input type="color" value={bg} onChange={e => setBg(e.target.value)} className="ml-2 align-middle" /></label>
      <label className={lab}>{c.border}<EditableNumberInput type="number" min={0} max={60} value={border} onChange={e => setBorder(Math.min(60, Math.max(0, Number(e.target.value))))} className={sel} /></label>
      {border > 0 && <label className={lab}>{c.borderColor}<input type="color" value={borderColor} onChange={e => setBorderColor(e.target.value)} className="ml-2 align-middle" /></label>}
      <label className={lab}>{c.radius}<EditableNumberInput type="number" min={0} max={200} value={radius} onChange={e => setRadius(Math.min(200, Math.max(0, Number(e.target.value))))} className={sel} /></label>
      <label className={`${lab} flex items-end gap-2 pb-2`}><input type="checkbox" checked={shadow} onChange={e => setShadow(e.target.checked)} />{c.shadow}</label>
      <label className={lab}>{c.watermark}<select value={wmPos} onChange={e => setWmPos(e.target.value as WmPos)} className={sel}>
        <option value="none">{c.wmNone}</option><option value="corner">{c.wmCorner}</option>
        <option value="center">{c.wmCenter}</option><option value="tile">{c.wmTile}</option></select></label>
      {wmPos !== "none" && <label className={lab}>{c.wmText}<input value={wmText} onChange={e => setWmText(e.target.value)} maxLength={60} className={sel} /></label>}
      <label className={lab}>{c.format}<select value={format} onChange={e => setFormat(e.target.value as Format)} className={sel}>
        <option value="image/jpeg">JPG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select></label>
      {format !== "image/png" && <label className={lab}>{c.quality} {Math.round(quality * 100)}%
        <input className="mt-3 w-full" type="range" min={.4} max={1} step={.01} value={quality} onChange={e => setQuality(Number(e.target.value))} /></label>}
      <label className={lab}>{c.filename}<input value={name} onChange={e => setName(e.target.value)} placeholder="long-image-…" maxLength={80} className={sel} /></label>
    </div>
    <button disabled={!files.length || busy} onClick={run} className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-40">{busy ? c.busy : c.run}</button>
    {!!result.length && <ResultPanel files={result} messageZh={c.ready} messageEn={c.ready} details={details} />}
    {error && <p role="alert" className="rounded-xl border border-[var(--lx-danger)] p-4 text-sm text-[var(--lx-danger)]">{c.error} · {error}</p>}
  </div>;
}
