# ort.wasm-core.min.js

The JavaScript part of onnxruntime-web 1.17.0 (https://github.com/microsoft/onnxruntime, npm `onnxruntime-web`,
`dist/ort.wasm-core.min.js`), without threads or WebGL. Two changes: the source map line is gone, and
`export default ort;` is added at the end so a module can import it.

Licence: MIT (Microsoft), see LICENSE. The matching `ort-wasm-simd.wasm` comes from IMG.LY with the cut-out model
(`src/cutout.js`); this version has to stay in step with it. Used by `src/cutout-worker.js`.
