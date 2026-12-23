// Small image tools for the cut-out (src/cutout-worker.js and its helpers). Pictures are plain arrays, one byte
// or number per pixel, or four for RGBA photos.

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const over = (a, t = 0.5) => Uint8Array.from(a, (v) => (v > t ? 1 : 0));
export const count = (m) => { let n = 0; for (let i = 0; i < m.length; i++) n += m[i]; return n; };

export function resizeMap(src, sw, sh, dw, dh) { // bilinear, pixel centres lined up
  const out = new Float32Array(dw * dh), fx = sw / dw, fy = sh / dh;
  const x0 = new Int32Array(dw), x1 = new Int32Array(dw), tx = new Float32Array(dw);
  for (let x = 0; x < dw; x++) { const s = Math.min(sw - 1, Math.max(0, (x + 0.5) * fx - 0.5)); x0[x] = s; x1[x] = Math.min(sw - 1, x0[x] + 1); tx[x] = s - x0[x]; }
  for (let y = 0; y < dh; y++) {
    const s = Math.min(sh - 1, Math.max(0, (y + 0.5) * fy - 0.5)), a = Math.floor(s) * sw, b = Math.min(sh - 1, Math.floor(s) + 1) * sw, t = s - Math.floor(s);
    for (let x = 0; x < dw; x++) {
      const p = src[a + x0[x]] * (1 - tx[x]) + src[a + x1[x]] * tx[x], q = src[b + x0[x]] * (1 - tx[x]) + src[b + x1[x]] * tx[x];
      out[y * dw + x] = p * (1 - t) + q * t;
    }
  }
  return out;
}

// Distance from every pixel to the nearest one where `at` is `val` (Felzenszwalb & Huttenlocher).
// Nothing outside the picture counts, so a board that runs off the photo isn't thin at the edge.
export function distanceTo(at, val, w, h) {
  const INF = 1e12, n = Math.max(w, h), d = new Float64Array(w * h), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let i = 0; i < d.length; i++) d[i] = at[i] === val ? 0 : INF;
  const pass = (len, off, step) => {
    for (let i = 0; i < len; i++) f[i] = d[off + i * step];
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < len; q++) {
      let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); }
      v[++k] = q; z[k] = s; z[k + 1] = INF;
    }
    for (let q = 0, j = 0; q < len; q++) { while (z[j + 1] < q) j++; d[off + q * step] = (q - v[j]) ** 2 + f[v[j]]; }
  };
  for (let x = 0; x < w; x++) pass(h, x, w);
  for (let y = 0; y < h; y++) pass(w, y * w, 1);
  const out = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) out[i] = Math.sqrt(Math.min(d[i], INF));
  return out;
}

// Label the 4-connected areas where `on(i)` is true. Returns the labels (0 = none) and each area's facts.
export function areas(on, w, h) {
  const lab = new Int32Array(w * h), stack = new Int32Array(w * h), list = [null];
  for (let s = 0; s < lab.length; s++) {
    if (lab[s] || !on(s)) continue;
    const id = list.length, a = { id, n: 0, start: s, x0: w, y0: h, x1: 0, y1: 0, sides: 0 };
    let top = 0; stack[top++] = s; lab[s] = id;
    while (top) {
      const i = stack[--top], x = i % w, y = (i - x) / w;
      a.n++;
      if (x < a.x0) a.x0 = x; if (x > a.x1) a.x1 = x; if (y < a.y0) a.y0 = y; if (y > a.y1) a.y1 = y;
      if (x > 0) { if (!lab[i - 1] && on(i - 1)) { lab[i - 1] = id; stack[top++] = i - 1; } } else a.sides |= 1;
      if (x < w - 1) { if (!lab[i + 1] && on(i + 1)) { lab[i + 1] = id; stack[top++] = i + 1; } } else a.sides |= 2;
      if (y > 0) { if (!lab[i - w] && on(i - w)) { lab[i - w] = id; stack[top++] = i - w; } } else a.sides |= 4;
      if (y < h - 1) { if (!lab[i + w] && on(i + w)) { lab[i + w] = id; stack[top++] = i + w; } } else a.sides |= 8;
    }
    list.push(a);
  }
  return { lab, list };
}

export function boxBlur(src, w, h, r) { // mean over a (2r+1)² window, cut short at the picture's edge
  const mid = new Float32Array(w * h), out = new Float32Array(w * h);
  const pass = (from, to, len, lines, step, next) => {
    for (let l = 0; l < lines; l++) {
      const o = l * next; let s = 0, n = 0;
      for (let i = 0; i < Math.min(r, len); i++) { s += from[o + i * step]; n++; }
      for (let i = 0; i < len; i++) {
        if (i + r < len) { s += from[o + (i + r) * step]; n++; }
        if (i - r > 0) { s -= from[o + (i - r - 1) * step]; n--; }
        to[o + i * step] = s / n;
      }
    }
  };
  pass(src, mid, w, h, 1, w); pass(mid, out, h, w, w, 1);
  return out;
}

export function shrink(photo, W, H, w, h) { // RGBA bytes made smaller: every pixel is the mean of the ones it covers
  const out = new Float32Array(w * h * 4), n = new Uint32Array(w * h), cx = Int32Array.from({ length: W }, (_, x) => Math.floor((x * w) / W));
  for (let y = 0, i = 0; y < H; y++) {
    const row = Math.floor((y * h) / H) * w;
    for (let x = 0; x < W; x++, i += 4) { const j = row + cx[x], k = j * 4; n[j]++; out[k] += photo[i]; out[k + 1] += photo[i + 1]; out[k + 2] += photo[i + 2]; }
  }
  for (let j = 0; j < n.length; j++) { const m = n[j] || 1; for (let k = 0; k < 3; k++) out[j * 4 + k] /= m; out[j * 4 + 3] = 255; }
  return out;
}
