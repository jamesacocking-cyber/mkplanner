// EC builder (ec.html; was the Dynacap build planner): pick an EC switch system (DynaCap or
// MetaPulse) and one of my boards or any board, then see whether there's a plate file for that
// system, how many housings it needs, which EC PCB fits and where it's in stock, and what the
// parts, plate and PCB cost in AUD.
import { boards as myBoards } from '../data/boards/index.js';
import { resolveKeys } from '../data/lib/layout.js';
import { sizes } from '../data/planner/parts.js';
import { PCB_FAMILIES, KITS, MY_BOARDS, PLATE_FAB_ESTIMATE, PLATE_MATERIALS, PLATE_HELP, SHOP_ORDER } from '../data/dynacap/reference.js';
import {
  PART_TYPES, ASTRO_DOMES, DYNACAP_DOMES, METAPULSE_DOMES, SYSTEMS, countsFromKeys, countsFromPlateOptions, countsFromSize, needs, keysOf, toAUD, cheapest, nameScore, norm, boardFrom,
} from './dynacap-lib.js';
import { dxfToSvg } from './dxf-preview.js';

const $ = (id) => document.getElementById(id);
const STORE = 'mkplanner-dynacap';
const DATA_URL = 'data/dynacap/dynacap.json';
const GB_URL = 'data/groupbuys/groupbuys.json';

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'checked' || k === 'value' || k === 'selected') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter((k) => k != null && k !== false));
  return e;
}
const aud = (n) => (n == null ? '–' : `A$${n.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const link = (href, text) => el('a', { href, target: '_blank', rel: 'noopener' }, text);

// ---------- data

let data = null; // dynacap.json
let shops = {}; // id → shop
let gbBoards = []; // keyboards on the group buy tracker
let index = []; // search entries

const saved = (() => { try { return JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { return {}; } })();
const state = {
  pick: saved.pick ?? { kind: 'mine', id: 'neo65' },
  options: saved.options ?? {}, // plate-maker options, per board value
  counts: null, // edited counts, or null for the board's own
  size: saved.size ?? null, // layout size for a board without layout data
  system: SYSTEMS[saved.system] ? saved.system : 'dynacap',
  stem: saved.stem ?? 'mx', // MetaPulse sliders: MX (cross stem, for GMK) or OEM (Topre) keycaps
  domeWeight: saved.domeWeight ?? 'medium',
  auFirst: saved.auFirst ?? true,
  thinPlate: false,
  plateChoice: null, pcbChoice: null, plateFab: null,
  material: saved.material ?? 'stainless',
};
const save = () => {
  try { localStorage.setItem(STORE, JSON.stringify({ pick: state.pick, options: state.options, size: state.size, system: state.system, stem: state.stem, domeWeight: state.domeWeight, auFirst: state.auFirst, material: state.material })); } catch {}
};

const items = () => data?.items ?? [];
const sys = () => SYSTEMS[state.system];
const brandOf = (i) => i.brand ?? 'dynacap';
// Listings for the chosen system (Astro Domes fit either: they're Topre-style dome strips).
const forSystem = (i) => brandOf(i) === state.system || i.brand === 'astro';
const audOf = (i) => toAUD(i.price, i.currency, data?.fx);
const shopName = (id) => shops[id]?.name ?? id;
const shopRank = (id) => { const r = SHOP_ORDER.indexOf(id); return r < 0 ? 99 : r; };
const isAU = (id) => shops[id]?.country === 'AU';
const titleOf = (i) => `${i.product}${i.variant && !i.product.toLowerCase().includes(i.variant.toLowerCase()) ? ` – ${i.variant}` : ''}`;

// Offers sorted: in stock first, then Australian shops first (if asked), then cheapest.
// Add-on variants ("Extra Plate Island Kit", "Extra DC65 PCB") go after the main item.
const isExtra = (i) => /\bextras?\b|add-?on|island/i.test(i.variant ?? '');
function sortOffers(list) {
  return [...list].sort((a, b) => (b.available - a.available) || (isExtra(a) - isExtra(b))
    || (state.auFirst ? isAU(b.shop) - isAU(a.shop) : 0)
    || ((audOf(a) ?? 1e9) - (audOf(b) ?? 1e9)) || shopRank(a.shop) - shopRank(b.shop));
}

// ---------- the search index

const plateMaker = () => data?.plateMaker?.pcbs ?? [];
function plateBoards() {
  const out = [];
  for (const cfg of plateMaker()) {
    for (const o of cfg.fields.board?.options ?? []) {
      const generic = /^EC|^EC60X/.test(o.value) && /EC/.test(o.label);
      const name = o.label.replace(/\s*\(.*\)\s*$/, '').trim();
      out.push({
        kind: 'plate', id: `${cfg.id}:${o.value}`, cfg: cfg.id, value: o.value, family: cfg.family,
        name: generic ? `${cfg.title.replace(' EC PCB', '')} universal (${name} standard plate)` : name,
        note: /\(([^)]*)\)/.exec(o.label)?.[1] ?? null, sub: `Cipulot ${cfg.title.replace(' EC PCB', '')} plate file`,
      });
    }
  }
  return out;
}

// Boards named by shop plates and DynaPaks that aren't in KITS.
function shopBoards() {
  const known = KITS.flatMap((k) => [k.name, ...k.aliases]).map(norm);
  const seen = new Map();
  for (const i of items()) {
    if (!['plate', 'dynapak', 'bundle'].includes(i.type) || !i.board) continue;
    if (i.type === 'bundle' && i.kind !== 'board') continue;
    const name = boardFrom(i.board) ?? i.board;
    const n = norm(name);
    if (!n || n.length < 3 || known.some((k) => nameScore(k, name) >= 80) || seen.has(n)) continue;
    seen.set(n, { kind: 'shop', id: `shop:${n}`, name, sub: `${brandOf(i) === 'metapulse' ? 'MetaPulse' : 'DynaCap'} parts at a shop` });
  }
  return [...seen.values()];
}

function buildIndex() {
  index = [
    ...myBoards.map((b) => ({ kind: 'mine', id: b.id, name: b.name, sub: 'My board' })),
    ...KITS.map((k) => ({ kind: 'kit', id: k.id, name: k.name, aliases: k.aliases, sub: `${k.system === 'metapulse' ? 'MetaPulse' : 'DynaCap'} kit` })),
    ...plateBoards(),
    ...shopBoards(),
    ...gbBoards.map((g) => ({ kind: 'gb', id: `gb:${g.id}`, name: g.name, layout: g.layout, url: g.url, sub: `${g.layout ?? 'Keyboard'} group buy` })),
  ];
}

function search(q) {
  if (!q.trim()) return [];
  const scored = index.map((e) => ({ e, s: Math.max(nameScore(q, e.name), ...(e.aliases ?? []).map((a) => nameScore(q, a))) }))
    .filter((x) => x.s >= 40).sort((a, b) => b.s - a.s);
  const out = scored.slice(0, 10).map((x) => x.e);
  out.push({ kind: 'custom', id: `custom:${norm(q)}`, name: q.trim(), sub: 'Not listed: use this name and pick its size' });
  return out;
}

// ---------- the chosen board

// Everything the page shows for the pick: { name, plate: {...}, pcb: {...}, counts, countsFrom }
function resolve(pick) {
  const out = { name: pick.name ?? '', mine: null, kit: null, plate: null, cfg: null, family: null, gb: null, size: null };
  if (pick.kind === 'mine') {
    const b = myBoards.find((x) => x.id === pick.id) ?? myBoards[0];
    out.name = b.name; out.mine = MY_BOARDS[b.id] ?? null; out.board = b;
  } else if (pick.kind === 'kit') {
    out.kit = KITS.find((k) => k.id === pick.id); out.name = out.kit?.name ?? pick.name;
    if (out.kit?.plateMaker) out.plate = plateBoards().find((p) => p.family === out.kit.plateMaker.family && p.value === out.kit.plateMaker.board) ?? null;
  } else if (pick.kind === 'plate') {
    out.plate = plateBoards().find((p) => p.id === pick.id) ?? null; out.name = out.plate?.name ?? pick.name;
    out.kit = KITS.find((k) => k.plateMaker && `${plateMaker().find((c) => c.family === k.plateMaker.family)?.id}:${k.plateMaker.board}` === pick.id) ?? null;
  } else {
    out.name = pick.name;
    if (pick.kind === 'gb') out.gb = gbBoards.find((g) => `gb:${g.id}` === pick.id) ?? null;
    // a group buy or typed board that's also on the plate maker or a kit
    const name = out.gb?.name ?? pick.name;
    const strip = (s) => s.replace(/\b(r\d|v\d|rev\s?\d|keyboard|kit|edition|tkl|60%?|65%?)\b/gi, ' ');
    const bestOf = (list, key = (x) => x.name) => list.map((x) => ({ x, s: nameScore(strip(name), strip(key(x))) })).filter((y) => y.s >= 60).sort((a, b) => b.s - a.s)[0]?.x;
    out.plate = bestOf(plateBoards().filter((p) => !/universal/.test(p.name)));
    out.kit = out.kit ?? bestOf(KITS);
  }
  out.cfg = out.plate ? plateMaker().find((c) => c.id === out.plate.cfg) : null;
  out.family = out.cfg?.family ?? null;
  const sizeText = `${out.gb?.layout ?? ''} ${out.name}`;
  out.size = state.size ?? out.kit?.size ?? sizes.find((s) => s.match.test(sizeText))?.label
    ?? ({ '60': '60%', '65': '65%', tkl: 'TKL' })[out.family] ?? null;
  return out;
}

function plateValues(r) {
  if (!r.cfg) return {};
  const key = r.plate.id;
  const v = { ...r.cfg.defaults, board: r.plate.value, switch_type: sys().plateStyle, ...(state.options[key] ?? {}) };
  return v;
}

function countsFor(r) {
  if (state.counts) return { ...state.counts, from: 'edited' };
  if (r.board) return { ...countsFromKeys(resolveKeys(r.board)), from: `${r.name}'s layout (data/boards)` };
  if (r.cfg) {
    const c = countsFromPlateOptions(r.family, plateValues(r));
    if (c) return { ...c, from: `the plate options you picked${c.estimate ? ' (estimated for this bottom row or ISO)' : ''}` };
  }
  const c = r.size ? countsFromSize(r.size) : null;
  return c ? { ...c, from: `a standard ${r.size} layout (estimate: adjust to your layout)` } : null;
}

// Board-specific listings: product title (or the variant, for kit add-on products) names the board.
function boardListings(r, type, re) {
  if (r.kit && (r.kit.system ?? 'dynacap') !== state.system) re = null; // the kit's patterns are for its own system
  const names = [r.name, ...(r.kit?.aliases ?? []), r.gb?.name].filter(Boolean);
  return items().filter((i) => i.type === type && (type === 'pcb' || forSystem(i)) && (i.board && i.brand === 'metapulse'
    // MetaPulse plates and kits carry the board they're for (one listing can hold GH60, Snake60 and Toro60 plates)
    ? names.some((n) => nameScore(n, i.board) >= 70)
    : (re && re.test(titleOf(i))) || names.some((n) => nameScore(n, boardFrom(i.product) ?? i.product) >= 70)));
}

// ---------- rendering: board picker

function renderMine() {
  const box = $('mine');
  box.replaceChildren(...myBoards.map((b) => {
    const input = el('input', { type: 'radio', name: 'mine', value: b.id, checked: state.pick.kind === 'mine' && state.pick.id === b.id });
    input.addEventListener('change', () => choose({ kind: 'mine', id: b.id, name: b.name }));
    return el('label', { class: 'boardopt' }, input, el('span', { class: 'bname' }, b.name), el('span', { class: 'bmeta' }, 'My board'));
  }));
}

function choose(pick) {
  state.pick = pick; state.counts = null; state.plateChoice = null; state.pcbChoice = null; state.plateFab = null;
  state.size = null; state.thinPlate = false;
  if (pick.kind !== 'mine') for (const r of document.querySelectorAll('#mine input')) r.checked = false;
  save(); render();
}

function wireSearch() {
  const q = $('q'), list = $('results');
  let hits = [], at = -1;
  const show = () => {
    hits = search(q.value); at = -1;
    list.replaceChildren(...hits.map((h, i) => el('li', { role: 'option', 'data-i': i },
      el('span', { class: 'rname' }, h.name), el('span', { class: 'rsub' }, h.sub))));
    list.hidden = !hits.length;
  };
  const pick = (i) => { const h = hits[i]; if (!h) return; list.hidden = true; q.value = ''; choose(h); };
  q.addEventListener('input', show);
  q.addEventListener('focus', show);
  q.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
      list.querySelectorAll('li').forEach((li, i) => li.classList.toggle('on', i === at));
    } else if (e.key === 'Enter') { e.preventDefault(); pick(at < 0 ? 0 : at); } else if (e.key === 'Escape') list.hidden = true;
  });
  list.addEventListener('mousedown', (e) => { const li = e.target.closest('li'); if (li) { e.preventDefault(); pick(Number(li.dataset.i)); } });
  q.addEventListener('blur', () => setTimeout(() => { list.hidden = true; }, 100));
}

// ---------- rendering: answers

const verdict = (yes, text) => el('p', { class: `verdict ${yes === true ? 'yes' : yes === false ? 'no' : 'maybe'}` },
  el('span', { class: 'badge' }, yes === true ? 'Yes' : yes === false ? 'No' : 'Partly'), ` ${text}`);

function offerRow(i, { name = 'pick', checked = false, onPick } = {}) {
  const input = onPick ? el('input', { type: 'radio', name, checked }) : null;
  input?.addEventListener('change', () => onPick(i));
  return el('label', { class: `offer${i.available ? '' : ' out'}` },
    input,
    el('span', { class: 'otitle' }, link(i.url, titleOf(i))),
    el('span', { class: 'oshop' }, `${shopName(i.shop)} (${shops[i.shop]?.country ?? '?'})`),
    el('span', { class: `st ${i.available ? 'in' : 'sold'}` }, i.available ? 'In stock' : 'Sold out'),
    el('span', { class: 'price' }, aud(audOf(i)), i.currency !== 'AUD' ? el('span', { class: 'orig' }, ` ${i.currency} ${i.price.toFixed(2)}`) : null));
}

let dxfToken = 0;
function renderPlate(r) {
  const box = $('plate');
  const kids = [];
  state.plateResult = { kind: 'none' };
  const shopPlates = sortOffers(boardListings(r, 'plate', r.kit?.plateMatch));
  const S = sys();
  const paks = sortOffers(state.system === 'dynacap' ? boardListings(r, 'dynapak', r.kit?.dynapakMatch)
    : boardListings(r, 'bundle', r.kit?.bundleMatch).filter((i) => i.kind === 'board'));

  if (r.cfg) {
    const v = plateValues(r);
    kids.push(verdict(true, state.system === 'dynacap'
      ? `Cipulot's EC plate maker has a DynaCap-style plate file (1.5 mm) for the ${r.plate.name}, for the ${r.cfg.title} (${(r.cfg.pcbs ?? []).join(', ')}).`
      : `Cipulot's EC plate maker has a General OEM-style plate file (1.2 mm) for the ${r.plate.name}, for the ${r.cfg.title} (${(r.cfg.pcbs ?? []).join(', ')}). MetaPulse housings are OEM-style (Topre-type) parts that clip into 1.2 mm plates, so this is the file to use.`));
    if (r.plate.note) kids.push(el('p', { class: 'hint warn' }, `Plate maker note: ${r.plate.note}`));
    const opts = el('div', { class: 'popts' });
    for (const [key, f] of Object.entries(r.cfg.fields)) {
      if (key === 'board' || key === 'switch_type' || !f.options?.length) continue;
      const sel = el('select', { 'aria-label': f.label }, ...f.options.map((o) => el('option', { value: o.value, selected: v[key] === o.value }, o.label)));
      sel.addEventListener('change', () => { state.options[r.plate.id] = { ...(state.options[r.plate.id] ?? {}), [key]: sel.value }; state.counts = null; save(); render(); });
      opts.append(el('label', { class: 'popt' }, el('span', { class: 'lab' }, f.label), sel));
    }
    kids.push(opts);
    const file = `${v.board}_${r.cfg.filenameFields.map((k) => v[k]).join('_')}${S.suffix}.dxf`;
    const repoUrl = `${data.plateMaker.dxfBase}/${r.cfg.repo}/main`;
    const dxfUrl = `${repoUrl}/Plate_Indexed_Name/${v.board}_Plate_Indexed_Name/${file}`;
    const prev = el('div', { class: 'dxfbox' }, el('span', { class: 'hint' }, 'Loading the plate file…'));
    kids.push(el('div', { class: 'row links' },
      el('a', { class: 'btn', href: dxfUrl, download: file }, 'Download DXF'),
      link(`${repoUrl}/EC_Plate_Specifications.pdf`, 'Plate specifications (PDF)'),
      link(`https://github.com/Cipulot/${r.cfg.repo}`, 'Plate files on GitHub')), prev);
    const tok = ++dxfToken;
    fetch(dxfUrl).then((res) => (res.ok ? res.text() : Promise.reject(new Error(`HTTP ${res.status}`)))).then((t) => {
      if (tok !== dxfToken) return;
      const svg = dxfToSvg(t);
      prev.replaceChildren(svg ?? el('span', { class: 'hint' }, 'Downloaded, but the preview could not be drawn.'),
        svg ? el('span', { class: 'hint' }, `${file} · ${svg.dataset.width} × ${svg.dataset.height} mm. ${state.system === 'dynacap' ? 'Have it laser cut in 1.5 mm stainless steel, brass or copper (1.2 mm needs DynaCap gaskets).' : 'Have it laser cut in 1.2 mm stainless steel, brass or copper (OEM-style housings need exactly 1.2 mm).'} Tap the screw holes M2.`) : null);
    }).catch(() => { if (tok === dxfToken) prev.replaceChildren(el('p', { class: 'hint warn' }, `Cipulot has no file for this combination (${file}). Try another bottom row or split, or check the plate maker.`)); });
    state.plateResult = { kind: 'dxf', family: r.family };
  }
  if (shopPlates.length) {
    if (!r.cfg) kids.push(verdict(true, `${r.name} has its own ${S.label} plate${r.kit?.integrated ? ' (an integrated plate kit: the housings are machined into the plate, so you don\'t buy 1u or 2u housings)' : ''}.`));
    else kids.push(el('h3', {}, `Or buy a ready-made ${S.label} plate`));
    const cur = state.plateChoice ?? (r.cfg ? null : shopPlates.find((o) => o.available)?.id ?? shopPlates[0].id);
    kids.push(el('div', { class: 'offers' }, ...shopPlates.slice(0, 8).map((o) => offerRow(o, { name: 'plate', checked: o.id === cur, onPick: (i) => { state.plateChoice = i.id; render(); } }))));
    if (r.cfg) {
      const fab = el('label', { class: 'offer' }, el('input', { type: 'radio', name: 'plate', checked: !cur }), el('span', { class: 'otitle' }, 'Laser cut the DXF myself'));
      fab.querySelector('input').addEventListener('change', () => { state.plateChoice = null; render(); });
      kids.at(-1).prepend(fab);
    }
    if (cur) state.plateResult = { kind: 'shop', offer: shopPlates.find((o) => o.id === cur), integrated: !!r.kit?.integrated && !r.cfg };
  }
  if (!r.cfg && !shopPlates.length) {
    if (r.mine) {
      kids.push(verdict(false, r.mine.plate));
      if (r.mine.near) kids.push(el('p', { class: 'hint' }, 'Closest: ', el('button', { class: 'linkish', type: 'button', onclick: () => choose(plateBoards().find((p) => p.value === r.mine.near)) }, 'see the Pangea Mini plate'), '.'));
    } else if (r.kit) {
      const other = (r.kit.system ?? 'dynacap') !== state.system;
      kids.push(verdict(paks.length ? null : false, other ? `No ${S.label} plate or plate file for ${r.name}. Its EC kit is for ${SYSTEMS[r.kit.system ?? 'dynacap'].label}: ${r.kit.note}` : `No plate file or loose ${S.label} plate. ${r.kit.note}`), el('p', { class: 'hint' }, link(r.kit.source, 'Source')));
    } else {
      kids.push(verdict(false, `No ${S.label} plate file found for ${r.name}: it isn't on Cipulot's EC plate maker and no tracked shop sells a ${S.label} plate for it.`));
      kids.push(el('p', { class: 'hint' }, `A custom plate needs the case's plate drawing redrawn with ${state.system === 'dynacap' ? 'DynaCap' : 'OEM-style EC'} cutouts: see who can help below.`));
    }
  }
  if (paks.length) {
    kids.push(el('h3', {}, `${state.system === 'dynacap' ? 'DynaPaks' : 'MetaPulse kits'} for ${r.name}`), el('div', { class: 'offers' }, ...paks.slice(0, 6).map((o) => offerRow(o))));
    kids.push(el('p', { class: 'hint' }, state.system === 'dynacap' ? 'Board-specific DynaPaks often include the plate and PCB; check the listing.' : 'MetaPulse ready-to-build kits include the PCB, plate and EC parts; check the listing.'));
  }
  kids.push(plateHelp(r, !!state.plateResult && state.plateResult.kind !== 'none'));
  box.replaceChildren(...kids);
}

// Who can design a DynaCap plate file and who can cut one (stainless first). Open by default
// when there's no plate for the board.
function plateHelp(r, havePlate) {
  const item = (h) => el('li', {}, el('span', { class: 'hname' }, link(h.url, h.name), el('span', { class: 'hwhere' }, h.where),
    h.stainless === true ? el('span', { class: 'tag ss' }, 'Stainless') : h.stainless === false ? el('span', { class: 'tag' }, `No ${sys().plate} mm stainless`) : null),
    el('span', { class: 'hint' }, h.what));
  const box = el('details', { class: 'help', open: !havePlate },
    el('summary', {}, havePlate ? 'Plate help: designers and laser cutters' : 'Get a plate made: who can design and cut one'),
    el('h3', {}, 'Design the plate file'), el('ul', { class: 'hlist' }, ...PLATE_HELP.design.map(item)),
    el('h3', {}, 'Cut it in stainless steel'), el('ul', { class: 'hlist' }, ...PLATE_HELP.cut.map(item)),
    el('p', { class: 'hint' }, `What to ask for: ${state.system === 'dynacap' ? '1.5 mm 304 stainless (DynaCap housings clip into 1.5 mm; 1.2 mm needs DynaCap gaskets)' : '1.2 mm 304 stainless (MetaPulse and other OEM-style housings need exactly 1.2 mm)'}, the DXF cut as drawn at 1:1 in millimetres with no kerf allowance added, and deburred edges. The screw holes for the 2u and stabiliser housings must be tapped (threaded) (M2 is the default; Cipulot's spec also allows M2.5, and the DynaCap hardware kit is M2): say so when ordering, or tap them yourself with an M2 tap, slowly and with cutting fluid, as thin stainless only gives a couple of threads. Send Cipulot's plate specification PDF with the file. Cipulot recommends stainless (aluminium doesn't hold the threads well); it's heavier and stiffer, and a little louder.`));
  return box;
}

function renderCounts(r) {
  const box = $('counts');
  const c = countsFor(r);
  state.c = c;
  const kids = [];
  if (!c) {
    kids.push(el('p', {}, `I don't know the layout of ${r.name}. Pick its size:`));
  }
  const sizeSel = el('select', { 'aria-label': 'Layout size' }, el('option', { value: '' }, 'Size…'),
    ...sizes.map((s) => el('option', { value: s.label, selected: r.size === s.label }, s.label)));
  sizeSel.addEventListener('change', () => { state.size = sizeSel.value || null; state.counts = null; save(); render(); });
  if (!r.board && !r.cfg) kids.push(el('div', { class: 'row' }, el('label', { class: 'inline' }, 'Layout', sizeSel)));
  if (c) {
    const integrated = state.plateResult?.integrated;
    const n = (key, label, val, help) => {
      const input = el('input', { type: 'number', min: '0', max: '200', step: '1', inputmode: 'numeric', value: val, 'aria-label': label });
      input.addEventListener('change', () => {
        const cur = state.counts ?? { one: c.one, two: c.two, bars: [...c.bars], wires: c.wires ? [...c.wires] : undefined };
        if (key === 'bars') {
          const k = Math.max(0, Math.min(4, Number(input.value) || 0));
          cur.bars = Array.from({ length: k }, (_, i) => cur.bars[i] ?? cur.bars[0] ?? 6.25); cur.wires = undefined;
        } else cur[key] = Math.max(0, Number(input.value) || 0);
        state.counts = cur; render();
      });
      return el('div', { class: 'cnt' }, el('span', { class: 'cnum' }, input), el('span', { class: 'clab' }, el('b', {}, label), el('span', { class: 'hint' }, help)));
    };
    const bars = c.bars ?? [];
    kids.push(el('div', { class: 'cgrid' },
      n('one', integrated ? '1u keys (sliders)' : '1u housings', c.one, 'keys under 2u, plus the middle of each spacebar'),
      n('two', integrated ? '2u keys (sliders)' : '2u housings', c.two, '2u–2.75u keys such as Backspace, Enter and Shift'),
      n('bars', 'Spacebars', bars.length, bars.length ? `stabiliser pair and ${bars.map((b) => `${b}u`).join(' + ')} wire${bars.length > 1 ? 's' : ''} each` : 'stabilised 3u+ keys')));
    kids.push(el('p', { class: 'hint' }, `${keysOf(c)} keys, so ${keysOf(c)} sliders, domes and springs. Counted from ${c.from}.`,
      state.counts ? el('button', { class: 'linkish', type: 'button', onclick: () => { state.counts = null; render(); } }, ' Reset') : null));
    if (bars.length && state.counts) {
      const lens = el('div', { class: 'row' }, ...bars.map((b, i) => {
        const s = el('select', { 'aria-label': `Spacebar ${i + 1} length` }, ...[7, 6.25, 6, 3].map((u) => el('option', { value: u, selected: b === u }, `${u}u`)));
        s.addEventListener('change', () => { state.counts.bars[i] = Number(s.value); render(); });
        return el('label', { class: 'inline' }, `Spacebar ${bars.length > 1 ? i + 1 : ''}`, s);
      }));
      kids.push(lens);
    }
    const thin = el('input', { type: 'checkbox', checked: state.thinPlate });
    thin.addEventListener('change', () => { state.thinPlate = thin.checked; render(); });
    if (!integrated && state.system === 'dynacap') kids.push(el('div', { class: 'row' }, el('label', { class: 'check' }, thin, '1.2 mm plate (adds DynaCap gaskets)')));
    if (state.system === 'metapulse') {
      const stem = el('select', { 'aria-label': 'Slider stem' }, el('option', { value: 'mx', selected: state.stem === 'mx' }, 'MX stems (GMK and other MX keycaps)'), el('option', { value: 'oem', selected: state.stem === 'oem' }, 'OEM stems (Topre keycaps)'));
      stem.addEventListener('change', () => { state.stem = stem.value; save(); render(); });
      kids.push(el('div', { class: 'row' }, el('label', { class: 'inline' }, 'Sliders', stem)));
      const layout = r.size === '60%' || r.size === '65%' ? '6065' : r.size;
      const bundles = sortOffers(items().filter((i) => i.type === 'bundle' && i.brand === 'metapulse' && i.kind === layout && (!i.stem || i.stem === state.stem) && (!i.weight || i.weight === state.domeWeight)));
      if (bundles.length) kids.push(el('h3', {}, 'Or buy a MetaPulse bundle (housings, sliders, domes, springs, wires, rings)'), el('div', { class: 'offers' }, ...bundles.slice(0, 4).map((o) => offerRow(o))));
    }
  }
  box.replaceChildren(...kids);
}

const BOARD_SPECIFIC = /kohaku|derivative|bauer|lily|wing|class60|agar|tofu|ck980|minimi|kraze|logos|metapulse|snake|toro|em60|kei\b|seal|supernova|doo|glare|type[- ]?[bk]\b|rf-?8x|660c|caerdroia/i;
function renderPcb(r) {
  const box = $('pcb');
  const kids = [];
  state.pcbResult = null;
  let offers = [];
  let fam = null;
  if (r.family) {
    fam = PCB_FAMILIES[r.family];
    offers = items().filter((i) => i.type === 'pcb' && (i.family === r.family || fam?.match.test(titleOf(i))) && !BOARD_SPECIFIC.test(titleOf(i)));
  }
  const own = boardListings(r, 'pcb', r.kit?.pcbMatch).filter((i) => !offers.includes(i));
  const all = sortOffers([...own, ...offers]);
  if (r.mine) kids.push(verdict(false, r.mine.pcb));
  else if (all.length) {
    const inStock = all.filter((o) => o.available);
    const where = [...new Set(inStock.map((o) => shopName(o.shop)))];
    kids.push(verdict(true, fam
      ? `${r.cfg?.pcbs?.length ? r.cfg.pcbs.join(', ').replace(/ \(Rev[^)]*\)/g, '') : fam.names.join(' or ')} fits${own.length ? `, and there's a ${r.name} EC PCB` : ''}. ${where.length ? `In stock at ${where.join(', ')}.` : 'Sold out everywhere right now.'}`
      : `There's an EC PCB for ${r.name}. ${where.length ? `In stock at ${where.join(', ')}.` : 'Sold out everywhere right now.'}`));
    if (r.cfg?.fields?.board && /requires|must use/i.test(r.plate?.note ?? '')) kids.push(el('p', { class: 'hint warn' }, r.plate.note));
    const cur = state.pcbChoice ?? (inStock[0] ?? all[0]).id;
    kids.push(el('div', { class: 'offers' }, ...all.slice(0, 12).map((o) => offerRow(o, { name: 'pcbpick', checked: o.id === cur, onPick: (i) => { state.pcbChoice = i.id; render(); } }))));
    if (!r.cfg && own.length) kids.push(el('p', { class: 'hint' }, state.system === 'dynacap' ? 'A board\'s own EC PCB may be made for Topre housings: DynaCap housings need a DynaCap-style plate, so check the listing before buying.' : 'A board\'s own EC PCB works with MetaPulse when its plate is a 1.2 mm OEM-style (Topre-type) plate; check the listing.'));
    state.pcbResult = all.find((o) => o.id === cur);
  } else if (fam) {
    kids.push(verdict(null, `${fam.names.join(' or ')} fits, but no tracked shop lists it right now.`));
  } else {
    kids.push(verdict(false, `No EC PCB found for ${r.name}: it isn't on Cipulot's plate maker (so none of the universal EC PCBs is known to fit), and no tracked shop sells one for it.`));
  }
  box.replaceChildren(...kids);
}

// ---------- domes

const astroOf = (w) => ASTRO_DOMES.find((d) => `astro-${d.grams}` === w);
function domeLabel(w) {
  const a = astroOf(w);
  if (a) return `Astro Domes ${a.grams}g ${a.name}`;
  const m = METAPULSE_DOMES.find((x) => x.weight === w);
  if (m) return `MetaPulse ${m.label} (${m.series} Series)`;
  const d = DYNACAP_DOMES.find((x) => x.weight === w);
  return d ? `DynaCap DOEMS ${d.label}` : 'Domes';
}
function domeChoices() {
  return [
    state.system === 'dynacap'
      ? { group: 'DynaCap DOEMS (18 a pack)', list: DYNACAP_DOMES.map((d) => ({ value: d.weight, label: d.label, sub: null })) }
      : { group: 'MetaPulse domes (23, 70 or 90 a pack)', list: METAPULSE_DOMES.map((d) => ({ value: d.weight, label: d.label, sub: d.series === 'Red' ? 'Red Series: rounded, like OEM Hybrid Snow' : 'Blue Series: OG BKE-like, heavier bump' })) },
    { group: 'Astro Domes by BlindAssassin (36 a pack)', list: ASTRO_DOMES.map((d) => ({ value: `astro-${d.grams}`, label: `${d.grams}g ${d.name}`, sub: [d.colour, d.redux ? `feels like ${d.redux}` : null].filter(Boolean).join(' · ') })) },
  ];
}
function fillDomeSelect() {
  const sel = $('domeWeight');
  sel.replaceChildren(...domeChoices().map((g) => el('optgroup', { label: g.group }, ...g.list.map((o) => el('option', { value: o.value, selected: o.value === state.domeWeight }, o.label)))));
}

// Stock checker: every dome weight, with each shop's price and stock.
function renderDomes(r) {
  const need = state.c ? keysOf(state.c) : null;
  const domes = items().filter((i) => i.type === 'domes');
  const rows = [];
  for (const g of domeChoices()) {
    rows.push(el('div', { class: 'dgroup' }, g.group));
    const list = [...g.list];
    if (g.group.startsWith('Astro')) list.push({ value: 'astro-sample', label: 'Sample pack', sub: 'one strip of each of six weights (not for a full build)' });
    for (const o of list) {
      const offers = sortOffers(domes.filter((i) => i.weight === o.value));
      const inStock = offers.filter((i) => i.available);
      const pick = el('input', { type: 'radio', name: 'dome', value: o.value, checked: state.domeWeight === o.value, disabled: o.value === 'astro-sample' });
      pick.addEventListener('change', () => { state.domeWeight = o.value; $('domeWeight').value = o.value; save(); render(); });
      const best = need && o.value !== 'astro-sample' ? cheapest(offers.map((i) => ({ ...i, aud: audOf(i) })), need) : null;
      rows.push(el('label', { class: `drow${inStock.length ? '' : ' out'}` },
        pick,
        el('span', { class: 'dname' }, el('b', {}, o.label), o.sub ? el('span', { class: 'hint' }, o.sub) : null),
        el('span', { class: 'dshops' }, offers.length
          ? offers.map((i) => el('a', { class: `dshop ${i.available ? 'in' : 'sold'}`, href: i.url, target: '_blank', rel: 'noopener', title: titleOf(i) },
            `${shopName(i.shop)} ${aud(audOf(i))}`, el('span', { class: 'st' }, i.available ? (i.preorder ? 'Pre-order' : 'In stock') : 'Sold out')))
          : el('span', { class: 'hint' }, 'Not listed at a tracked shop')),
        el('span', { class: 'price' }, best ? `${best.packs} × ${best.offer.pack} = ${aud(best.aud)}` : '')));
    }
  }
  const note = astroOf(state.domeWeight)
    ? el('p', { class: 'hint' }, state.system === 'metapulse' ? 'Astro Domes are EC dome strips for Topre-style (OEM) housings, which is what MetaPulse housings are, but MetaKeebs doesn\'t list them as tested. Astro weights are measured at the tactile peak without a spring.' : 'Astro Domes are EC dome strips for Topre-style boards. DynaCap says any dome with a flat floor should seat in its housings, and Keebz N Cables has a review from a DynaCap build, but DynaCap hasn\'t tested them. That reviewer lubed the springs and used silencing rings, since the domes have less preload than stock ones. Astro weights are measured at the tactile peak without a spring.')
    : null;
  $('domes').replaceChildren(...[el('div', { class: 'dlist' }, ...rows), note].filter(Boolean));
}

// ---------- cost

function renderCost(r) {
  const list = $('checklist');
  const rows = [];
  let total = 0, missing = 0;
  const c = state.c;
  const lines = [];
  if (c) {
    const integrated = state.plateResult?.integrated;
    for (const n of needs(c, { integrated, thinPlate: state.thinPlate && state.system === 'dynacap', system: state.system })) {
      let offers = items().filter((i) => i.type === n.type && forSystem(i) && (n.type !== 'wire' || i.size === n.size || i.sizes?.includes(n.size)));
      if (state.system === 'metapulse') offers = offers.filter((i) => !i.stem || i.stem === state.stem);
      if (n.type === 'domes') offers = offers.filter((i) => i.weight === state.domeWeight && !i.sample);
      const priced = offers.map((i) => ({ ...i, aud: audOf(i) }));
      let pool = priced;
      if (state.auFirst) { const au = priced.filter((i) => isAU(i.shop) && i.available); if (au.length) pool = au; }
      const best = cheapest(pool, n.need);
      const label = n.type === 'wire' ? `${n.size}u spacebar wire` : n.type === 'domes' ? domeLabel(state.domeWeight) : PART_TYPES[n.type].label;
      const stockAt = [...new Set(priced.filter((i) => i.available).map((i) => shopName(i.shop)))];
      if (best) {
        total += best.aud;
        rows.push(el('li', { class: best.offer.available ? '' : 'missing' },
          el('span', { class: 'what' }, el('span', { class: 'kind' }, `${n.need} needed`), link(best.offer.url, label),
            el('span', { class: 'detail' }, `${best.packs} × ${best.offer.pack > 1 ? `pack of ${best.offer.pack}` : 'each'} at ${shopName(best.offer.shop)}${best.offer.available ? (best.offer.preorder ? ' (pre-order)' : '') : ' (sold out)'}${n.note ? ` · ${n.note}` : ''}`),
            el('span', { class: 'detail' }, stockAt.length ? `In stock at ${stockAt.join(', ')}` : 'Sold out everywhere')),
          el('span', { class: 'amt' }, aud(best.aud))));
        lines.push(`${label}: ${n.need} (${best.packs} × ${best.offer.pack}) at ${shopName(best.offer.shop)} ${aud(best.aud)}`);
      } else {
        missing++;
        rows.push(el('li', { class: 'missing' }, el('span', { class: 'what' }, el('span', { class: 'kind' }, `${n.need} needed`), el('span', {}, label), el('span', { class: 'detail' }, 'Not listed at a tracked shop')), el('span', { class: 'amt' }, '–')));
        lines.push(`${label}: ${n.need} (not listed)`);
      }
    }
  }
  // plate
  const pr = state.plateResult;
  if (pr?.kind === 'shop' && pr.offer) {
    const a = audOf(pr.offer); total += a ?? 0;
    rows.push(el('li', {}, el('span', { class: 'what' }, el('span', { class: 'kind' }, 'Plate'), link(pr.offer.url, titleOf(pr.offer)), el('span', { class: 'detail' }, `${shopName(pr.offer.shop)}${pr.offer.available ? '' : ' (sold out)'}`)), el('span', { class: 'amt' }, aud(a))));
    lines.push(`Plate: ${titleOf(pr.offer)} at ${shopName(pr.offer.shop)} ${aud(a)}`);
  } else if (pr?.kind === 'dxf') {
    const mat = PLATE_MATERIALS.find((m) => m.id === state.material) ?? PLATE_MATERIALS[0];
    const est = state.plateFab ?? mat.est[pr.family] ?? mat.est.other;
    total += est;
    const amt = el('input', { type: 'number', min: '0', step: '1', inputmode: 'decimal', value: est, 'aria-label': 'Plate cutting cost' });
    amt.addEventListener('change', () => { state.plateFab = Number(amt.value) || 0; render(); });
    const matSel = el('select', { 'aria-label': 'Plate material' }, ...PLATE_MATERIALS.map((m) => el('option', { value: m.id, selected: m.id === mat.id }, m.label)));
    matSel.addEventListener('change', () => { state.material = matSel.value; state.plateFab = null; save(); render(); });
    rows.push(el('li', {}, el('span', { class: 'what' }, el('span', { class: 'kind' }, 'Plate'), el('span', {}, 'Laser cut from the DXF'), matSel, el('span', { class: 'detail' }, `Estimate for ${sys().plate} mm ${mat.label.toLowerCase()}, cut, tapped and shipped in Australia: enter your quote`)), el('span', { class: 'money' }, el('span', { class: 'cur' }, 'A$'), amt)));
    lines.push(`Plate: ${sys().plate} mm ${mat.label} laser cut from Cipulot's DXF, about ${aud(est)}`);
  } else {
    missing++;
    rows.push(el('li', { class: 'missing' }, el('span', { class: 'what' }, el('span', { class: 'kind' }, 'Plate'), el('span', {}, `No ${sys().label} plate available`)), el('span', { class: 'amt' }, '–')));
  }
  // PCB
  const pcb = state.pcbResult;
  if (pcb) {
    const a = audOf(pcb); total += a ?? 0;
    rows.push(el('li', { class: pcb.available ? '' : 'missing' }, el('span', { class: 'what' }, el('span', { class: 'kind' }, 'EC PCB'), link(pcb.url, titleOf(pcb)), el('span', { class: 'detail' }, `${shopName(pcb.shop)}${pcb.available ? '' : ' (sold out)'}`)), el('span', { class: 'amt' }, aud(a))));
    lines.push(`EC PCB: ${titleOf(pcb)} at ${shopName(pcb.shop)} ${aud(a)}`);
  } else {
    missing++;
    rows.push(el('li', { class: 'missing' }, el('span', { class: 'what' }, el('span', { class: 'kind' }, 'EC PCB'), el('span', {}, 'No EC PCB available')), el('span', { class: 'amt' }, '–')));
  }
  list.replaceChildren(...rows);
  $('totals').replaceChildren(
    el('dt', {}, missing ? 'Total of what can be bought' : 'Total'), el('dd', { class: 'big' }, aud(total)),
    ...(missing ? [el('dt', {}, 'Missing'), el('dd', {}, `${missing} part${missing > 1 ? 's' : ''}`)] : []));
  state.copyText = [`${sys().label} EC build: ${r.name}`, ...lines, `Total ${aud(total)} (AUD, before shipping)`].join('\n');
  const fx = data?.fx;
  $('costNote').textContent = data
    ? `Prices from ${new Date(data.checkedAt).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}. ${state.auFirst ? 'Each part comes from the cheapest Australian shop that has it in stock, else the cheapest shop anywhere. ' : 'Each part comes from the cheapest shop that has it in stock. '}Shipping isn't included, nor any GST an overseas shop adds.${fx?.date ? ` Rates of ${fx.date} (${fx.source}).` : ''}`
    : '';
}

// ---------- main

function render() {
  if (!data) return;
  const r = resolve(state.pick);
  $('boardHint').replaceChildren(
    state.pick.kind === 'mine' ? '' : el('span', {}, el('b', {}, r.name), r.gb ? [' · ', link(r.gb.url, 'group buy')] : null, r.plate && state.pick.kind !== 'plate' ? ` · matched to ${r.plate.name} on Cipulot's plate maker` : null));
  renderPlate(r);
  renderCounts(r);
  renderDomes(r);
  renderPcb(r);
  renderCost(r);
}

async function main() {
  renderMine();
  wireSearch();
  for (const b of document.querySelectorAll('#system input')) {
    b.checked = b.value === state.system;
    b.addEventListener('change', () => {
      state.system = b.value; state.plateChoice = null; state.pcbChoice = null; state.plateFab = null;
      const valid = domeChoices().flatMap((g) => g.list.map((o) => o.value));
      if (!valid.includes(state.domeWeight)) state.domeWeight = state.system === 'dynacap' ? 'medium' : 'mp-bs-50';
      fillDomeSelect(); save(); render();
    });
  }
  if (!domeChoices().flatMap((g) => g.list.map((o) => o.value)).includes(state.domeWeight)) state.domeWeight = state.system === 'dynacap' ? 'medium' : 'mp-bs-50';
  fillDomeSelect();
  $('domeWeight').addEventListener('change', (e) => { state.domeWeight = e.target.value; save(); render(); });
  $('auFirst').checked = state.auFirst;
  $('auFirst').addEventListener('change', (e) => { state.auFirst = e.target.checked; save(); render(); });
  $('copyList').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(state.copyText ?? ''); $('flash').textContent = 'Copied'; } catch { $('flash').textContent = 'Copy blocked'; }
    setTimeout(() => { $('flash').textContent = ''; }, 1500);
  });
  try {
    data = await (await fetch(DATA_URL, { cache: 'no-cache' })).json();
  } catch {
    $('plate').textContent = 'The shop data hasn\'t been read yet (data/dynacap/dynacap.json).';
    return;
  }
  shops = Object.fromEntries((data.shops ?? []).map((s) => [s.id, s]));
  try {
    const gb = await (await fetch(GB_URL, { cache: 'no-cache' })).json();
    const seen = new Set();
    gbBoards = gb.items.filter((i) => i.category === 'keyboards').filter((i) => !seen.has(norm(i.name)) && seen.add(norm(i.name)));
  } catch { /* tracker not available */ }
  buildIndex();
  render();
}

main().finally(() => document.querySelector('.filling')?.classList.remove('filling'));
