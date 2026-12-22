// The cut-out model file only takes 1024 × 1024 pictures. This rewrites the file (in place, in memory) so the
// same model takes another size: the picture size written on its input and output, and the fixed sizes its
// enlarging steps ("Resize") ask for. It also takes off the extra outputs, which would keep over 100 MB busy.
// A minimal reader for the ONNX file format (protocol buffers), nothing more.

export function setPictureSize(b, size, was = 1024) {
  const num = (p) => { let v = 0, m = 1, c; do { c = b[p++]; v += (c & 127) * m; m *= 128; } while (c & 128); return [v, p]; };
  const put = (p, end, v) => { for (; p < end; p++) { b[p] = (v % 128) | (p < end - 1 ? 128 : 0); v = Math.floor(v / 128); } }; // same length as before
  const text = (f) => String.fromCharCode(...b.subarray(f.at, f.end));
  function* fields(at, end) { // the entries of one message: number, place, and value for plain numbers
    while (at < end) {
      const tagAt = at; let tag; [tag, at] = num(at);
      const f = { no: tag >>> 3, tagAt, at }, wire = tag & 7;
      if (wire === 0) [f.v, at] = num(at); else if (wire === 2) { [f.n, f.at] = num(at); at = f.at + f.n; } else at += wire === 1 ? 8 : 4;
      f.end = at; yield f;
    }
  }
  const all = (f, no) => [...fields(f.at, f.end)].filter((g) => g.no === no), one = (f, no) => all(f, no)[0];
  const scaled = (v) => Math.round((v * size) / was);
  const scale = (tensor) => { // the last two numbers of a list of whole numbers: height and width
    const raw = one(tensor, 9), n = all(tensor, 1).length;
    if (raw) { const v = new DataView(b.buffer, b.byteOffset + raw.at, raw.n); for (let i = raw.n / 8 - 2; i < raw.n / 8; i++) v.setBigInt64(i * 8, BigInt(scaled(Number(v.getBigInt64(i * 8, true)))), true); return; }
    const list = all(tensor, 7), spots = []; if (!list.length) throw new Error(`the model file has an unknown list format (${n})`);
    for (const f of list) { if (f.v !== undefined) spots.push([f.at, f.end, f.v]); else for (let p = f.at; p < f.end;) { const [v, e] = num(p); spots.push([p, e, v]); p = e; } }
    for (const [p, e, v] of spots.slice(-2)) put(p, e, scaled(v));
  };
  const graph = one({ at: 0, end: b.length }, 7), made = new Map(), kept = new Map(), resizes = [];
  for (const f of fields(graph.at, graph.end)) {
    if (f.no === 13) b[f.tagAt] = 0x1a; // notes on sizes in between: now wrong, so file them under an unused number
    else if (f.no === 5) kept.set(text(one(f, 8)), f);
    else if (f.no === 1) {
      const op = text(one(f, 4)), node = { op, f, in: all(f, 1).map(text) };
      for (const o of all(f, 2)) made.set(text(o), node);
      if (op === 'Resize') resizes.push(node);
    } else if (f.no === 11 || f.no === 12) {
      const name = text(one(f, 1));
      if (f.no === 12 && name !== 'output') { b[f.tagAt] = 0x1a; continue; }
      const shape = one(one(one(f, 2), 1), 2);
      for (const d of all(shape, 1).slice(-2)) { const v = one(d, 1); put(v.at, v.end, size); }
    }
  }
  const done = new Set();
  const fix = (name) => { // the list of sizes is stored as it is, as a constant, or joined from two parts
    if (done.has(name)) return; done.add(name);
    if (kept.has(name)) return scale(kept.get(name));
    const n = made.get(name);
    if (n?.op === 'Constant') return scale(one(all(n.f, 5).find((a) => one(a, 5)), 5));
    if (n?.op === 'Concat') return fix(n.in.at(-1));
    throw new Error(`the model file asks for sizes in an unknown way (${n?.op})`);
  };
  for (const r of resizes) fix(r.in[3]);
  return b;
}
