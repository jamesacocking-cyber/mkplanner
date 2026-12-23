// Cuts a keyboard out of a photo, in the browser: the photo never leaves the device. The page's side of it:
// getting the model, preparing the pictures and running the steps. The work itself is in src/cutout-worker.js.
//
// The model is ISNet, as packed by IMG.LY for their background remover (AGPL), from their server. It looks at
// the photo at several sizes, because at any one size it can miss a part of the board (it once dropped a whole
// space bar at 1024, and kept it at every other size). One more look has room around the photo, for close-ups
// (src/cutout-room.js). Small sizes also need far less memory, so phones use the half-size model at small sizes.
const FROM = window.__wpBgPath ?? 'https://staticimgly.com/@imgly/background-removal-data/1.4.5/dist/'; // tests point this at a local copy
const FULL = { model: 'medium', first: 576, more: [1024, 704], most: 4096 };
const LIGHT = { model: 'small', first: 576, more: [768], most: 3000 };
const ROOM = { size: 576, photo: 339 }, LEAST = 448; // LEAST: when a device has too little memory for all other looks
const SIMD = (() => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch { return false; } })();

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, size) { // one piece of a file, tried up to four times
  for (let n = 0; ; n++) {
    try {
      const r = await fetch(url, n ? { cache: 'reload' } : {}); if (!r.ok) throw new Error(`status ${r.status}`);
      const b = await r.blob(); if (size && b.size !== size) throw new Error(`got ${b.size} of ${size} bytes`);
      return b;
    } catch (e) {
      if (n === 3) throw Object.assign(new Error(`The cut-out model didn't finish downloading (${e.message}). Check the connection.`), { plain: true });
      await wait(700 * 2 ** n);
    }
  }
}
const kept = {}; // files by name, once they're here (as blobs, which the browser can move out of memory)
let list = null;
async function files(names, progress) {
  list ??= JSON.parse(await (await get(`${FROM}resources.json`)).text());
  const todo = names.filter((n) => !kept[n]).flatMap((n) => list[n].chunks.map((c, i) => ({ n, i, c })));
  if (todo.length) {
    const total = todo.reduce((s, { c }) => s + c.offsets[1] - c.offsets[0], 0), parts = {}; let done = 0;
    progress(0, total);
    const queue = [...todo];
    await Promise.all([0, 1, 2, 3].map(async () => {
      for (let t; (t = queue.shift());) {
        const size = t.c.offsets[1] - t.c.offsets[0];
        (parts[t.n] ??= [])[t.i] = await get(FROM + t.c.hash, size); done += size; progress(done, total);
      }
    }));
    for (const n in parts) kept[n] = new Blob(parts[n], { type: list[n].mime ?? 'application/octet-stream' });
  }
  return names.map((n) => kept[n]);
}

function work(message, give = []) { // one job in its own worker
  return new Promise((ok, fail) => {
    const w = new Worker(new URL('./cutout-worker.js', import.meta.url), { type: 'module' });
    const end = (f, v) => { w.terminate(); f(v); };
    w.onmessage = ({ data }) => (data.error ? end(fail, new Error(data.error)) : end(ok, data));
    w.onerror = (e) => { e.preventDefault?.(); end(fail, new Error(e.message || "a part of the page didn't load")); };
    w.postMessage(message, give);
  });
}

function pixels(img, a, w, h) { // the area `a` of a picture as RGBA bytes, w × h
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high';
  x.drawImage(img, a.x, a.y, a.w, a.h, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data; c.width = c.height = 0; // gives the canvas's memory back at once
  return d;
}

// Where the main thing is in a look, as an area of the photo with plenty of room around it. Null if it fills
// most of the photo anyway.
function closer({ data, size }, img) {
  const cols = new Uint32Array(size), rows = new Uint32Array(size), few = size * 0.01;
  for (let i = 0; i < data.length; i++) if (data[i] > 0.5) { cols[i % size]++; rows[Math.floor(i / size)]++; }
  const span = (a) => { const l = a.findIndex((n) => n > few), r = a.findLastIndex ? a.findLastIndex((n) => n > few) : size - 1 - [...a].reverse().findIndex((n) => n > few); return l < 0 ? null : [l / size, (r + 1) / size]; };
  const x = span(cols), y = span(rows); if (!x || !y || Math.max(x[1] - x[0], y[1] - y[0]) > 0.5) return null;
  const W = img.width, H = img.height, side = Math.max((x[1] - x[0]) * W, (y[1] - y[0]) * H), room = 0.3 * side;
  const x0 = Math.max(0, Math.floor(x[0] * W - room)), y0 = Math.max(0, Math.floor(y[0] * H - room));
  return { x: x0, y: y0, w: Math.min(W, Math.ceil(x[1] * W + room)) - x0, h: Math.min(H, Math.ceil(y[1] * H + room)) - y0 };
}

// The cut-out as a canvas, with `rect`: where it sits in the photo ({ x, y } in a photo of W × H).
// `light` is for phones. `say(text)` hears what's going on.
export async function cutOut(img, options = {}) {
  const awake = navigator.wakeLock?.request('screen').catch(() => null); // when a phone turns its screen off, the page stops too
  try { return await inSteps(img, options); } finally { (await awake)?.release().catch(() => {}); }
}
async function inSteps(img, { light = false, say = () => {} }) {
  const set = light ? LIGHT : FULL, runtimeName = SIMD ? 'ort-wasm-simd.wasm' : 'ort-wasm.wasm', mb = (n) => Math.round(n / 1e6);
  const [model, runtime] = await files([`/models/${set.model}`, `/onnxruntime-web/${runtimeName}`], (n, all) => say(`downloading the cut-out model, ${mb(n)} of ${mb(all)} MB (first time only)`));
  const steps = set.more.length + 3; let step = 0; const next = () => say(`step ${Math.min(++step, steps)} of ${steps}`);
  const look = (area, size, room) => { const side = room ?? size, photo = pixels(img, area, side, side); return work({ job: 'look', model, runtime, runtimeName, size, photo, room, shape: area.w / area.h }, [photo.buffer]); };
  const two = !light && (navigator.deviceMemory ?? 8) >= 8 && (navigator.hardwareConcurrency ?? 2) >= 4; // looks at once
  const run = async (area, first) => {
    const looks = first ? [first] : [], failed = [], sizes = first ? [] : [set.first];
    const one = async (...a) => { next(); try { looks.push(await look(area, ...a)); } catch (e) { failed.push(e); console.warn('Cut-out, one look:', e); } }; // one that fails doesn't spoil the rest
    const todo = [...sizes, ...set.more].map((size) => [size]).concat([[ROOM.size, ROOM.photo]]), lane = async () => { while (todo.length) await one(...todo.shift()); };
    await Promise.all(two ? [lane(), lane()] : [lane()]);
    if (!looks.some((l) => !l.room)) await one(LEAST);
    if (!looks.length) throw failed[0];
    next();
    const k = Math.min(1, set.most / Math.max(area.w, area.h)), W = Math.max(1, Math.round(area.w * k)), H = Math.max(1, Math.round(area.h * k)), photo = pixels(img, area, W, H);
    return { ...(await work({ job: 'cut', looks, photo, W, H }, [photo.buffer])), W, H, k };
  };
  const whole = { x: 0, y: 0, w: img.width, h: img.height };
  next();
  let first = null; try { first = await look(whole, set.first); } catch (e) { console.warn('Cut-out, first look:', e); }
  let area = (first && closer(first, img)) ?? whole, out = null;
  if (area !== whole) { // a small board in a big photo: go closer, unless that cuts a part of the board off
    step = 0; out = await run(area, null);
    const b = out.box, cutOff = !b || (b.x < 0 && area.x > 0) || (b.y < 0 && area.y > 0) || (b.x + b.w > out.W && area.x + area.w < img.width) || (b.y + b.h > out.H && area.y + area.h < img.height);
    if (cutOff) { area = whole; out = null; step = 1; }
  }
  out ??= await run(whole, first);
  if (!out.box) throw Object.assign(new Error('No keyboard found in this photo.'), { plain: true });
  return picture(out, img, out.k, area);
}

// The same along lines that were fitted by hand (src/outline-editor.js), without the model. Their points are in
// shares of the photo's width and height.
export async function cutAlong(img, lines, { light = false } = {}) {
  const span = (i, size) => { // the part of the photo that's needed, with a bit of room
    let a = 1, b = 0; for (const l of lines) for (const p of l.points) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); }
    const room = 0.02 * (b - a) * size + 8, from = Math.max(0, Math.floor(a * size - room)); return [from, Math.min(size, Math.ceil(b * size + room)) - from];
  };
  const [x, w] = span(0, img.width), [y, h] = span(1, img.height), longest = Math.max(w, h), k = Math.min(1, (light ? LIGHT : FULL).most / longest), W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k));
  const near = lines.map(({ points, free }) => ({ free, points: points.map((p) => [(p[0] * img.width - x) / w, (p[1] * img.height - y) / h]) })), photo = pixels(img, { x, y, w, h }, W, H);
  const out = await work({ job: 'cut', lines: near, grow: Math.max(img.width, img.height) / longest, photo, W, H }, [photo.buffer]);
  if (!out.box) throw Object.assign(new Error('There is nothing inside this outline.'), { plain: true });
  return picture(out, img, k, { x, y });
}

function picture({ box, photo }, img, k, area) { // the worker's answer as a canvas that knows where it sits in the photo
  const c = document.createElement('canvas'); c.width = box.w; c.height = box.h;
  c.getContext('2d').putImageData(new ImageData(photo, box.w, box.h), 0, 0);
  c.rect = { x: box.x + area.x * k, y: box.y + area.y * k, W: img.width * k, H: img.height * k };
  return c;
}
