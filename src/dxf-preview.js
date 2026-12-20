// Tiny DXF → SVG for plate previews: LINE, ARC, CIRCLE and LWPOLYLINE in the ENTITIES section
// (what Cipulot's plate files use). Returns an <svg> element, or null if nothing was drawn.
export function dxfToSvg(text) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l, i) => l.trim() === 'ENTITIES' && lines[i - 1]?.trim() === '2');
  if (start < 0) return null;
  const ents = [];
  let cur = null;
  for (let i = start + 1; i + 1 < lines.length; i += 2) {
    const code = lines[i].trim(), val = lines[i + 1].trim();
    if (code === '0') {
      if (cur) ents.push(cur);
      if (val === 'ENDSEC') { cur = null; break; }
      cur = { type: val, v: {}, pts: [] };
    } else if (cur) {
      if (cur.type === 'LWPOLYLINE' && (code === '10' || code === '20')) {
        if (code === '10') cur.pts.push([Number(val), 0]); else cur.pts[cur.pts.length - 1][1] = Number(val);
      } else cur.v[code] = Number(val);
      if (code === '70') cur.closed = (Number(val) & 1) === 1;
    }
  }
  const d = [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const see = (x, y) => { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); };
  const f = (n) => Math.round(n * 100) / 100;
  for (const e of ents) {
    const v = e.v;
    if (e.type === 'LINE') {
      d.push(`M${f(v[10])} ${f(-v[20])}L${f(v[11])} ${f(-v[21])}`); see(v[10], v[20]); see(v[11], v[21]);
    } else if (e.type === 'CIRCLE') {
      const [x, y, r] = [v[10], v[20], v[40]];
      d.push(`M${f(x - r)} ${f(-y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`); see(x - r, y - r); see(x + r, y + r);
    } else if (e.type === 'ARC') {
      const [x, y, r] = [v[10], v[20], v[40]];
      const a0 = (v[50] * Math.PI) / 180;
      let a1 = (v[51] * Math.PI) / 180;
      if (a1 < a0) a1 += 2 * Math.PI;
      const p0 = [x + r * Math.cos(a0), y + r * Math.sin(a0)], p1 = [x + r * Math.cos(a1), y + r * Math.sin(a1)];
      const large = a1 - a0 > Math.PI ? 1 : 0;
      d.push(`M${f(p0[0])} ${f(-p0[1])}A${f(r)} ${f(r)} 0 ${large} 0 ${f(p1[0])} ${f(-p1[1])}`); see(...p0); see(...p1);
    } else if (e.type === 'LWPOLYLINE' && e.pts.length > 1) {
      d.push(`M${e.pts.map(([x, y]) => `${f(x)} ${f(-y)}`).join('L')}${e.closed ? 'Z' : ''}`); e.pts.forEach(([x, y]) => see(x, y));
    }
  }
  if (!d.length || !Number.isFinite(minX)) return null;
  const pad = 2;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `${f(minX - pad)} ${f(-maxY - pad)} ${f(maxX - minX + 2 * pad)} ${f(maxY - minY + 2 * pad)}`);
  svg.setAttribute('class', 'dxf');
  svg.setAttribute('role', 'img');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', d.join(''));
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '0.35');
  path.setAttribute('vector-effect', 'non-scaling-stroke');
  svg.append(path);
  svg.dataset.width = f(maxX - minX);
  svg.dataset.height = f(maxY - minY);
  return svg;
}
