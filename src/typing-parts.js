// Small pieces the typing test's tabs share: how figures read, tiles, tables and the little box
// that follows the pointer.
import { clearly } from './typing-history.js';

export const $ = (id) => document.getElementById(id);
export const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
};
export const button = (text, onClick, cls = 'pg-chip') => {
  const b = el('button', cls, text);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
};

export const whole = (n) => String(Math.round(n));
/** With a decimal even when it's nought, so that a column of them lines up. */
export const percent = (n) => (n >= 99.95 ? '100%' : n < 0.05 ? '0%' : `${n.toFixed(1)}%`);
export const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en-AU')} ${n === 1 ? one : many}`;
export const date = (options) => { const { format } = new Intl.DateTimeFormat('en-AU', options); return (at) => format(at); }; // one that's kept, as making them is slow
export const when = date({ day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const clock = date({ hour: 'numeric', minute: '2-digit' });
export const day = date({ day: 'numeric', month: 'short' });
export const fullDay = date({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const fullMonth = date({ month: 'long', year: 'numeric' });

/**
 * What the averages are of. `text` is one as it's read and `exact` one with a decimal. `tick` is for
 * the end of a scale or a level on an axis, with `after` once it needs a unit. `least` is the smallest
 * range that a colour scale covers, and `top` as high as it goes. `unit` is what a change is in.
 */
export const MEASURES = {
  wpm: { name: 'Speed', title: 'Speed, in words per minute', text: (v) => `${whole(v)} wpm`, exact: (v) => `${v.toFixed(1)} wpm`, tick: whole, after: ' wpm', least: 10, unit: 'wpm', more: 'faster', less: 'slower' },
  acc: { name: 'Accuracy', title: 'Accuracy', text: percent, exact: percent, tick: (v) => `${Number(v.toFixed(1))}%`, after: '', least: 4, top: 100, unit: 'points', more: 'more accurate', less: 'less accurate' },
  streak: { name: 'Length', title: 'Keys without a mistake', text: (v) => plural(Math.round(v), 'key'), exact: (v) => `${v.toFixed(1)} keys`, tick: whole, after: ' keys', least: 40, unit: 'keys', more: 'longer', less: 'shorter' },
};
/** The two that go with some tests. No mistakes runs on their own have a length where the others have an accuracy. */
export const measuresOf = (streaks) => ['wpm', streaks ? 'streak' : 'acc'];

const tenths = (now, before) => Math.round(now * 10) - Math.round(before * 10); // so it adds up with the figures shown

/** How far one summary's average of `k` is above or below another's: '+1.2', in colour when it's clearly a change. */
export function change(now, before, k) {
  const d = tenths(now[k], before[k]);
  return el('span', `ty-change${!d || !clearly(now, before, k) ? '' : d > 0 ? ' up' : ' down'}`, `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d / 10).toFixed(1)}`);
}

/** The same in words, for both figures: '1.2 wpm faster and 0.3 points less accurate than'. */
export function changeInWords(now, before, streaks) {
  const parts = measuresOf(streaks).map((key) => {
    const d = tenths(now[key], before[key]), { unit, more, less } = MEASURES[key];
    return d && `${Math.abs(d / 10).toFixed(1)} ${unit} ${d > 0 ? more : less}`;
  }).filter(Boolean);
  return parts.length ? `${parts.join(' and ')} than` : 'level with';
}

export const nothing = (text) => el('p', 'ty-empty', text);
export const NO_MATCH = 'No scores match. Try a longer time or another test.';

export function tile(name, value, unit, ...notes) {
  const t = el('div', 'ty-tile');
  const v = el('div', 'ty-value', value);
  if (unit) v.append(el('span', '', unit));
  t.append(el('div', 'ty-name', name), v, ...notes.map((note) => el('div', 'ty-note', note)));
  return t;
}

/** Rows of text or nodes, or a few of them in one cell, under headings; the first column names the row. A phone skips headings ending in *. */
export function makeTable(heads, rows, caption) {
  const extra = heads.map((h) => h.endsWith('*'));
  const wrap = el('div', 'ty-table');
  const table = el('table');
  if (caption) table.append(el('caption', '', caption));
  const tr = el('tr');
  tr.append(...heads.map((h, i) => { const th = el('th', extra[i] ? 'extra' : '', h.replace('*', '')); th.scope = 'col'; return th; }));
  const thead = el('thead');
  thead.append(tr);
  const body = el('tbody');
  for (const row of rows) {
    const line = el('tr');
    row.forEach((cell, i) => {
      const td = el(i ? 'td' : 'th', extra[i] ? 'extra' : '');
      if (!i) td.scope = 'row';
      td.append(...[cell].flat().map((part) => (typeof part === 'string' ? part.replace(/ (wpm|keys?)$/, '\u00a0$1') : part)));
      line.append(td);
    });
    body.append(line);
  }
  table.append(thead, body);
  wrap.append(table);
  return wrap;
}

// ---- the box with a key's or a day's figures, over whatever it's about

const tip = $('tip');
export function showTip(node, title, ...lines) {
  tip.replaceChildren(el('b', '', title), ...lines.filter(Boolean).map((line) => el('div', '', line)));
  tip.hidden = false;
  const r = node.getBoundingClientRect();
  tip.style.left = `${Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2))}px`;
  tip.style.top = `${r.top - tip.offsetHeight - 6 < 8 ? r.bottom + 6 : r.top - tip.offsetHeight - 6}px`;
}
export function hideTip() { tip.hidden = true; }
addEventListener('scroll', hideTip, { passive: true });
