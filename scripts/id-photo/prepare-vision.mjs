import {createHash} from "node:crypto";
import {copyFile, mkdir, readFile, rename, writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";

const target = new URL("../../public/media/id-photo-vision-0.10.32/", import.meta.url);
const runtime = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/";
const models = "https://storage.googleapis.com/mediapipe-models/";
const assets = [
  ["vision_bundle.mjs", runtime + "vision_bundle.mjs", "de83c48ff329717a27aeb528d5ef5f47f077c628a5302dc483aca5b513e7464b"],
  ["wasm/vision_wasm_internal.js", runtime + "wasm/vision_wasm_internal.js", "6f6b86509cf9e163ea1cfec7edc8cf53732699c04781e4c21c557c1ba402310e"],
  ["wasm/vision_wasm_internal.wasm", runtime + "wasm/vision_wasm_internal.wasm", "cb3ec20026a9aecc2a81a93c25630ceb5389297ddb7a5f0bd61dd09cde606b9b"],
  ["wasm/vision_wasm_nosimd_internal.js", runtime + "wasm/vision_wasm_nosimd_internal.js", "9f8fc960e363f0fb2f42f7937b97ae9cf9a5630490f71031fa90caa9bb121938"],
  ["wasm/vision_wasm_nosimd_internal.wasm", runtime + "wasm/vision_wasm_nosimd_internal.wasm", "924274fcd5ac8985f6570a8573e7971b7bd2d580ba1b8f3beb0ba8f95db6347c"],
  ["face_landmarker.task", models + "face_landmarker/face_landmarker/float16/1/face_landmarker.task", "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff"],
  ["selfie_multiclass_256x256.tflite", models + "image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite", "c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0"],
];

const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
await mkdir(new URL("wasm/", target), {recursive: true});
await Promise.all(assets.map(async ([name, source, hash]) => {
  const file = new URL(name, target);
  const existing = await readFile(file).catch(() => null);
  if (existing && sha256(existing) === hash) return;

  const response = await fetch(source, {signal: AbortSignal.timeout(120_000)});
  if (!response.ok) throw new Error(`Could not download ${name} (${response.status})`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (sha256(bytes) !== hash) throw new Error(`Unexpected checksum for ${name}`);

  const temporary = new URL(`${name}.${process.pid}.tmp`, target);
  await writeFile(temporary, bytes);
  await rename(fileURLToPath(temporary), fileURLToPath(file));
}));
await copyFile(new URL("../../docs/third-party/qpdf-11.10.0-LICENSE.txt", import.meta.url), new URL("LICENSE-Apache-2.0.txt", target));
await writeFile(new URL("SOURCE.txt", target), "MediaPipe Tasks Vision 0.10.32 and MediaPipe models by Google, Apache-2.0. https://github.com/google-ai-edge/mediapipe\n" +
  assets.map(([name, source, hash]) => `${hash}  ${name}  ${source}`).join("\n") + "\n");
