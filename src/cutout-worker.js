// The heavy part of a cut-out, away from the page's own thread. src/cutout.js starts a worker for each job
// and ends it afterwards: that's the only way a browser gives the model's memory back.
import ort from '../vendor/onnxruntime/ort.wasm-core.min.js';
import { setPictureSize } from './onnx-size.js';
import { resizeMap, shrink } from './cutout-tools.js';
import { addRoom, middle } from './cutout-room.js';
import { outline } from './cutout-mask.js';
import { boxOf, finish, finishByHand } from './cutout-edge.js';

// One look at the photo: how much each spot belongs to the main thing in it (0..1), size × size. With `room`
// the photo is smaller than that (room × room, really `shape` times as wide as high) and gets room around it.
async function look({ model, runtime, runtimeName, size, photo, room, shape }) {
  if (room) photo = addRoom(photo, room, size, shape);
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { [runtimeName]: URL.createObjectURL(runtime) };
  let file = new Uint8Array(await model.arrayBuffer());
  setPictureSize(file, size);
  const session = await ort.InferenceSession.create(file, { executionProviders: ['wasm'], executionMode: 'sequential', enableCpuMemArena: false, enableMemPattern: false, graphOptimizationLevel: 'all' });
  file = null;
  const n = size * size, x = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = (photo[i * 4 + c] - 128) / 256;
  const { output } = await session.run({ input: new ort.Tensor('float32', x, [1, 3, size, size]) }, ['output']);
  let data = Float32Array.from(output.data, (v) => (v > 0 ? Math.min(1, v) : 0));
  if (room) data = middle(data, size, room);
  return [{ size: room || size, room: !!room, data }, [data.buffer]];
}

// The finished cut-out, cropped to the board: from all looks together, or along `lines` that were fitted by hand.
function cut({ looks, lines, grow, photo, W, H }) {
  if (lines) finishByHand(lines, grow, photo, W, H);
  else {
    const k = Math.min(1, 512 / Math.max(W, H)), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
    const maps = (room) => looks.filter((l) => l.room === room).map((l) => resizeMap(l.data, l.size, l.size, w, h));
    finish(outline(maps(false), w, h, shrink(photo, W, H, w, h), maps(true)), w, h, looks, photo, W, H);
  }
  const box = boxOf(photo, W, H); if (!box) return [{ box: null }, []];
  const out = new Uint8ClampedArray(box.w * box.h * 4);
  for (let y = 0; y < box.h; y++) {
    const from = y + box.y; if (from < 0 || from >= H) continue;
    const a = Math.max(0, box.x), b = Math.min(W, box.x + box.w);
    out.set(photo.subarray((from * W + a) * 4, (from * W + b) * 4), (y * box.w + a - box.x) * 4);
  }
  return [{ box, photo: out }, [out.buffer]];
}

self.onmessage = async ({ data }) => {
  try {
    const [out, give] = data.job === 'look' ? await look(data) : cut(data);
    self.postMessage(out, give);
  } catch (e) { self.postMessage({ error: String(e?.message ?? e) }); }
};
