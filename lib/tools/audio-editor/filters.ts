// 音频剪辑与格式转换：纯函数滤镜图构建（浏览器端 ffmpeg.wasm 执行，零服务器成本）。
// 全部逻辑可单测：选区裁剪、多段拼接、变速变调、音量/淡入淡出、降噪强度、格式/码率。

export type AudioFormat = "mp3" | "wav" | "aac" | "flac" | "ogg";

export interface FormatSpec {
  ext: string;
  mime: string;
  codecArgs: (bitrateKbps: number) => string[];
  lossless: boolean;
}

export const FORMAT_SPECS: Record<AudioFormat, FormatSpec> = {
  mp3: { ext: "mp3", mime: "audio/mpeg", lossless: false, codecArgs: (b) => ["-c:a", "libmp3lame", "-b:a", `${b}k`] },
  wav: { ext: "wav", mime: "audio/wav", lossless: true, codecArgs: () => ["-c:a", "pcm_s16le"] },
  aac: { ext: "m4a", mime: "audio/mp4", lossless: false, codecArgs: (b) => ["-c:a", "aac", "-b:a", `${b}k`] },
  flac: { ext: "flac", mime: "audio/flac", lossless: true, codecArgs: () => ["-c:a", "flac", "-compression_level", "8"] },
  ogg: { ext: "ogg", mime: "audio/ogg", lossless: false, codecArgs: (b) => ["-c:a", "libvorbis", "-b:a", `${b}k`] },
};

export const BITRATE_OPTIONS = [64, 96, 128, 192, 256, 320] as const;

export interface Segment {
  fileIndex: number;
  start: number; // 秒
  end: number; // 秒，<=0 表示到结尾
}

export interface EditOptions {
  speed: number; // 0.5–2.0，变速不变调
  pitchSemitones: number; // -12–+12，变调不变速（asetrate+atempo 补偿）
  volumeDb: number; // -20–+20
  fadeIn: number; // 秒
  fadeOut: number; // 秒
  denoise: number; // 0–100，0=关闭
  normalize: boolean;
  totalDuration: number; // 输出总时长（秒），用于淡出定位；未知传 0
}

export const DEFAULT_EDIT: EditOptions = {
  speed: 1, pitchSemitones: 0, volumeDb: 0, fadeIn: 0, fadeOut: 0,
  denoise: 0, normalize: false, totalDuration: 0,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const num = (v: number) => Number(v.toFixed(3)).toString();

/** 降噪强度 0–100 → afftdn 噪声底 nf（dB）。强度越高 nf 越低（压得越狠）。 */
export function denoiseFilter(strength: number): string | null {
  const s = clamp(Math.round(strength), 0, 100);
  if (s <= 0) return null;
  const nf = Math.round(-18 - (s / 100) * 22); // 1→-18dB 轻柔，100→-40dB 强力
  return `afftdn=nf=${nf}`;
}

/** atempo 单级范围 0.5–100，0.5 以下需级联；本站速度范围 0.5–2 单级足够，仍做级联保险。 */
export function atempoChain(speed: number): string[] {
  const out: string[] = [];
  let rest = clamp(speed, 0.25, 4);
  while (rest < 0.5) { out.push("atempo=0.5"); rest /= 0.5; }
  while (rest > 2) { out.push("atempo=2.0"); rest /= 2; }
  if (Math.abs(rest - 1) > 0.001) out.push(`atempo=${num(rest)}`);
  return out;
}

/** 单段处理链（不含裁剪/拼接）：降噪→变调→变速→音量→淡入淡出→响度。顺序固定保证可预期。 */
export function buildEditChain(opts: EditOptions): string {
  const parts: string[] = [];
  const dn = denoiseFilter(opts.denoise);
  if (dn) parts.push("highpass=f=60", dn);
  const semis = clamp(Math.round(opts.pitchSemitones), -12, 12);
  if (semis !== 0) {
    const ratio = Math.pow(2, semis / 12);
    // asetrate 改采样率实现变调（同时改变时长），atempo 反向补偿恢复时长
    parts.push(`asetrate=44100*${num(ratio)}`, "aresample=44100", ...atempoChain(1 / ratio));
  }
  parts.push(...atempoChain(opts.speed));
  const vol = clamp(opts.volumeDb, -20, 20);
  if (vol !== 0) parts.push(`volume=${num(vol)}dB`);
  if (opts.fadeIn > 0) parts.push(`afade=t=in:st=0:d=${num(clamp(opts.fadeIn, 0, 30))}`);
  if (opts.fadeOut > 0 && opts.totalDuration > opts.fadeOut) {
    const st = Math.max(0, opts.totalDuration - opts.fadeOut);
    parts.push(`afade=t=out:st=${num(st)}:d=${num(clamp(opts.fadeOut, 0, 30))}`);
  }
  if (opts.normalize) parts.push("loudnorm=I=-16:LRA=11:TP=-1.5");
  return parts.join(",");
}

/**
 * 构建完整 ffmpeg 参数：多文件多段 → 一条输出。
 * 每段 atrim+asetpts 后 concat；单段单文件走简单链。
 */
export function buildEditArgs(
  inputNames: string[],
  segments: Segment[],
  opts: EditOptions,
  format: AudioFormat,
  bitrateKbps: number,
  outputName: string,
): string[] {
  const spec = FORMAT_SPECS[format];
  const args: string[] = ["-y"];
  for (const name of inputNames) args.push("-i", name);
  const chain = buildEditChain(opts);
  const segs = segments.length ? segments : inputNames.map((_, i) => ({ fileIndex: i, start: 0, end: 0 }));

  if (segs.length === 1 && segs[0].start <= 0 && segs[0].end <= 0) {
    args.push("-vn");
    if (chain) args.push("-af", chain);
  } else {
    const labels: string[] = [];
    const graph: string[] = [];
    segs.forEach((seg, i) => {
      const label = `s${i}`;
      const trim = seg.end > seg.start
        ? `atrim=start=${num(Math.max(0, seg.start))}:end=${num(seg.end)}`
        : `atrim=start=${num(Math.max(0, seg.start))}`;
      graph.push(`[${seg.fileIndex}:a]${trim},asetpts=PTS-STARTPTS[${label}]`);
      labels.push(`[${label}]`);
    });
    let tail = `${labels.join("")}concat=n=${segs.length}:v=0:a=1`;
    if (chain) tail += `,${chain}`;
    graph.push(`${tail}[out]`);
    args.push("-filter_complex", graph.join(";"), "-map", "[out]");
  }
  args.push(...spec.codecArgs(clamp(bitrateKbps, 32, 320)), outputName);
  return args;
}

/** 批量转换：单文件只换格式/码率（可带降噪与响度），不裁剪。 */
export function buildConvertArgs(
  inputName: string,
  opts: Pick<EditOptions, "denoise" | "normalize" | "volumeDb">,
  format: AudioFormat,
  bitrateKbps: number,
  outputName: string,
): string[] {
  return buildEditArgs([inputName], [{ fileIndex: 0, start: 0, end: 0 }],
    { ...DEFAULT_EDIT, ...opts }, format, bitrateKbps, outputName);
}

export function outputNameFor(sourceName: string, format: AudioFormat, suffix = "-edited"): string {
  const base = sourceName.replace(/\.[^.]+$/, "") || "audio";
  return `${base}${suffix}.${FORMAT_SPECS[format].ext}`;
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}
