"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import Link from "next/link";
import FileDropzone from "@/components/tools/FileDropzone";
import { useLingxiLang } from "@/lib/lingxi-i18n";
import { downloadBlob } from "@/lib/tools/shared/download";
import { segmentSubject, type AlphaMask, type SegmentMode } from "@/lib/tools/background-remover/segment";
import {
  canvasToBlob,
  renderCutout,
  type BackgroundSpec,
  type BrushStroke,
  type RenderOptions,
} from "@/lib/tools/background-remover/render";

/**
 * 图片抠图 / 去背景 — upload → cutout preview on checkerboard → export
 * transparent PNG, swap background color/gradient/image, shadow, feather,
 * restore/erase brush, batch 20 with ZIP. Person segmentation reuses the
 * ID-photo MediaPipe assets; general subjects use U2NetP ONNX. All local.
 */

const MAX_FILES = 20;
const MAX_SIZE_MB = 30;

type Item = {
  id: string;
  file: File;
  status: "pending" | "working" | "done" | "error";
  error?: string;
  bitmap?: ImageBitmap;
  mask?: AlphaMask;
  engine?: "person" | "general";
  strokes: BrushStroke[];
};

const COLOR_PRESETS = ["#ffffff", "#000000", "#2563eb", "#dc2626", "#f59e0b", "#10b981", "#f3f4f6", "#1e3a8a"];
const GRADIENT_PRESETS: [string, string][] = [
  ["#dbeafe", "#93c5fd"],
  ["#fef3c7", "#fca5a5"],
  ["#d1fae5", "#6ee7b7"],
  ["#ede9fe", "#c4b5fd"],
  ["#111827", "#374151"],
  ["#fff7ed", "#fed7aa"],
];

const CHECKER =
  "repeating-conic-gradient(#d4d4d8 0% 25%, #fafafa 0% 50%) 0 0 / 20px 20px";

export default function BackgroundRemoverWorkbench() {
  const { lang } = useLingxiLang();
  const t = useCallback(
    (zh: string, en: string) => (lang === "zh" ? zh : en),
    [lang],
  );
  const [items, setItems] = useState<Item[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [mode, setMode] = useState<SegmentMode>("auto");
  const [busy, setBusy] = useState(false);
  const [bgKind, setBgKind] = useState<BackgroundSpec["kind"]>("transparent");
  const [color, setColor] = useState("#ffffff");
  const [gradient, setGradient] = useState<[string, string]>(GRADIENT_PRESETS[0]);
  const [bgImage, setBgImage] = useState<ImageBitmap | null>(null);
  const [feather, setFeather] = useState(1);
  const [shadow, setShadow] = useState(0);
  const [centerCrop, setCenterCrop] = useState(false);
  const [square, setSquare] = useState(false);
  const [maxSide, setMaxSide] = useState(0);
  const [brush, setBrush] = useState<"off" | "restore" | "erase">("off");
  const [brushSize, setBrushSize] = useState(0.05);
  const [previewUrl, setPreviewUrl] = useState("");
  const [notice, setNotice] = useState("");
  const drawing = useRef<BrushStroke | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const selected = items.find((i) => i.id === selectedId) || items[0];
  const doneCount = items.filter((i) => i.status === "done").length;

  const options: RenderOptions = useMemo(
    () => ({
      background:
        bgKind === "color"
          ? { kind: "color", color }
          : bgKind === "gradient"
            ? { kind: "gradient", from: gradient[0], to: gradient[1] }
            : bgKind === "image" && bgImage
              ? { kind: "image", image: bgImage }
              : { kind: "transparent" },
      feather,
      shadow,
      centerCrop,
      square,
      maxSide,
    }),
    [bgKind, color, gradient, bgImage, feather, shadow, centerCrop, square, maxSide],
  );

  const renderItem = useCallback(
    (item: Item, opts: RenderOptions) => {
      if (!item.bitmap || !item.mask) throw new Error("BG_NOT_READY");
      return renderCutout(item.bitmap, item.mask, item.strokes, opts);
    },
    [],
  );

  // Live preview of the selected item (capped resolution for speed).
  useEffect(() => {
    if (!selected?.bitmap || !selected.mask) {
      setPreviewUrl("");
      return;
    }
    let cancelled = false;
    const previewOpts = { ...options, maxSide: options.maxSide > 0 ? Math.min(options.maxSide, 900) : 900 };
    try {
      const canvas = renderItem(selected, previewOpts);
      canvas.toBlob((blob) => {
        if (cancelled || !blob) return;
        setPreviewUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return URL.createObjectURL(blob);
        });
      }, "image/png");
    } catch {
      /* preview is best-effort */
    }
    return () => {
      cancelled = true;
    };
  }, [selected, options, renderItem]);

  async function processFiles(files: File[]) {
    const fresh: Item[] = files.map((file, i) => ({
      id: `${Date.now()}-${i}-${file.name}`,
      file,
      status: "pending",
      strokes: [],
    }));
    setItems(fresh);
    setSelectedId(fresh[0]?.id || "");
    setBusy(true);
    setNotice("");
    for (const item of fresh) {
      setItems((prev) => prev.map((p) => (p.id === item.id ? { ...p, status: "working" } : p)));
      try {
        const bitmap = await createImageBitmap(item.file);
        const { mask, engine } = await segmentSubject(bitmap, mode);
        setItems((prev) =>
          prev.map((p) => (p.id === item.id ? { ...p, status: "done", bitmap, mask, engine } : p)),
        );
      } catch {
        setItems((prev) =>
          prev.map((p) =>
            p.id === item.id
              ? {
                  ...p,
                  status: "error",
                  error: t(
                    "这张没能抠出来，请换一张主体清晰的图片，或切换抠图模式重试。",
                    "Could not cut out this image. Try a clearer subject or switch mode.",
                  ),
                }
              : p,
          ),
        );
      }
    }
    setBusy(false);
  }

  function outputName(item: Item, ext: string) {
    const base = item.file.name.replace(/\.[^.]+$/, "") || "image";
    return `${base}-cutout.${ext}`;
  }

  async function exportOne(item: Item) {
    const canvas = renderItem(item, options);
    const filled = options.background.kind !== "transparent";
    const blob = await canvasToBlob(canvas, filled ? "image/jpeg" : "image/png");
    await downloadBlob(blob, outputName(item, filled ? "jpg" : "png"));
  }

  async function exportZip() {
    const done = items.filter((i) => i.status === "done");
    if (!done.length) return;
    setBusy(true);
    try {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      const filled = options.background.kind !== "transparent";
      const used = new Set<string>();
      for (const item of done) {
        const canvas = renderItem(item, options);
        const blob = await canvasToBlob(canvas, filled ? "image/jpeg" : "image/png");
        let name = outputName(item, filled ? "jpg" : "png");
        let n = 2;
        while (used.has(name)) name = outputName(item, filled ? "jpg" : "png").replace(/(\.\w+)$/, `-${n++}$1`);
        used.add(name);
        zip.file(name, blob);
      }
      await downloadBlob(await zip.generateAsync({ type: "blob" }), "lingxifield-cutouts.zip");
    } finally {
      setBusy(false);
    }
  }

  function brushPoint(event: PointerEvent<HTMLDivElement>) {
    const rect = previewRef.current?.getBoundingClientRect();
    if (!rect) return null;
    return {
      x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
    };
  }

  function onBrushDown(event: PointerEvent<HTMLDivElement>) {
    if (brush === "off" || !selected || selected.status !== "done") return;
    const point = brushPoint(event);
    if (!point) return;
    drawing.current = { mode: brush, size: brushSize, points: [point] };
    (event.target as HTMLElement).setPointerCapture(event.pointerId);
  }
  function onBrushMove(event: PointerEvent<HTMLDivElement>) {
    if (!drawing.current) return;
    const point = brushPoint(event);
    if (point) drawing.current.points.push(point);
  }
  function onBrushUp() {
    if (!drawing.current || !selected) return;
    const stroke = drawing.current;
    drawing.current = null;
    setItems((prev) =>
      prev.map((p) => (p.id === selected.id ? { ...p, strokes: [...p.strokes, stroke] } : p)),
    );
  }
  function undoStroke() {
    if (!selected) return;
    setItems((prev) =>
      prev.map((p) => (p.id === selected.id ? { ...p, strokes: p.strokes.slice(0, -1) } : p)),
    );
  }

  const chip = (active: boolean) =>
    `rounded-full px-4 py-2 text-sm ${active ? "bg-[var(--lx-ink)] text-[var(--lx-bg)]" : "border border-[var(--lx-line)]"}`;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[var(--lx-soft)] px-4 py-3 text-sm leading-6 text-[var(--lx-muted)]">
        {t(
          "免费规则：每个工具每账户每 IP 免费 1 次（管理员每天每工具 10 次）；超出后开通全场工具包更划算，7 天 29 元 / 30 天 99 元，100+ 工具随便用。图片只在你的浏览器里抠图，不上传服务器。支持 JPG、PNG、WebP，单张上限 30MB，最多 20 张批量处理。",
          "Free rule: 1 free use per tool per account per IP (admins 10/day per tool). Beyond that, the all-tools pass is better value. Images are processed only in your browser and never uploaded. JPG/PNG/WebP, up to 30MB each, batch of 20.",
        )}{" "}
        <Link href="/tools/pass" className="underline">
          {t("查看工具包", "See the pass")}
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-[var(--lx-muted)]">{t("抠图模式", "Mode")}</span>
        {(
          [
            ["auto", t("智能识别", "Auto")],
            ["person", t("人像", "Person")],
            ["general", t("产品 / 宠物 / 物体", "Product / pet / object")],
          ] as [SegmentMode, string][]
        ).map(([value, label]) => (
          <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)} className={chip(mode === value)}>
            {label}
          </button>
        ))}
      </div>

      <FileDropzone
        accept="image/jpeg,image/png,image/webp"
        multiple
        maxFiles={MAX_FILES}
        maxSizeMB={MAX_SIZE_MB}
        files={items.map((i) => i.file)}
        onChange={(files) => void processFiles(files.slice(0, MAX_FILES))}
        disabled={busy}
        kind="image"
      />

      {notice && <p role="status" className="text-sm">{notice}</p>}
      {busy && <p role="status" className="text-sm text-[var(--lx-muted)]">{t("正在抠图，首次使用需要加载模型，请稍等…", "Cutting out… first use loads the model.")}</p>}

      {items.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              className={`rounded-xl border px-3 py-2 text-xs ${selected?.id === item.id ? "border-[var(--lx-ink)]" : "border-[var(--lx-line)]"}`}
            >
              {item.file.name} ·{" "}
              {item.status === "done"
                ? t("已抠好", "Done")
                : item.status === "working"
                  ? t("抠图中…", "Working…")
                  : item.status === "error"
                    ? t("失败", "Failed")
                    : t("等待", "Queued")}
            </button>
          ))}
        </div>
      )}

      {selected?.status === "error" && (
        <p role="alert" className="text-sm text-[var(--lx-danger)]">{selected.error}</p>
      )}

      {selected?.status === "done" && (
        <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
          <div
            ref={previewRef}
            className="relative mx-auto w-full max-w-[720px] touch-none select-none overflow-hidden rounded-2xl border border-[var(--lx-line)]"
            style={{ background: CHECKER, cursor: brush === "off" ? "default" : "crosshair" }}
            onPointerDown={onBrushDown}
            onPointerMove={onBrushMove}
            onPointerUp={onBrushUp}
          >
            {previewUrl && <img src={previewUrl} alt={t("抠图预览", "Cutout preview")} draggable={false} className="block w-full" />}
          </div>

          <div className="space-y-4 text-sm">
            <div>
              <p className="mb-2 font-medium">{t("背景", "Background")}</p>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["transparent", t("透明", "Transparent")],
                    ["color", t("纯色", "Color")],
                    ["gradient", t("渐变", "Gradient")],
                    ["image", t("背景图", "Image")],
                  ] as [BackgroundSpec["kind"], string][]
                ).map(([value, label]) => (
                  <button key={value} type="button" aria-pressed={bgKind === value} onClick={() => setBgKind(value)} className={chip(bgKind === value)}>
                    {label}
                  </button>
                ))}
              </div>
              {bgKind === "color" && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {COLOR_PRESETS.map((c) => (
                    <button key={c} type="button" aria-label={c} onClick={() => setColor(c)} className="h-8 w-8 rounded-full border border-[var(--lx-line)]" style={{ background: c }} />
                  ))}
                  <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label={t("自定义颜色", "Custom color")} />
                </div>
              )}
              {bgKind === "gradient" && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {GRADIENT_PRESETS.map(([from, to]) => (
                    <button
                      key={from + to}
                      type="button"
                      aria-label={`${from} ${to}`}
                      onClick={() => setGradient([from, to])}
                      className="h-8 w-12 rounded-lg border border-[var(--lx-line)]"
                      style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
                    />
                  ))}
                </div>
              )}
              {bgKind === "image" && (
                <input
                  type="file"
                  accept="image/*"
                  className="mt-2 block w-full text-xs"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) setBgImage(await createImageBitmap(file));
                  }}
                />
              )}
            </div>

            <label className="block space-y-1">
              {t("边缘羽化", "Edge feather")} {feather}px
              <input type="range" min={0} max={6} step={0.5} value={feather} onChange={(e) => setFeather(Number(e.target.value))} className="w-full" />
            </label>
            <label className="block space-y-1">
              {t("投影", "Shadow")} {Math.round(shadow * 100)}%
              <input type="range" min={0} max={1} step={0.1} value={shadow} onChange={(e) => setShadow(Number(e.target.value))} className="w-full" />
            </label>

            <div>
              <p className="mb-2 font-medium">{t("修复画笔（在预览图上涂抹）", "Repair brush (paint on preview)")}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setBrush("off")} className={chip(brush === "off")}>{t("关", "Off")}</button>
                <button type="button" onClick={() => setBrush("restore")} className={chip(brush === "restore")}>{t("涂回主体", "Restore")}</button>
                <button type="button" onClick={() => setBrush("erase")} className={chip(brush === "erase")}>{t("擦除多余", "Erase")}</button>
                <button type="button" onClick={undoStroke} disabled={!selected.strokes.length} className={`${chip(false)} disabled:opacity-40`}>
                  {t("撤销一笔", "Undo stroke")}
                </button>
              </div>
              {brush !== "off" && (
                <label className="mt-2 block space-y-1">
                  {t("画笔大小", "Brush size")}
                  <input type="range" min={0.01} max={0.15} step={0.01} value={brushSize} onChange={(e) => setBrushSize(Number(e.target.value))} className="w-full" />
                </label>
              )}
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={centerCrop} onChange={(e) => setCenterCrop(e.target.checked)} />
                {t("主体居中裁剪（去掉多余空白）", "Center-crop to subject")}
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={square} onChange={(e) => setSquare(e.target.checked)} />
                {t("1:1 方图（商品主图）", "1:1 square (product listing)")}
              </label>
              <label className="block space-y-1">
                {t("导出尺寸", "Export size")}
                <select value={maxSide} onChange={(e) => setMaxSide(Number(e.target.value))} className="w-full rounded-xl border border-[var(--lx-line)] bg-transparent p-2.5">
                  <option value={0}>{t("原图高清", "Original HD")}</option>
                  <option value={2048}>{t("长边 2048px", "Long side 2048px")}</option>
                  <option value={1024}>{t("长边 1024px", "Long side 1024px")}</option>
                  <option value={800}>{t("长边 800px", "Long side 800px")}</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => void exportOne(selected).catch(() => setNotice(t("保存未完成，请重试。", "Save failed, please retry.")))}
                className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 font-medium text-[var(--lx-bg)] disabled:opacity-40"
              >
                {options.background.kind === "transparent" ? t("保存透明 PNG", "Save transparent PNG") : t("保存图片", "Save image")}
              </button>
              {doneCount > 1 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void exportZip().catch(() => setNotice(t("打包未完成，请重试。", "ZIP failed, please retry.")))}
                  className="rounded-xl border border-[var(--lx-line)] px-5 py-2.5 font-medium disabled:opacity-40"
                >
                  {t(`全部打包 ZIP（${doneCount} 张）`, `Download all ZIP (${doneCount})`)}
                </button>
              )}
            </div>
            <p className="text-xs leading-5 text-[var(--lx-faint)]">
              {t(
                "透明背景导出 PNG 高清图；换纯色/渐变/背景图后导出 JPG。发丝、透明玻璃、与背景同色的主体边缘可能不完美，可用修复画笔补一下。",
                "Transparent exports HD PNG; filled backgrounds export JPG. Hair, glass and same-color edges may need the repair brush.",
              )}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
