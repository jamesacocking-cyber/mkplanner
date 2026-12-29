// A small SVG line chart with a crosshair readout, for the typing test's results and its scores over time.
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

const STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000];
/** Round values to draw lines at, six at most, from `lo` (or lower, if it doesn't fall on one) up to hi. */
function ticks(lo, hi) {
  const fits = STEPS.filter((s) => (hi - lo) / s <= 5.01);
  const step = fits.find((s) => lo % s === 0) ?? fits[0];
  const from = Math.floor(lo / step) * step;
  return Array.from({ length: Math.floor((hi - from) / step) + 1 }, (_, i) => from + i * step);
}

const DAY = 86400000;
const watching = new WeakMap();
const resize = new ResizeObserver((entries) => {
  for (const { target } of entries) {
    const w = watching.get(target);
    if (w && w.width !== target.clientWidth) w.draw();
  }
});

/** What to write under a time axis `room` px long, and where: every so many days (weeks on Mondays) or months, as many as fit. */
function dates([from, to], room) {
  const a = new Date(from), days = (to - from) / DAY;
  const step = days < 100 && [1, 2, 7, 14].find((n) => days / n <= room / 58);
  const out = [];
  if (step) {
    const at = (i) => new Date(a.getFullYear(), a.getMonth(), a.getDate() + (step < 7 ? 0 : (8 - a.getDay()) % 7) + i * step, 12);
    for (let i = 0; at(i) < to; i++) out.push({ at: at(i).getTime(), text: at(i).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }) });
    return out;
  }
  const every = [1, 2, 3, 6, 12, 24, 60].find((n) => days / 30.4 / n <= room / 42) ?? 120;
  for (let m = a.getFullYear() * 12 + a.getMonth(); ; m++) {
    const middle = new Date(Math.floor(m / 12), m % 12, 15);
    if (middle > to) return out;
    if (m % every || middle < from) continue;
    out.push({ at: middle.getTime(), text: m % 12 ? middle.toLocaleDateString('en-AU', { month: 'short' }) : String(middle.getFullYear()) });
  }
}

/**
 * Draw into `box`, and again whenever its width changes.
 *   title    heading; label: what a screen reader hears
 *   points   [{ name, short }] along the x axis: `name` heads the readout, `short` labels the axis
 *   series   [{ name, values, tone: 'main' | 'quiet' }], a value for each point
 *   slips    optional, how many mistakes at each point: crosses along the bottom
 *   unit     after each value in the readout; format: value to text; min, max: fixed ends of the y axis
 * For a time axis, `span` is the [from, to] it covers in ms, and each point has its time in `at`, more
 * lines for the readout in `more`, and `gap` when nothing came between it and the point before for
 * a while, so the line to it is dotted. `dots` are then [{ at, value }] to put behind the line, and
 * dotName says what they are.
 */
export function lineChart(box, options) {
  const draw = () => render(box, options);
  watching.set(box, { draw, width: 0 });
  draw();
  resize.observe(box);
}

function render(box, { title, label, points, series, slips, unit = '', format = (v) => String(Math.round(v)), min, max, span, dots = [], dotName }) {
  const width = Math.floor(box.clientWidth);
  watching.get(box).width = box.clientWidth;
  if (width < 80) return; // hidden: drawn once it has a size
  const height = width < 480 ? 170 : 200;
  const pad = { top: 12, bottom: slips ? 40 : 26 };
  const all = [...series.flatMap((s) => s.values), ...dots.map((d) => d.value)];
  let lo = min ?? Math.floor(Math.min(...all) / 10) * 10;
  let hi = max ?? Math.ceil(Math.max(...all) / 10) * 10;
  if (hi - lo < 10) { if (max == null) hi = lo + 10; else lo = hi - 10; }
  const levels = ticks(lo, hi);
  [lo] = levels;
  // room for the y axis labels on the left and the last value on the right (monospace, so countable)
  const lastV = series.find((s) => s.tone === 'main').values.at(-1);
  pad.left = 14 + 6.7 * Math.max(...levels.map((v) => format(v).length));
  pad.right = 16 + 7.3 * format(lastV).length;
  const plotW = width - pad.left - pad.right;
  const across = (at) => pad.left + ((at - span[0]) / (span[1] - span[0])) * plotW;
  const x = (i) => (span ? across(points[i].at) : pad.left + (points.length === 1 ? plotW / 2 : (i * plotW) / (points.length - 1)));
  const y = (v) => pad.top + (1 - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * (height - pad.top - pad.bottom);
  const floor = height - pad.bottom;

  const root = svg('svg', { viewBox: `0 0 ${width} ${height}`, width, height, role: 'img', 'aria-label': label, tabindex: 0 });
  const write = (text, attrs) => { const t = svg('text', attrs); t.textContent = text; root.append(t); };
  for (const v of levels) {
    root.append(svg('line', { x1: pad.left, x2: width - pad.right, y1: y(v), y2: y(v), class: v === lo ? 'axis' : 'grid' }));
    write(format(v), { x: pad.left - 8, y: y(v) + 4, 'text-anchor': 'end' });
  }

  const under = { y: height - 6, 'text-anchor': 'middle' };
  if (span) for (const d of dates(span, plotW)) write(d.text, { x: across(d.at), ...under });
  else {
    // the ends, and as many between as fit
    const every = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(plotW / 70))));
    points.forEach((p, i) => {
      const last = points.length - 1;
      if (i === last || !(i % every || last - i < every * 0.7)) write(p.short, { x: x(i), ...under });
    });
  }

  // one path for all the dots, each a line too short to see but for its round ends, as there can be thousands
  if (dots.length) root.append(svg('path', { d: dots.map((d) => `M${across(d.at).toFixed(1)} ${y(d.value).toFixed(1)}h.01`).join(''), class: `spots${dots.length > 90 ? ' many' : ''}` }));
  for (const s of series) {
    const to = (i) => `${x(i).toFixed(1)} ${y(s.values[i]).toFixed(1)}`;
    const path = (d, cls) => { if (d) root.append(svg('path', { d, class: `line ${s.tone}${cls}` })); };
    path(points.map((p, i) => (i && p.gap ? `M${to(i - 1)}L${to(i)}` : '')).join(''), ' gap');
    path(points.length > 1 ? points.map((p, i) => `${i && !p.gap ? 'L' : 'M'}${to(i)}`).join('') : '', '');
    // a point on its own between gaps has no line to show it
    if (span) points.forEach((p, i) => { if ((!i || p.gap) && (i === points.length - 1 || points[i + 1].gap)) root.append(svg('circle', { cx: x(i), cy: y(s.values[i]), r: 4, class: `dot ${s.tone}` })); });
  }
  // the main line's last value, on its end
  root.append(svg('circle', { cx: x(points.length - 1), cy: y(lastV), r: 4, class: 'dot main' }));
  write(format(lastV), { x: x(points.length - 1) + 9, y: y(lastV) + 4, class: 'end' });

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
      row.append(div(`chart-key line ${s.tone}`), div('chart-value', format(s.values[i]) + unit), div('', s.name));
      read.append(row);
    }
    for (const line of points[i].more ?? []) read.append(div('chart-row', line));
    if (slips?.[i]) read.append(div('chart-row', `${slips[i]} wrong key${slips[i] === 1 ? '' : 's'}`));
    read.hidden = false;
    const w = read.offsetWidth;
    read.style.left = `${Math.max(0, x(i) + 12 + w > width ? x(i) - 12 - w : x(i) + 12)}px`;
  };
  const hide = () => { at = -1; hair.setAttribute('visibility', 'hidden'); read.hidden = true; };
  const nearest = (e) => {
    const px = e.clientX - root.getBoundingClientRect().left;
    show(points.reduce((best, _, i) => (Math.abs(x(i) - px) < Math.abs(x(best) - px) ? i : best), 0));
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
  const explain = (key, text) => { const item = div('chart-item'); item.append(key, div('', text)); legend.append(item); };
  if (dots.length) explain(div('chart-key dots quiet'), dotName);
  for (const s of series) explain(div(`chart-key line ${s.tone}`), s.name);
  if (slips?.some(Boolean)) explain(div('chart-key slip', '×'), 'Wrong key');
  head.append(legend);
  const plot = div('chart-plot');
  plot.append(root, read);
  box.replaceChildren(head, plot);
}
