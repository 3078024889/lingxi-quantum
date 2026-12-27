export const ORIGINALS_LIMITS = {
  files: 40,
  bytesPerFile: 48 * 1024 * 1024,
  bytesPerJob: 128 * 1024 * 1024,
  steps: 16,
  pixels: 20_000_000,
  timeout: 90_000,
} as const;

export type FileKind = "pdf" | "image" | "text" | "zip" | "unknown";

export function verifyFileBatch(files: readonly File[]) {
  const total = files.reduce((sum, file) => sum + file.size, 0);
  if (!files.length || files.length > ORIGINALS_LIMITS.files) throw Error("FILE_COUNT_LIMIT");
  if (files.some(file => file.size > ORIGINALS_LIMITS.bytesPerFile)
      || total > ORIGINALS_LIMITS.bytesPerJob) throw Error("FILE_SIZE_LIMIT");
}

export async function identifyFile(blob: Blob): Promise<FileKind> {
  const bytes = new Uint8Array(await blob.slice(0, 1024).arrayBuffer());
  const header = new TextDecoder().decode(bytes);
  if (header.startsWith("%PDF-")) return "pdf";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image";
  if (header.slice(1, 8) === "PNG\r\n\u001a\n") return "image";
  if (header.startsWith("GIF87a") || header.startsWith("GIF89a")) return "image";
  if (header.startsWith("RIFF") && header.slice(8, 12) === "WEBP") return "image";
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && [3, 5, 7].includes(bytes[2])) return "zip";
  if (bytes.length && !bytes.includes(0) && !header.includes("\ufffd")
    && !Array.from(bytes).some(value => value < 32 && value !== 9 && value !== 10 && value !== 13)) return "text";
  return "unknown";
}

export async function fingerprintFile(blob: Blob) {
  if (blob.size > ORIGINALS_LIMITS.bytesPerFile) throw Error("FILE_SIZE_LIMIT");
  const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export function cleanLocalName(name: string) {
  return Array.from(name.replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, "_").trim()).slice(0, 100).join("")
    .replace(/^\.+/, "") || "file";
}
