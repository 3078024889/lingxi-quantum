/**
 * AI 图片检测「特征依据」层（浏览器本地，零上传）。
 * 只做可核对的事实提取：文件元数据中的生成工具线索、相机拍摄线索、
 * IPTC 数字来源类型。线索 ≠ 结论：元数据可被编辑/剥离，缺失不证明真伪。
 */
export type ClueKind = "generator" | "camera" | "editor" | "source-type";
export interface EvidenceClue { kind: ClueKind; labelZh: string; labelEn: string; detail: string }
export interface MetadataEvidence {
  clues: EvidenceClue[];
  /** 命中的生成工具名（去重），如 ["Midjourney"] */
  generators: string[];
  hasCameraExif: boolean;
  scannedBytes: number;
}

const GENERATORS: { name: string; patterns: RegExp[] }[] = [
  { name: "Midjourney", patterns: [/midjourney/i] },
  { name: "DALL·E / ChatGPT", patterns: [/dall[-\s·]?e/i, /chatgpt/i, /openai/i] },
  { name: "Stable Diffusion", patterns: [/stable\s?diffusion/i, /automatic1111/i, /invokeai/i] },
  { name: "ComfyUI", patterns: [/comfyui/i] },
  { name: "NovelAI", patterns: [/novelai/i] },
  { name: "Adobe Firefly", patterns: [/firefly/i] },
  { name: "Google Imagen / Gemini", patterns: [/imagen/i, /gemini/i, /synthid/i] },
  { name: "FLUX", patterns: [/\bflux(\.1|dev|schnell|pro)?\b/i] },
  { name: "Ideogram", patterns: [/ideogram/i] },
  { name: "Leonardo AI", patterns: [/leonardo\.ai/i] },
  { name: "即梦 / 豆包", patterns: [/jimeng/i, /doubao/i] },
  { name: "通义万相", patterns: [/wanxiang/i, /tongyi/i] },
];
const EDITORS = [/photoshop/i, /lightroom/i, /gimp/i, /snapseed/i, /meitu/i, /醒图/, /美图/];
/** SD 系 PNG 文本块常见参数串：Steps/Sampler/Seed/CFG 组合出现才算强线索 */
const SD_PARAMS = /(steps:\s*\d+|sampler:\s*\w+|cfg scale:\s*[\d.]+|seed:\s*\d+|negative prompt:)/gi;

/** 扫描文件头尾元数据区（生成信息多在头部 XMP/PNG 文本块，尾部防追加）。 */
export async function scanMetadataEvidence(file: File): Promise<MetadataEvidence> {
  const HEAD = 2 * 1024 * 1024, TAIL = 512 * 1024;
  const head = new Uint8Array(await file.slice(0, HEAD).arrayBuffer());
  const tail = file.size > HEAD + TAIL
    ? new Uint8Array(await file.slice(file.size - TAIL).arrayBuffer()) : new Uint8Array();
  const decode = (b: Uint8Array) => {
    let s = "";
    for (let i = 0; i < b.length; i += 32768)
      s += String.fromCharCode(...b.subarray(i, i + 32768));
    return s;
  };
  const text = decode(head) + "\n" + decode(tail);
  const clues: EvidenceClue[] = [];
  const generators: string[] = [];
  for (const g of GENERATORS) {
    if (g.patterns.some((p) => p.test(text))) {
      generators.push(g.name);
      clues.push({ kind: "generator", labelZh: "元数据含生成工具线索", labelEn: "Generator clue in metadata", detail: g.name });
    }
  }
  const sdHits = text.match(SD_PARAMS)?.length ?? 0;
  if (sdHits >= 2 && !generators.length) {
    generators.push("Stable Diffusion 系参数");
    clues.push({ kind: "generator", labelZh: "含扩散模型生成参数", labelEn: "Diffusion generation parameters found", detail: `Steps/Sampler/Seed 等 ${sdHits} 项` });
  }
  if (/trainedAlgorithmicMedia/i.test(text))
    clues.push({ kind: "source-type", labelZh: "IPTC 标注为 AI 生成", labelEn: "IPTC marks trained algorithmic media", detail: "DigitalSourceType" });
  else if (/digitalCapture/i.test(text))
    clues.push({ kind: "source-type", labelZh: "IPTC 标注为实拍捕获", labelEn: "IPTC marks digital capture", detail: "DigitalSourceType" });
  for (const p of EDITORS) {
    const m = text.match(p);
    if (m) { clues.push({ kind: "editor", labelZh: "经图片编辑软件处理", labelEn: "Processed by image editor", detail: m[0] }); break; }
  }
  return { clues, generators, hasCameraExif: false, scannedBytes: head.length + tail.length };
}

/* ---------- 历史记录（仅存结论摘要，不存图片，保隐私） ---------- */
export interface CheckHistoryEntry {
  name: string; at: number; score: number | null; band: string; c2pa: string; generators: string[];
}
const HISTORY_KEY = "lingxi-ai-check-history-v1";
const HISTORY_MAX = 50;
export function loadCheckHistory(): CheckHistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((x) => x && typeof x.name === "string") : [];
  } catch { return []; }
}
export function saveCheckHistory(entry: CheckHistoryEntry): CheckHistoryEntry[] {
  const list = [entry, ...loadCheckHistory()].slice(0, HISTORY_MAX);
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list)); } catch { /* 隐私模式忽略 */ }
  return list;
}
export function clearCheckHistory(): void {
  try { localStorage.removeItem(HISTORY_KEY); } catch { /* ignore */ }
}
