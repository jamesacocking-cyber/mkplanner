// The strokes legends are drawn with: lines, dots, GMK's arrow and SVG paths. Everything is in
// mm (the caller scales the 2D context) and drawn in the context's current colours.

export function line(g, pts, { width = 0.62, close = false, cap = 'round' } = {}) {
  g.lineWidth = width;
  g.lineCap = cap;
  g.lineJoin = 'round';
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (close) g.closePath();
  g.stroke();
}

/** A filled dot, d across, in the box whose corner is (x, y) */
export function dot(g, x, y, d) {
  g.beginPath();
  g.arc(x + d / 2, y + d / 2, d / 2, 0, 2 * Math.PI);
  g.fill();
}

/**
 * GMK's arrowhead: solid, with swept-back barbs. Tip at (x, y), pointing along (dx, dy). notch
 * is how far back its middle reaches, of its length: 1 for a plain triangle.
 */
export function arrowHead(g, x, y, dx, dy, len = 2.8, wide = 3.1, notch = 0.72) {
  const at = (back, side) => [x - dx * back - dy * side, y - dy * back + dx * side];
  g.beginPath();
  [at(0, 0), at(len, wide / 2), at(len * notch, 0), at(len, -wide / 2)].forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
  g.closePath();
  g.fill();
}

/** A straight arrow from (x0, y0) to its tip at (x1, y1); its shaft ends inside the head. */
export function arrow(g, x0, y0, x1, y1, len = 2.8, wide = 3.1, width = 0.68, notch = 0.72) {
  const L = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / L, dy = (y1 - y0) / L;
  const neck = Math.min(1.6, len * 0.72);
  line(g, [[x0 + (dx * width) / 2, y0 + (dy * width) / 2], [x1 - dx * neck, y1 - dy * neck]], { width });
  arrowHead(g, x1, y1, dx, dy, len, wide, notch);
}

/** Stroke an SVG path given in mm */
export function strokePath(g, d, width = 0.5) {
  g.lineWidth = width;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.stroke(new Path2D(d));
}

/**
 * Stroke an SVG path given in a 1 x 1 box, fitted to a w x h box at (x, y). The line keeps an
 * even width and stays inside the box.
 */
export function strokeUnitPath(g, d, x, y, w, h, width = 0.6) {
  const p = new Path2D();
  p.addPath(new Path2D(d), new DOMMatrix([w - width, 0, 0, h - width, x + width / 2, y + width / 2]));
  g.lineWidth = width;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.stroke(p);
}

/**
 * The raised bar on F and J, in the cap's own colour: lit along its back edge, in shadow along its
 * front. Its middle is at (x, y); `sag` is how much lower that is than its ends.
 */
export function homingBar(g, x, y, wide, sag = 0) {
  const curve = (dy) => { const p = new Path2D(); p.moveTo(x - wide / 2, y - sag + dy); p.quadraticCurveTo(x, y + sag + dy, x + wide / 2, y - sag + dy); return p; };
  g.lineCap = 'round';
  g.lineWidth = 0.34;
  g.strokeStyle = 'rgba(0, 0, 0, .42)';
  g.stroke(curve(0.16));
  g.strokeStyle = 'rgba(255, 255, 255, .3)';
  g.stroke(curve(-0.08));
}
