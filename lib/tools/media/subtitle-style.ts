/**
 * Subtitle style model shared by 视频加字幕 and 视频翻译.
 * One style drives three outputs identically: live preview (CSS),
 * burn-in (canvas PNG overlay) and styled ASS export.
 */
export type SubtitleStyle = {
  preset: string;
  fontScale: number;      // relative to video height (0.03 = 3%)
  color: string;          // #RRGGBB main line
  secondaryColor: string; // bilingual second line
  bold: boolean;
  outline: number;        // px at 1080p reference, 0 = none
  outlineColor: string;
  barOpacity: number;     // 0..1 background bar behind text
  barColor: string;
  position: "bottom" | "top" | "center";
  safeMargin: number;     // % of height kept clear (platform UI safe zone)
};

export const SUBTITLE_PRESETS: Record<string, { label: string; style: Omit<SubtitleStyle, "preset"> }> = {
  douyin: {
    label: "抖音大字",
    style: { fontScale: 0.052, color: "#FFFFFF", secondaryColor: "#FFE45C", bold: true, outline: 6, outlineColor: "#000000", barOpacity: 0, barColor: "#000000", position: "bottom", safeMargin: 16 },
  },
  xiaohongshu: {
    label: "小红书清新",
    style: { fontScale: 0.04, color: "#FFFFFF", secondaryColor: "#FFD9E8", bold: true, outline: 0, outlineColor: "#000000", barOpacity: 0.55, barColor: "#000000", position: "bottom", safeMargin: 14 },
  },
  cinema: {
    label: "电影黑条",
    style: { fontScale: 0.038, color: "#FFFFFF", secondaryColor: "#C8E6FF", bold: false, outline: 0, outlineColor: "#000000", barOpacity: 0.85, barColor: "#000000", position: "bottom", safeMargin: 4 },
  },
  minimal: {
    label: "极简白字",
    style: { fontScale: 0.036, color: "#FFFFFF", secondaryColor: "#E8E8E8", bold: false, outline: 3, outlineColor: "#000000", barOpacity: 0, barColor: "#000000", position: "bottom", safeMargin: 8 },
  },
  top: {
    label: "顶部标题",
    style: { fontScale: 0.044, color: "#FFE45C", secondaryColor: "#FFFFFF", bold: true, outline: 5, outlineColor: "#000000", barOpacity: 0, barColor: "#000000", position: "top", safeMargin: 10 },
  },
};

export function presetStyle(id: string): SubtitleStyle {
  const p = SUBTITLE_PRESETS[id] || SUBTITLE_PRESETS.douyin;
  return { preset: id in SUBTITLE_PRESETS ? id : "douyin", ...p.style };
}

function assColor(hex: string, alpha = 0): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const v = m ? m[1] : "FFFFFF";
  const r = v.slice(0, 2), g = v.slice(2, 4), b = v.slice(4, 6);
  return `&H${alpha.toString(16).padStart(2, "0").toUpperCase()}${b}${g}${r}`.toUpperCase();
}

/** Styled ASS header matching the chosen style at the video's resolution. */
export function assHeaderForStyle(style: SubtitleStyle, width = 1920, height = 1080): string {
  const size = Math.max(16, Math.round(height * style.fontScale));
  const subSize = Math.max(12, Math.round(size * 0.72));
  const align = style.position === "top" ? 8 : style.position === "center" ? 5 : 2;
  const marginV = Math.round((height * style.safeMargin) / 100);
  const borderStyle = style.barOpacity > 0 ? 3 : 1;
  const outline = style.barOpacity > 0 ? Math.max(4, Math.round(size * 0.18)) : style.outline;
  const backAlpha = Math.round((1 - Math.max(style.barOpacity, 0.35)) * 255);
  const row = (name: string, fs: number, color: string) =>
    `Style: ${name},Arial,${fs},${assColor(color)},&H0000FFFF,${assColor(style.outlineColor)},${assColor(style.barColor, backAlpha)},${style.bold ? -1 : 0},0,0,0,100,100,0,0,${borderStyle},${outline},0,${align},40,40,${marginV},1`;
  return [
    "[Script Info]",
    "Title: LingxiField subtitles",
    "ScriptType: v4.00+",
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    row("Default", size, style.color),
    row("Secondary", subSize, style.secondaryColor),
  ].join("\n");
}

/** Wrap long cue text to at most `maxChars` per line (CJK-aware, max 2 lines kept readable). */
export function wrapCueText(text: string, maxChars = 18): string {
  return text.split("\n").map((line) => {
    const t = line.trim();
    if (t.length <= maxChars) return t;
    const words = /[\u4e00-\u9fff]/.test(t) ? [...t] : t.split(/(\s+)/);
    const lines: string[] = [];
    let cur = "";
    for (const w of words) {
      if ((cur + w).length > maxChars && cur.trim()) { lines.push(cur.trim()); cur = w.trimStart(); }
      else cur += w;
    }
    if (cur.trim()) lines.push(cur.trim());
    return lines.join("\n");
  }).join("\n");
}
