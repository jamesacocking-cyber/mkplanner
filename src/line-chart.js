// A small SVG line chart with a crosshair readout, for the typing test's results and trends.
// Colours come from the page: --chart-main, --chart-quiet, --chart-grid, --chart-bad (src/typing.css).

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};
const div = (cls, text) => {
  const el = document.createElement('div');
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
};

/** Round tick values covering lo to hi, about `want` of them. */
function ticks(lo, hi, want = 4) {
  const rough = (hi - lo) / want;
  const size = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * size).find((s) => s >= rough);
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step / 1000; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

const watching = new WeakMap();
const resize = new ResizeObserver((entries) => {
  for (const { target } of entries) {
    const w = watching.get(target);
    if (w && w.width !== target.clientWidth) w.draw();
  }
});

/**
 * Draw into `box`, and again whenever its width changes.
 *   title    heading; label: what a screen reader hears
 *   points   [{ name, short }] along the x axis: `name` heads the readout, `short` labels the axis
 *   series   [{ name, values, as: 'line' | 'dots', tone: 'main' | 'quiet' }]
 *   slips    optional, how many mistakes at each point: crosses along the bottom
 *   unit     after each value in the readout; format: value to text; min, max: fixed ends of the y axis
 *   room     optional, least px per point: older points are left out when there isn't space
 */
export function lineChart(box, options) {
  const draw = () => render(box, options);
  watching.set(box, { draw, width: 0 });
  draw();
  resize.observe(box);
}

function render(box, { title, label, points, series, slips, unit = '', format = (v) => String(Math.round(v)), min, max, room = 0 }) {
  const width = Math.floor(box.clientWidth);
  watching.get(box).width = box.clientWidth;
  if (width < 80) return; // hidden: drawn once it has a size
  const height = width < 480 ? 170 : 200;
  const pad = { top: 12, bottom: slips ? 40 : 26 };
  if (room) {
    const from = Math.max(0, points.length - Math.max(10, Math.floor((width - 90) / room)));
    points = points.slice(from);
    series = series.map((s) => ({ ...s, values: s.values.slice(from) }));
  }
  const all = series.flatMap((s) => s.values);
  let lo = min ?? Math.floor(Math.min(...all) / 10) * 10;
  let hi = max ?? Math.ceil(Math.max(...all) / 10) * 10;
  if (hi - lo < 10) { if (max == null) hi = lo + 10; else lo = hi - 10; }
  const levels = ticks(lo, hi);
  // room for the y axis labels on the left and the last value on the right (monospace, so countable)
  const lastV = series.find((s) => s.tone === 'main').values.at(-1);
  pad.left = 14 + 6.7 * Math.max(...levels.map((v) => format(v).length));
  pad.right = 16 + 7.3 * format(lastV).length;
  const plotW = width - pad.left - pad.right;
  const x = (i) => pad.left + (points.length === 1 ? plotW / 2 : (i * plotW) / (points.length - 1));
  const y = (v) => pad.top + (1 - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * (height - pad.top - pad.bottom);
  const floor = height - pad.bottom;

  const root = svg('svg', { viewBox: `0 0 ${width} ${height}`, width, height, role: 'img', 'aria-label': label, tabindex: 0 });
  for (const v of levels) {
    root.append(svg('line', { x1: pad.left, x2: width - pad.right, y1: y(v), y2: y(v), class: v === lo ? 'axis' : 'grid' }));
    const t = svg('text', { x: pad.left - 8, y: y(v) + 4, 'text-anchor': 'end' });
    t.textContent = format(v);
    root.append(t);
  }

  // x labels: the ends, and as many between as fit
  const every = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(plotW / 70))));
  points.forEach((p, i) => {
    const last = points.length - 1;
    if (i !== last && (i % every || last - i < every * 0.7)) return;
    const t = svg('text', { x: x(i), y: height - 6, 'text-anchor': 'middle' });
    t.textContent = p.short;
    root.append(t);
  });

  for (const s of series) {
    if (s.as === 'dots') {
      s.values.forEach((v, i) => root.append(svg('circle', { cx: x(i), cy: y(v), r: 4, class: `dot ${s.tone}` })));
    } else if (points.length > 1) {
      root.append(svg('path', { d: s.values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(''), class: `line ${s.tone}` }));
    }
  }
  // the main line's last value, on its end
  root.append(svg('circle', { cx: x(points.length - 1), cy: y(lastV), r: 4, class: 'dot main' }));
  const end = svg('text', { x: x(points.length - 1) + 9, y: y(lastV) + 4, class: 'end' });
  end.textContent = format(lastV);
  root.append(end);

  slips?.forEach((n, i) => {
    if (n) root.append(svg('path', { d: `M${x(i) - 3} ${floor + 7}l6 6m0 -6l-6 6`, class: 'slip' }));
  });

  // readout: a hairline that snaps to the nearest point, by pointer or arrow keys
  const hair = svg('line', { y1: pad.top, y2: floor, class: 'hair', visibility: 'hidden' });
  root.append(hair);
  const read = div('chart-read');
  read.hidden = true;
  let at = -1;
  const show = (i) => {
    at = i;
    hair.setAttribute('x1', x(i));
    hair.setAttribute('x2', x(i));
    hair.setAttribute('visibility', 'visible');
    read.replaceChildren(div('chart-when', points[i].name));
    for (const s of series) {
      const row = div('chart-row');
      row.append(div(`chart-key ${s.as === 'dots' ? 'dots' : 'line'} ${s.tone}`), div('chart-value', format(s.values[i]) + unit), div('', s.name));
      read.append(row);
    }
    if (slips?.[i]) read.append(div('chart-row', `${slips[i]} wrong key${slips[i] === 1 ? '' : 's'}`));
    read.hidden = false;
    const w = read.offsetWidth;
    read.style.left = `${Math.max(0, x(i) + 12 + w > width ? x(i) - 12 - w : x(i) + 12)}px`;
  };
  const hide = () => { at = -1; hair.setAttribute('visibility', 'hidden'); read.hidden = true; };
  const nearest = (e) => {
    const px = e.clientX - root.getBoundingClientRect().left;
    show(points.length === 1 ? 0 : Math.max(0, Math.min(points.length - 1, Math.round(((px - pad.left) / plotW) * (points.length - 1)))));
  };
  root.addEventListener('pointermove', nearest);
  root.addEventListener('pointerdown', nearest);
  root.addEventListener('pointerleave', hide);
  root.addEventListener('blur', hide);
  root.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    show(Math.max(0, Math.min(points.length - 1, at < 0 ? points.length - 1 : at + step)));
  });

  const head = div('chart-head');
  head.append(div('chart-title', title));
  const legend = div('chart-legend');
  for (const s of series) {
    const item = div('chart-item');
    item.append(div(`chart-key ${s.as === 'dots' ? 'dots' : 'line'} ${s.tone}`), div('', s.name));
    legend.append(item);
  }
  if (slips?.some(Boolean)) {
    const item = div('chart-item');
    item.append(div('chart-key slip', '×'), div('', 'Wrong key'));
    legend.append(item);
  }
  head.append(legend);
  const plot = div('chart-plot');
  plot.append(root, read);
  box.replaceChildren(head, plot);
}
