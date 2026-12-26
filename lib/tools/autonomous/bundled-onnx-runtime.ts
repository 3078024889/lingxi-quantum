/** Keep inference on the version-matched ONNX assets bundled with the site. */
export function configureBundledOnnxRuntime(wasm:object|undefined) {
 if (!wasm) return;
 Object.assign(wasm,{
  numThreads:1,
  wasmPaths:{
   mjs:"/runtime/food-onnx/ort-wasm-simd-threaded.asyncify.mjs",
   wasm:"/runtime/food-onnx/ort-wasm-simd-threaded.asyncify.wasm",
  },
 });
}
