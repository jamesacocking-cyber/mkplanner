# AI upscaler for the wallpaper creator

Cut-outs from small photos are made sharper with Real-ESRGAN's compact general model, run in the browser
on the graphics card. Nothing is uploaded.

- `realesr-general-x4v3.f16.bin` and `.json`: the weights of `realesr-general-x4v3` (SRVGGNetCompact: 64 features,
  32 convolutions, PReLU, 4× pixel shuffle) from [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN)
  release v0.2.5.0, by Xintao Wang et al., BSD-3-Clause (`LICENSE-Real-ESRGAN.txt`). Converted to float16,
  with convolutions in TensorFlow's [kh, kw, in, out] layout and the last layer's channels reordered for
  `depthToSpace`. The `.json` lists the tensors in file order.
- `tf-webgl.min.js`: TensorFlow.js 4.22.0 core with the WebGL backend, bundled into one ES module with esbuild
  (`export * from '@tensorflow/tfjs-core'; import '@tensorflow/tfjs-backend-webgl';`). Apache-2.0
  (`LICENSE-tfjs.txt`); it includes `long` 4.0.0 (Apache-2.0) and `seedrandom` 3.0.5 (MIT, `LICENSE-seedrandom.txt`).

The network itself is written out in `src/upscale.js`.
