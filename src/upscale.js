// AI upscaling for cut-outs from small photos (wallpaper creator).
// Real-ESRGAN's compact general model (realesr-general-x4v3, BSD-3-Clause, Xintao Wang et al.) runs in the
// browser on the graphics card through TensorFlow.js (WebGL). Nothing leaves the device. The weights
// (2.4 MB, float16) load the first time it's needed. See vendor/upscaler/README.md.
//
// The network: a 3×3 convolution to 64 features, 32 more 3×3 convolutions, each followed by a PReLU,
// a last convolution to 48 channels, a 4× pixel shuffle, plus the input enlarged 4× (nearest).
// Big pictures go through in tiles, each with a margin of real neighbours so no seams show.

const VENDOR = new URL('../vendor/upscaler/', import.meta.url);
let ready = null;

function half(h) { // float16 bits to a number
  const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 0x1f, m = h & 0x3ff;
  if (e === 0) return s * m * 2 ** -24;
  if (e === 31) return m ? NaN : s * Infinity;
  return s * (1 + m / 1024) * 2 ** (e - 15);
}

export function load() {
  ready ??= (async () => {
    const tf = await import('../vendor/upscaler/tf-webgl.min.js');
    if (!(await tf.setBackend('webgl'))) throw new Error('this browser can’t use the graphics card (WebGL)');
    await tf.ready();
    const [man, buf] = await Promise.all([
      fetch(new URL('realesr-general-x4v3.json', VENDOR)).then((r) => r.json()),
      fetch(new URL('realesr-general-x4v3.f16.bin', VENDOR)).then((r) => { if (!r.ok) throw new Error(`the model didn’t load (${r.status})`); return r.arrayBuffer(); }),
    ]);
    const bits = new Uint16Array(buf), W = {};
    let off = 0;
    for (const t of man.tensors) {
      const n = t.shape.reduce((a, b) => a * b, 1), f = new Float32Array(n);
      for (let i = 0; i < n; i++) f[i] = half(bits[off + i]);
      off += n;
      W[t.name] = tf.tensor(f, t.shape);
    }
    return { tf, W };
  })();
  ready.catch(() => { ready = null; }); // let a later try start again
  return ready;
}

function net({ tf, W }, x) { // x: [1, h, w, 3], 0..1 → [1, 4h, 4w, 3]
  return tf.tidy(() => {
    const conv = (o, i, act = true) => tf.fused.conv2d({
      x: o, filter: W[`body.${i}.weight`], bias: W[`body.${i}.bias`], strides: 1, pad: 'same',
      activation: act ? 'prelu' : 'linear', preluActivationWeights: act ? W[`body.${i + 1}.weight`] : undefined,
    });
    let o = conv(x, 0);
    for (let i = 0; i < 32; i++) o = conv(o, 2 + 2 * i);
    o = tf.depthToSpace(conv(o, 66, false), 4, 'NHWC');
    const [, h, w] = x.shape;
    return tf.clipByValue(tf.add(o, tf.image.resizeNearestNeighbor(x, [h * 4, w * 4])), 0, 1);
  });
}

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });

// Upscale a picture (its colours; alpha is ignored) so its long side is `target` px, at most 4×.
export async function upscale(src, { target = 4000, tile = 192, pad = 24, progress } = {}) {
  const m = await load(), { tf } = m;
  const w = src.width, h = src.height, k = Math.min(4, target / Math.max(w, h));
  const out = canvas(w * k, h * k), ox = out.getContext('2d');
  ox.imageSmoothingQuality = 'high';
  const sc = canvas(w, h), sx = sc.getContext('2d', { willReadFrequently: true });
  sx.drawImage(src, 0, 0);
  const px = sx.getImageData(0, 0, w, h).data;
  const tc = canvas(1, 1), tx = tc.getContext('2d');
  const tiles = [];
  for (let y = 0; y < h; y += tile) for (let x = 0; x < w; x += tile) tiles.push([x, y]);
  for (const [n, [x, y]] of tiles.entries()) {
    const x0 = Math.max(0, x - pad), y0 = Math.max(0, y - pad), x1 = Math.min(w, x + tile + pad), y1 = Math.min(h, y + tile + pad);
    const tw = x1 - x0, th = y1 - y0, f = new Float32Array(tw * th * 3);
    for (let r = 0; r < th; r++) {
      for (let c = 0; c < tw; c++) {
        const s = ((y0 + r) * w + x0 + c) * 4, d = (r * tw + c) * 3;
        f[d] = px[s] / 255; f[d + 1] = px[s + 1] / 255; f[d + 2] = px[s + 2] / 255;
      }
    }
    const input = tf.tensor4d(f, [1, th, tw, 3]), y4 = net(m, input);
    input.dispose();
    const data = await y4.data();
    y4.dispose();
    tc.width = tw * 4; tc.height = th * 4;
    const img = tx.createImageData(tw * 4, th * 4), dd = img.data;
    for (let i = 0, q = 0; i < data.length; i += 3, q += 4) { dd[q] = data[i] * 255 + 0.5; dd[q + 1] = data[i + 1] * 255 + 0.5; dd[q + 2] = data[i + 2] * 255 + 0.5; dd[q + 3] = 255; }
    tx.putImageData(img, 0, 0);
    // keep only this tile's own area, on whole pixels so neighbouring tiles meet exactly
    const cx0 = Math.round(x * k), cy0 = Math.round(y * k), cx1 = Math.round(Math.min(w, x + tile) * k), cy1 = Math.round(Math.min(h, y + tile) * k);
    ox.save(); ox.beginPath(); ox.rect(cx0, cy0, cx1 - cx0, cy1 - cy0); ox.clip();
    ox.drawImage(tc, x0 * k, y0 * k, tw * k, th * k);
    ox.restore();
    progress?.((n + 1) / tiles.length);
    await new Promise((r) => setTimeout(r)); // let the page breathe between tiles
  }
  return out;
}
