"use client";
import { useRef, useState } from "react";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import { useLingxiLang } from "@/lib/lingxi-i18n";
import type { ToolResultFile } from "@/lib/tools/types";
import { inspectExif, stripExif, type ExifReport, type StripMode } from "@/lib/tools/shared/exif";
import { claimToolStart, ToolAccessError, toolAccessMessage } from "@/lib/tools/commerce/tool-start-client";

type Item = { file: File; bytes: Uint8Array; report: ExifReport };
type Done = { name: string; before: number; after: number; removed: string[]; keptOrientation: boolean; verify: ExifReport };

const GROUP_LABEL: Record<string, [string, string]> = {
  camera: ["相机与镜头", "Camera & lens"], capture: ["拍摄参数", "Capture settings"],
  time: ["时间", "Time"], gps: ["位置", "Location"], software: ["软件与作者", "Software & author"], other: ["其他", "Other"],
};

export default function ExifWorkbench() {
  const { lang } = useLingxiLang();
  const zh = lang === "zh";
  const t = (a: string, b: string) => (zh ? a : b);
  const [items, setItems] = useState<Item[]>([]);
  const [mode, setMode] = useState<StripMode>("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<ToolResultFile[]>([]);
  const [done, setDone] = useState<Done[]>([]);
  const [showMap, setShowMap] = useState(false);
  const request = useRef<string | null>(null);

  async function choose(files: File[]) {
    setResults([]); setDone([]); setError(""); setShowMap(false); request.current = null;
    const out: Item[] = [];
    for (const file of files) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      out.push({ file, bytes, report: inspectExif(bytes) });
    }
    setItems(out);
  }

  const strippable = items.filter((i) => i.report.format !== "heic" && i.report.format !== "unknown");
  const heicItems = items.filter((i) => i.report.format === "heic");

  async function clean() {
    if (!strippable.length || busy) return;
    setBusy(true); setError(""); setResults([]); setDone([]);
    try {
      request.current ??= crypto.randomUUID();
      await claimToolStart("remove-exif", 1, request.current);
      const files: ToolResultFile[] = [], reports: Done[] = [];
      for (const item of strippable) {
        const r = stripExif(item.bytes, mode);
        const name = item.file.name.replace(/(\.[^.]+)$/, "-clean$1");
        files.push({ name, blob: new Blob([r.bytes as BlobPart], { type: item.file.type || "application/octet-stream" }), mime: item.file.type, size: r.bytes.length });
        reports.push({ name, before: item.bytes.length, after: r.bytes.length, removed: r.removed, keptOrientation: r.keptOrientation, verify: inspectExif(r.bytes) });
      }
      if (files.length > 1) {
        const JSZip = (await import("jszip")).default;
        const zip = new JSZip();
        for (const f of files) zip.file(f.name, f.blob);
        const blob = await zip.generateAsync({ type: "blob" });
        files.unshift({ name: "exif-cleaned.zip", blob, mime: "application/zip", size: blob.size });
      }
      setResults(files); setDone(reports); request.current = null;
    } catch (e) {
      setError(e instanceof ToolAccessError ? toolAccessMessage(lang, e.code)
        : t("暂时无法清除，请确认图片能正常打开后重试。原文件未修改。", "Could not clean this image. Check it opens and try again. Your original is unchanged."));
    } finally { setBusy(false); }
  }

  const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`;
  const gpsItem = items.find((i) => i.report.gps);

  return (
    <div dir={lang === "ar" ? "rtl" : "ltr"} className="space-y-4">
      <div className="rounded-xl border border-[var(--lx-line)] p-4 text-sm leading-6">
        <p><b>{t("本地处理，图片不上传。", "Processed locally — your photos are never uploaded.")}</b>
          {t("先查看照片里藏了什么，再决定清多少。清除是无损的：只删信息段，不重新压缩画面，画质不变、体积只会变小。",
             "See what your photo reveals first, then choose what to remove. Removal is lossless: only metadata is deleted, the picture is not re-compressed.")}</p>
        <p className="mt-1 text-[var(--lx-muted)]">
          {t("免费额度：每个工具每账户每 IP 免费 1 次，管理员每天每工具免费 10 次；超出后开通全场工具包更划算（7 天 29 元 / 30 天 99 元）。支持 JPG、PNG、WebP 无损清除，HEIC 可查看信息；单文件上限 50MB，最多 50 张。",
             "Free: 1 use per tool per account/IP (admins 10/day); beyond that a ToolPass is better value. Lossless removal for JPG/PNG/WebP, viewing for HEIC. Max 50MB each, 50 images.")}
        </p>
      </div>

      <FileDropzone accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif"
        multiple maxFiles={50} maxSizeMB={50} files={items.map((i) => i.file)} authorize={false} normalizeDocuments={false}
        onChange={choose} disabled={busy} kind="image" />

      {gpsItem?.report.gps && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm leading-6 text-red-800">
          <b>{t("⚠ 这张照片含有拍摄位置", "⚠ This photo contains a GPS location")}</b>
          {t(`：${gpsItem.report.gps.lat.toFixed(6)}, ${gpsItem.report.gps.lon.toFixed(6)}。发给陌生人或发到网上前，建议先清除。`,
             `: ${gpsItem.report.gps.lat.toFixed(6)}, ${gpsItem.report.gps.lon.toFixed(6)}. Remove it before sharing publicly.`)}
          <div className="mt-2 flex flex-wrap gap-2">
            <a className="underline" target="_blank" rel="noreferrer"
              href={`https://www.openstreetmap.org/?mlat=${gpsItem.report.gps.lat}&mlon=${gpsItem.report.gps.lon}#map=16/${gpsItem.report.gps.lat}/${gpsItem.report.gps.lon}`}>
              {t("在地图上查看", "View on map")}</a>
            <button type="button" className="underline" onClick={() => setShowMap((v) => !v)}>
              {showMap ? t("收起地图", "Hide map") : t("在此页显示地图（会把坐标发给 OpenStreetMap）", "Show map here (sends coordinates to OpenStreetMap)")}</button>
          </div>
          {showMap && (
            <iframe title="map" className="mt-2 h-64 w-full rounded-lg border" loading="lazy"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${gpsItem.report.gps.lon - 0.01},${gpsItem.report.gps.lat - 0.01},${gpsItem.report.gps.lon + 0.01},${gpsItem.report.gps.lat + 0.01}&layer=mapnik&marker=${gpsItem.report.gps.lat},${gpsItem.report.gps.lon}`} />
          )}
        </div>
      )}

      {items.map((item, idx) => (
        <div key={idx} className="rounded-xl border border-[var(--lx-line)] p-4 text-sm">
          <div className="flex flex-wrap items-baseline gap-2">
            <b>{item.file.name}</b>
            <span className="text-xs text-[var(--lx-faint)]">
              {item.report.format.toUpperCase()} · {kb(item.bytes.length)}
              {item.report.width ? ` · ${item.report.width}×${item.report.height}` : ""}
            </span>
          </div>
          {!item.report.hasExif && !item.report.segments.length ? (
            <p className="mt-2 text-[var(--lx-muted)]">{t("✓ 这张图片没有 EXIF 等隐藏信息，可以放心分享。", "✓ No EXIF or hidden metadata found in this image.")}</p>
          ) : (
            <>
              <p className="mt-2 text-[var(--lx-muted)]">
                {t("发现的信息段：", "Metadata found: ")}{item.report.segments.join("、") || "EXIF"}
              </p>
              {["camera", "capture", "time", "gps", "software", "other"].map((g) => {
                const rows = item.report.fields.filter((f) => f.group === g);
                if (!rows.length) return null;
                return (
                  <div key={g} className="mt-3">
                    <p className={`font-medium ${g === "gps" ? "text-red-700" : ""}`}>{t(...GROUP_LABEL[g])}</p>
                    <table className="mt-1 w-full"><tbody>
                      {rows.map((f, i) => (
                        <tr key={i} className="border-t border-[var(--lx-line)]">
                          <td className="py-1 pr-3 text-[var(--lx-muted)]">{zh ? f.labelZh : f.labelEn}</td>
                          <td className={`py-1 ${g === "gps" ? "font-medium text-red-700" : ""}`}>{f.value}</td>
                        </tr>
                      ))}
                    </tbody></table>
                  </div>
                );
              })}
            </>
          )}
          {item.report.format === "heic" && (
            <p className="mt-2 text-[var(--lx-muted)]">
              {t("HEIC 可以查看信息，但无损清除暂不支持（改动会损坏文件结构）。请先用「HEIC 转 JPG」转换，转换后的 JPG 不带这些信息；或在 iPhone 设置里关闭定位后重拍。",
                 "HEIC metadata can be viewed here, but lossless removal is not supported yet. Convert with HEIC to JPG first — the JPG carries none of this data.")}
            </p>
          )}
          {item.report.format === "unknown" && (
            <p className="mt-2 text-[var(--lx-muted)]">{t("无法识别这个文件格式，请选择 JPG、PNG、WebP 或 HEIC 图片。", "Unrecognized file. Choose a JPG, PNG, WebP or HEIC image.")}</p>
          )}
        </div>
      ))}

      {!!items.length && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("清除范围", "Removal scope")}>
            {([
              ["all", t("全部清除（推荐）", "Remove everything (recommended)")],
              ["gps", t("只删拍摄位置", "Location only")],
              ["device", t("只删设备信息", "Device info only")],
            ] as [StripMode, string][]).map(([m, label]) => (
              <button key={m} type="button" role="radio" aria-checked={mode === m} disabled={busy} onClick={() => setMode(m)}
                className="rounded-xl border border-[var(--lx-line)] px-4 py-2.5 text-sm aria-checked:bg-[var(--lx-ink)] aria-checked:text-[var(--lx-bg)]">
                {label}
              </button>
            ))}
          </div>
          <p className="text-sm text-[var(--lx-muted)]">
            {mode === "all" && t("删除位置、设备、时间、软件等全部隐藏信息。照片方向标记会保留，避免照片被转歪——它不含隐私。XMP、注释等附带信息一并删除。",
              "Removes location, device, time, software and all hidden data. The orientation flag is kept so the photo does not rotate; it contains no private data.")}
            {mode === "gps" && t("只删除 GPS 位置（附带信息 XMP 里也可能藏坐标，一并删除），保留相机型号和拍摄参数。",
              "Removes GPS location only (XMP is removed too, as it can hide coordinates). Camera and settings are kept.")}
            {mode === "device" && t("只删除相机、镜头、序列号等设备信息，保留位置和拍摄参数。",
              "Removes camera, lens and serial numbers only. Location and settings are kept.")}
          </p>
          <button type="button" disabled={!strippable.length || busy} onClick={clean}
            className="rounded-xl bg-[var(--lx-ink)] px-5 py-3 text-sm text-[var(--lx-bg)] disabled:opacity-40">
            {busy ? t("正在清除…", "Removing…") : t(`无损清除并导出${strippable.length > 1 ? `（${strippable.length} 张，打包 ZIP）` : ""}`,
              `Remove losslessly & export${strippable.length > 1 ? ` (${strippable.length} images, ZIP)` : ""}`)}
          </button>
          {!!heicItems.length && !strippable.length && (
            <p className="text-sm text-[var(--lx-muted)]">{t("所选为 HEIC，已在上方查看信息；清除请先转换格式。", "HEIC selected: viewing only — convert first to remove metadata.")}</p>
          )}
        </div>
      )}

      {!!done.length && (
        <div className="rounded-xl border border-[var(--lx-line)] p-4 text-sm leading-6">
          <b>{t("清除后复检报告", "Verification after removal")}</b>
          {done.map((d, i) => {
            const cleanAll = !d.verify.gps && d.verify.fields.every((f) => f.labelEn === "Orientation");
            return (
              <p key={i} className="mt-1">
                {d.name}：{kb(d.before)} → {kb(d.after)}
                {t(`，已删除 ${d.removed.join("、") || "无"}`, `, removed ${d.removed.join(", ") || "nothing"}`)}
                {d.keptOrientation && t("（仅保留方向标记防转图）", " (orientation flag kept)")}
                {mode === "all"
                  ? (cleanAll ? t("。复检：✓ 已无 EXIF 隐私信息。", ". Verified: ✓ no EXIF private data remains.")
                              : t("。复检：仍有字段残留，请勿分享并反馈。", ". Verified: fields remain — do not share."))
                  : t(`。复检：剩余 ${d.verify.fields.length} 项（按所选范围保留）。`, `. Verified: ${d.verify.fields.length} fields remain as selected.`)}
              </p>
            );
          })}
        </div>
      )}

      {!!results.length && (
        <ResultPanel files={results}
          messageZh="清除完成，复检无误后即可下载。原图未被修改。"
          messageEn="Done. Review the verification above, then download. Your originals are unchanged." />
      )}
      {error && <p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}
    </div>
  );
}
