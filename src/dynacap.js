// EC builder (ec.html; was the Dynacap build planner): pick an EC switch system (DynaCap or
// MetaPulse) and one of my boards or any board, then see whether there's a plate file for that
// system, how many housings it needs, which EC PCB fits and where it's in stock, and what the
// parts, plate and PCB cost in AUD.
import { boards as myBoards } from '../data/boards/index.js';
import { resolveKeys } from '../data/lib/layout.js';
import { sizes } from '../data/planner/parts.js';
import { PCB_FAMILIES, KITS, MY_BOARDS, PLATE_MATERIALS, PLATE_HELP, SHOP_ORDER } from '../data/dynacap/reference.js';
import {
  PART_TYPES, ASTRO_DOMES, DYNACAP_DOMES, METAPULSE_DOMES, SYSTEMS, countsFromKeys, countsFromPlateOptions, countsFromSize, needs, keysOf, toAUD, cheapest, nameScore, norm, boardFrom,
} from './dynacap-lib.js';
import { dxfToSvg } from './dxf-preview.js';
import { choice, copy, el, panel, redraw } from './page.js';

const $ = (id) => document.getElementById(id);
const STORE = 'mkplanner-dynacap';
const DATA_URL = 'data/dynacap/dynacap.json';
const GB_URL = 'data/groupbuys/groupbuys.json';

const aud = (n) => (n == null ? '–' : `A$${n.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const link = (href, text) => el('a', { href, target: '_blank', rel: 'noopener' }, text);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const listed = (words) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0] ?? '');

// ---------- data

let data = null; // dynacap.json
let shops = {}; // id → shop
let gbBoards = []; // keyboards on the group buy tracker
let index = []; // search entries

const TABS = ['plate', 'pcb', 'domes', 'counts']; // the four answers, and the panel under them
const saved = (() => { try { return JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { return {}; } })();
const state = {
  tab: TABS.includes(saved.tab) ? saved.tab : 'domes',
  pick: saved.pick ?? { kind: 'mine', id: 'neo65' },
  options: saved.options ?? {}, // plate-maker options, per board value
  counts: null, // edited counts, or null for the board's own
  size: saved.size ?? null, // layout size for a board without layout data
  system: SYSTEMS[saved.system] ? saved.system : 'dynacap',
  stem: saved.stem ?? 'mx', // MetaPulse sliders: MX (cross stem, for GMK) or OEM (Topre) keycaps
  domeWeight: saved.domeWeight ?? 'medium',
  auFirst: saved.auFirst ?? true,
  thinPlate: false,
  plateChoice: null, pcbChoice: null, plateFab: null, // an offer's id, and what cutting the plate costs
  material: saved.material ?? 'stainless',
};
const save = () => {
  try { localStorage.setItem(STORE, JSON.stringify({ tab: state.tab, pick: state.pick, options: state.options, size: state.size, system: state.system, stem: state.stem, domeWeight: state.domeWeight, auFirst: state.auFirst, material: state.material })); } catch {}
};

const items = () => data?.items ?? [];
const sys = () => SYSTEMS[state.system];
const brandOf = (i) => i.brand ?? 'dynacap';
// Listings for the chosen system (Astro Domes fit either: they're Topre-style dome strips).
const forSystem = (i) => brandOf(i) === state.system || i.brand === 'astro';
const audOf = (i) => toAUD(i.price, i.currency, data?.fx);
const boardName = (r) => (r.board ? short(r.board) : r.name);
const short = (b) => b.name.replace(/^(Bowl Keyboards|Qwertykeys|AEBoards) /, '').replace(/ \(.*\)$/, '');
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

// What to buy to have `need` of something: the cheapest Australian shop that has it in stock when
// those come first, else the cheapest shop anywhere. The dome cards and the parts list both ask this.
function bestOf(offers, need) {
  const priced = offers.map((i) => ({ ...i, aud: audOf(i) }));
  const au = state.auFirst ? priced.filter((i) => isAU(i.shop) && i.available) : [];
  return cheapest(au.length ? au : priced, need);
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
  if (r.board) return { ...countsFromKeys(resolveKeys(r.board)), from: `the ${short(r.board)}'s own layout` };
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

// ---------- what the board needs

// The plate: what the shops and Cipulot's plate maker have for the board, and which one is chosen.
function plateOf(r) {
  const offers = sortOffers(boardListings(r, 'plate', r.kit?.plateMatch));
  const kits = sortOffers(state.system === 'dynacap' ? boardListings(r, 'dynapak', r.kit?.dynapakMatch)
    : boardListings(r, 'bundle', r.kit?.bundleMatch).filter((i) => i.kind === 'board'));
  const offer = offers.find((o) => o.id === state.plateChoice) ?? (r.cfg ? null : offers[0] ?? null);
  return { offers, kits, offer, file: !offer && !!r.cfg, integrated: !!offer && !!r.kit?.integrated && !r.cfg };
}

const BOARD_SPECIFIC = /kohaku|derivative|bauer|lily|wing|class60|agar|tofu|ck980|minimi|kraze|logos|metapulse|snake|toro|em60|kei\b|seal|supernova|doo|glare|type[- ]?[bk]\b|rf-?8x|660c|caerdroia/i;
function pcbOf(r) {
  const family = PCB_FAMILIES[r.family] ?? null;
  const fits = family ? items().filter((i) => i.type === 'pcb' && (i.family === r.family || family.match.test(titleOf(i))) && !BOARD_SPECIFIC.test(titleOf(i))) : [];
  const own = boardListings(r, 'pcb', r.kit?.pcbMatch).filter((i) => !fits.includes(i));
  const offers = r.mine ? [] : sortOffers([...own, ...fits]);
  return { family, own, offers, offer: offers.find((o) => o.id === state.pcbChoice) ?? offers[0] ?? null };
}

const plateMaterial = () => PLATE_MATERIALS.find((m) => m.id === state.material) ?? PLATE_MATERIALS[0];

// Everything to buy, as the parts list shows it. `missing` parts can't be bought: `what` is how to say so.
function partsOf(r, c, plate, pcb) {
  const out = [];
  for (const n of c ? needs(c, { integrated: plate.integrated, thinPlate: state.thinPlate && state.system === 'dynacap', system: state.system }) : []) {
    const name = n.type === 'wire' ? `${n.size}u spacebar wire` : n.type === 'domes' ? domeLabel(state.domeWeight) : PART_TYPES[n.type].label;
    const best = bestOf(items().filter((i) => i.type === n.type && forSystem(i)
      && (n.type !== 'wire' || i.size === n.size || i.sizes?.includes(n.size))
      && (state.system !== 'metapulse' || !i.stem || i.stem === state.stem)
      && (n.type !== 'domes' || (i.weight === state.domeWeight && !i.sample))), n.need);
    if (!best) { out.push({ name, missing: true, what: name.toLowerCase(), line: `${name}: ${n.need} (not listed)` }); continue; }
    const { offer, packs } = best;
    out.push({
      name, url: offer.url, aud: best.aud, sold: !offer.available,
      detail: [offer.pack > 1 ? `${plural(packs, 'pack')} of ${offer.pack}` : `${n.need} needed`, shopName(offer.shop), offer.preorder && 'pre-order', n.type !== 'stab' && n.note].filter(Boolean).join(' · '),
      need: n.need,
      line: `${name}: ${n.need} (${packs} × ${offer.pack}) at ${shopName(offer.shop)} ${aud(best.aud)}`,
    });
  }
  if (plate.offer) {
    const o = plate.offer;
    out.push({ name: titleOf(o), url: o.url, aud: audOf(o), sold: !o.available, detail: `plate · ${shopName(o.shop)}`, line: `Plate: ${titleOf(o)} at ${shopName(o.shop)} ${aud(audOf(o))}` });
  } else if (plate.file) {
    const m = plateMaterial(), cost = state.plateFab ?? m.est[r.family] ?? m.est.other;
    out.push({ name: 'Plate, laser cut from the file', aud: cost, cut: m, line: `Plate: ${sys().plate} mm ${m.label} laser cut from Cipulot's DXF, about ${aud(cost)}` });
  } else out.push({ missing: true, what: 'a plate' });
  if (pcb.offer) {
    const o = pcb.offer;
    out.push({ name: titleOf(o), url: o.url, aud: audOf(o), sold: !o.available, detail: `EC PCB · ${shopName(o.shop)}`, line: `EC PCB: ${titleOf(o)} at ${shopName(o.shop)} ${aud(audOf(o))}` });
  } else out.push({ missing: true, what: 'an EC PCB' });
  return out;
}

// ---------- choosing

const change = (what) => { Object.assign(state, what); save(); render(); };

function choose(pick) {
  $('boardBar').classList.remove('open');
  change({ pick, counts: null, plateChoice: null, pcbChoice: null, plateFab: null, size: null, thinPlate: false });
}

function wireSearch() {
  const q = $('q'), found = $('results');
  let hits = [], at = -1;
  const show = () => {
    hits = search(q.value); at = -1;
    found.replaceChildren(...hits.map((h, i) => el('li', { role: 'option', 'data-i': i }, el('b', {}, h.name), el('span', { class: 'pg-sub' }, h.sub))));
    found.hidden = !hits.length;
  };
  const pick = (i) => { const h = hits[i]; if (!h) return; found.hidden = true; q.value = ''; q.blur(); choose(h); };
  q.addEventListener('input', show);
  q.addEventListener('focus', show);
  q.addEventListener('keydown', (e) => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && hits.length) {
      e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
      found.querySelectorAll('li').forEach((li, i) => li.setAttribute('aria-selected', String(i === at)));
    } else if (e.key === 'Enter') { e.preventDefault(); pick(at < 0 ? 0 : at); } else if (e.key === 'Escape') found.hidden = true;
  });
  found.addEventListener('mousedown', (e) => { const li = e.target.closest('li'); if (li) { e.preventDefault(); pick(Number(li.dataset.i)); } });
  q.addEventListener('blur', () => setTimeout(() => { found.hidden = true; }, 100));
}

// ---------- drawing

let list = null; // the parts list, in the column beside the answers or in its sheet

const head = (title, note) => el('h2', { class: 'pg-group' }, title, note && el('small', {}, note));
const lab = (text) => el('h3', { class: 'pg-lab' }, text);
const note = (...kids) => el('p', { class: 'pg-note' }, kids);
const stock = (i) => el('span', { class: i.available ? 'in' : 'sold' }, i.available ? (i.preorder ? 'pre-order' : 'in stock') : 'sold out');

// A shop's listing. With `onpick` it's one of a set to choose from.
function offer(i, { set, on, onpick } = {}) {
  return el(onpick ? 'label' : 'div', { class: `ec-offer${i.available ? '' : ' out'}` },
    onpick && el('input', { type: 'radio', name: set, checked: on, 'data-pick': `${set}-${i.id}`, onchange: () => onpick(i.id) }),
    el('span', { class: 'what' }, link(i.url, titleOf(i)), el('span', { class: 'pg-sub' }, `${shopName(i.shop)} ${shops[i.shop]?.country ?? ''} · `, stock(i))),
    el('span', { class: 'amt' }, aud(audOf(i)), i.currency !== 'AUD' && el('small', {}, `${i.currency} ${i.price.toFixed(2)}`)));
}

function renderBoards(r) {
  const find = () => { $('boardBar').classList.add('open'); $('q').focus(); };
  $('boards').replaceChildren(
    ...myBoards.map((b) => choice(`board-${b.id}`, state.pick.kind === 'mine' && state.pick.id === b.id, 'pg-chip big', () => choose({ kind: 'mine', id: b.id, name: b.name }), short(b))),
    ...(state.pick.kind === 'mine' ? [] : [choice('board-other', true, 'pg-chip big', find, r.name)]),
    el('button', { type: 'button', class: 'pg-chip big pg-phone', 'data-pick': 'board-find', onclick: find }, 'Other board…'));
  const about = state.pick.kind === 'mine' ? [] : [
    r.gb && link(r.gb.url, `${r.name}'s group buy ↗`),
    r.plate && state.pick.kind !== 'plate' && `Matched to ${r.plate.name} on Cipulot's plate maker.`,
  ].filter(Boolean);
  $('boardHint').hidden = !about.length;
  $('boardHint').replaceChildren(...about.flatMap((x) => [x, ' ']));
}

// The four answers. Each is the tab of its own panel.
function renderTabs(r, plate, pcb, c) {
  const domeShops = new Set(items().filter((i) => i.type === 'domes' && i.weight === state.domeWeight && i.available).map((i) => i.shop)).size;
  const bars = c?.bars?.length ?? 0;
  const answers = {
    plate: plate.offer ? [plate.integrated ? 'Plate kit' : 'Ready made', `${aud(audOf(plate.offer))} at ${shopName(plate.offer.shop)}`]
      : plate.file ? ['Free plate file', `to have cut in ${sys().plate} mm metal`]
        : plate.kits.length ? ['Only in a kit', 'see the kits that hold one'] : ['No plate file', 'see who can design and cut one', true],
    pcb: pcb.offer ? [pcb.offer.available ? 'In stock' : 'Sold out', `${aud(audOf(pcb.offer))} at ${shopName(pcb.offer.shop)}`, !pcb.offer.available]
      : pcb.family ? ['Not on sale', `${pcb.family.names[0]} would fit`, true] : ['None fits', `no EC PCB for the ${boardName(r)}`, true],
    domes: [domeName(state.domeWeight), domeShops ? `in stock at ${plural(domeShops, 'shop')}` : 'sold out everywhere', !domeShops],
    counts: c ? [`${c.one} × 1u, ${c.two} × 2u`, `${plural(keysOf(c), 'key')} and ${plural(bars, 'spacebar')}`] : ['Pick its size', 'to count the housings', true],
  };
  for (const id of TABS) {
    const tab = $(`tab-${id}`), on = state.tab === id;
    const [big, sub, no = false] = answers[id];
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
    tab.children[1].textContent = big;
    tab.children[1].classList.toggle('no', no);
    tab.children[2].textContent = sub;
    $(id).hidden = !on;
  }
}

const files = new Map(); // a plate file's address → its text
function plateFile(url) {
  if (!files.has(url)) files.set(url, fetch(url).then((res) => (res.ok ? res.text() : Promise.reject(new Error(`HTTP ${res.status}`)))));
  return files.get(url);
}

function renderPlate(r, plate) {
  const S = sys(), dynacap = state.system === 'dynacap';
  const kids = [head('Plate', `${S.plate} mm, for ${S.label} housings`)];
  const pick = (id) => change({ plateChoice: id });
  if (r.cfg) {
    const v = plateValues(r);
    kids.push(el('p', {}, `Cipulot's plate maker has a free ${dynacap ? 'DynaCap-style' : 'General OEM-style'} file for the ${r.plate.name}, for the ${r.cfg.title} (${(r.cfg.pcbs ?? []).join(', ')}).`));
    if (r.plate.note) kids.push(el('p', { class: 'pl-warn' }, `Plate maker's note: ${r.plate.note}`));
    kids.push(el('div', { class: 'ec-opts' }, Object.entries(r.cfg.fields).filter(([key, f]) => key !== 'board' && key !== 'switch_type' && f.options?.length).map(([key, f]) => el('label', {}, el('span', { class: 'pg-lab' }, f.label),
      el('select', { 'data-pick': `opt-${key}`, onchange: (e) => change({ options: { ...state.options, [r.plate.id]: { ...state.options[r.plate.id], [key]: e.target.value } }, counts: null }) },
        f.options.map((o) => el('option', { value: o.value, selected: v[key] === o.value }, o.label)))))));
    const file = `${v.board}_${r.cfg.filenameFields.map((k) => v[k]).join('_')}${S.suffix}.dxf`;
    const repo = `${data.plateMaker.dxfBase}/${r.cfg.repo}/main`, url = `${repo}/Plate_Indexed_Name/${v.board}_Plate_Indexed_Name/${file}`;
    const get = el('a', { class: 'pg-chip big dark', href: url, download: file }, 'Download the DXF');
    const drawing = el('div', { class: 'ec-drawing pg-note' }, 'Loading the plate file…');
    kids.push(el('div', { class: 'pl-line' }, get, link(`${repo}/EC_Plate_Specifications.pdf`, 'Plate specifications (PDF) ↗'), link(`https://github.com/Cipulot/${r.cfg.repo}`, 'All its files ↗')), drawing);
    plateFile(url).then((text) => {
      const svg = dxfToSvg(text);
      get.href = URL.createObjectURL(new Blob([text], { type: 'application/dxf' })); // a file from another site opens instead of downloading
      drawing.replaceChildren(...(svg ? [svg, `${svg.dataset.width} × ${svg.dataset.height} mm. Have it laser cut in ${S.plate} mm stainless steel, brass or copper (${dynacap ? '1.2 mm needs DynaCap gaskets' : 'OEM-style housings need exactly 1.2 mm'}), with the screw holes tapped M2.`] : ['The file is there, but it could not be drawn here.']));
    }, () => drawing.replaceChildren(`Cipulot has no file for this combination (${file}). Try another bottom row or split.`));
  }
  if (plate.offers.length) {
    kids.push(r.cfg ? lab(`Or buy a ready-made ${S.label} plate`) : el('p', {}, `${r.name} has its own ${S.label} plate${r.kit?.integrated ? ' kit. The housings are machined into the plate, so you don\'t buy 1u or 2u housings' : ''}.`),
      el('div', { class: 'ec-offers' },
        r.cfg && el('label', { class: 'ec-offer' }, el('input', { type: 'radio', name: 'plate', checked: plate.file, 'data-pick': 'plate-file', onchange: () => pick(null) }), el('span', { class: 'what' }, el('b', {}, 'Have the free file laser cut'))),
        plate.offers.slice(0, 8).map((o) => offer(o, { set: 'plate', on: o === plate.offer, onpick: pick }))));
  }
  if (!r.cfg && !plate.offers.length) {
    if (r.mine) {
      kids.push(el('p', {}, r.mine.plate));
      if (r.mine.near) kids.push(note('The closest is the ', el('button', { type: 'button', class: 'pg-link', onclick: () => choose(plateBoards().find((p) => p.value === r.mine.near)) }, 'Pangea Mini\'s plate'), '.'));
    } else if (r.kit) {
      kids.push(el('p', {}, (r.kit.system ?? 'dynacap') !== state.system ? `No ${S.label} plate or plate file for the ${r.name}. Its EC kit is for ${SYSTEMS[r.kit.system ?? 'dynacap'].label}: ${r.kit.note}` : `No plate file or loose ${S.label} plate. ${r.kit.note}`, ' ', link(r.kit.source, 'Source ↗')));
    } else kids.push(el('p', {}, `No ${S.label} plate file for the ${r.name}: it isn't on Cipulot's plate maker, and no tracked shop sells a plate for it. One can be made from the case's plate drawing with ${dynacap ? 'DynaCap' : 'OEM-style EC'} cutouts.`));
  }
  if (plate.kits.length) {
    kids.push(lab(`${dynacap ? 'DynaPaks' : 'MetaPulse kits'} for the ${r.name}`), el('div', { class: 'ec-offers' }, plate.kits.slice(0, 6).map((o) => offer(o))),
      note(dynacap ? 'A board\'s own DynaPak often includes the plate and PCB: check the listing.' : 'MetaPulse\'s ready-to-build kits include the PCB, the plate and the EC parts: check the listing.'));
  }
  kids.push(plateHelp(plate.file || !!plate.offer));
  $('plate').replaceChildren(...kids);
}

// Who can design a plate file and who can cut one. Open when there's no plate for the board.
function plateHelp(have) {
  const who = (h) => el('li', {}, link(h.url, h.name), el('span', { class: 'pg-sub' }, h.where, h.stainless === false && `, no ${sys().plate} mm stainless`), el('span', { class: 'pg-note' }, h.what));
  return el('details', { class: 'pg-more', open: !have },
    el('summary', {}, 'Who can design a plate, and who can cut one'),
    el('div', { class: 'ec-help' },
      el('div', {}, lab('Design the plate file'), el('ul', {}, PLATE_HELP.design.map(who))),
      el('div', {}, lab('Cut it in stainless steel'), el('ul', {}, PLATE_HELP.cut.map(who)))),
    note(`Ask for ${state.system === 'dynacap' ? '1.5 mm 304 stainless (1.2 mm needs DynaCap gaskets)' : '1.2 mm 304 stainless (OEM-style housings need exactly 1.2 mm)'}, cut 1:1 in millimetres with no kerf added and the edges deburred. The screw holes for the 2u and stabiliser housings must be tapped, M2 by default: say so when ordering, or tap them yourself, slowly and with cutting fluid. Send Cipulot's plate specification with the file. He recommends stainless: aluminium doesn't hold the threads well.`));
}

function renderPcb(r, pcb) {
  const kids = [head('EC PCB', pcb.offers.length ? `${plural(pcb.offers.length, 'listing')}, ${pcb.offers.filter((o) => o.available).length} in stock` : null)];
  if (r.mine) kids.push(el('p', {}, r.mine.pcb));
  else if (pcb.offers.length) {
    const where = [...new Set(pcb.offers.filter((o) => o.available).map((o) => shopName(o.shop)))];
    const which = pcb.family ? `${listed(r.cfg?.pcbs?.map((p) => p.replace(/ \(Rev[^)]*\)/g, '')) ?? pcb.family.names)} fit${pcb.own.length ? `, and there's a ${r.name} EC PCB` : ''}.` : `There's an EC PCB for the ${r.name}.`;
    kids.push(el('p', {}, `${which} ${where.length ? `In stock at ${listed(where)}.` : 'Sold out everywhere right now.'}`));
    if (/requires|must use/i.test(r.plate?.note ?? '')) kids.push(el('p', { class: 'pl-warn' }, r.plate.note));
    kids.push(el('div', { class: 'ec-offers' }, pcb.offers.slice(0, 12).map((o) => offer(o, { set: 'pcb', on: o === pcb.offer, onpick: (id) => change({ pcbChoice: id }) }))));
    if (!r.cfg && pcb.own.length) kids.push(note(state.system === 'dynacap' ? 'A board\'s own EC PCB may be made for Topre housings. DynaCap housings need a DynaCap-style plate, so check the listing before buying.' : 'A board\'s own EC PCB works with MetaPulse when its plate is a 1.2 mm OEM-style (Topre-type) plate: check the listing.'));
  } else if (pcb.family) kids.push(el('p', {}, `${listed(pcb.family.names)} would fit, but no tracked shop lists one right now.`));
  else kids.push(el('p', {}, `No EC PCB for the ${r.name}: it isn't on Cipulot's plate maker, so none of the universal EC PCBs is known to fit, and no tracked shop sells one for it.`));
  $('pcb').replaceChildren(...kids);
}

// ---------- domes

const astroOf = (w) => ASTRO_DOMES.find((d) => `astro-${d.grams}` === w);
const domeName = (w) => domeChoices().flatMap((g) => g.list).find((d) => d.value === w)?.label ?? 'Domes';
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
    ...(state.system === 'dynacap' ? [{ group: 'DynaCap DOEMS', list: DYNACAP_DOMES.map((d) => ({ value: d.weight, label: d.label })) }] : [
      { group: 'MetaPulse Red Series: rounded, like OEM Hybrid Snow', list: METAPULSE_DOMES.filter((d) => d.series === 'Red').map((d) => ({ value: d.weight, label: d.label })) },
      { group: 'MetaPulse Blue Series: like OG BKE, with a heavier bump', list: METAPULSE_DOMES.filter((d) => d.series === 'Blue').map((d) => ({ value: d.weight, label: d.label })) }]),
    { group: 'Astro Domes by BlindAssassin', list: ASTRO_DOMES.map((d) => ({ value: `astro-${d.grams}`, label: `${d.grams}g ${d.name}`, sub: [d.colour, d.redux && (/^(lighter|heavier)/.test(d.redux) ? d.redux : `like ${d.redux}`)].filter(Boolean).join(' · ') })) },
  ];
}
// Each system has its own domes, so a weight kept from the other one falls back to the usual one.
const fitDomes = () => { if (!domeChoices().some((g) => g.list.some((d) => d.value === state.domeWeight))) state.domeWeight = state.system === 'dynacap' ? 'medium' : 'mp-bs-50'; };

let shopsOpen = matchMedia('(min-width: 900px)').matches; // the chosen weight's shops, folded on phones
function renderDomes(c) {
  const keys = c && keysOf(c);
  const domes = items().filter((i) => i.type === 'domes');
  const of = (w) => domes.filter((i) => i.weight === w);
  const kids = [head('Domes', keys ? `for all ${keys} keys${state.auFirst ? ', Australian shops first' : ''}` : 'pick the board\'s size under Housings for prices')];
  for (const g of domeChoices()) {
    kids.push(lab(g.group), el('div', { class: `ec-domes${g.list.length === 3 ? ' three' : ''}` }, g.list.map((d) => {
      const best = keys && bestOf(of(d.value), keys);
      const price = !of(d.value).length ? 'not listed' : !of(d.value).some((i) => i.available) ? 'sold out' : best ? aud(best.aud).replace('.00', '') : '';
      return choice(`dome-${d.value}`, d.value === state.domeWeight, 'ec-dome', () => change({ domeWeight: d.value }), el('b', {}, d.label), el('span', { class: 'amt' }, price), d.sub && el('span', { class: 'pg-sub' }, d.sub));
    })));
    if (!g.list.some((d) => d.value === state.domeWeight)) continue;
    const offers = sortOffers(of(state.domeWeight)), have = new Set(offers.filter((i) => i.available).map((i) => i.shop)).size;
    if (offers.length) {
      kids.push(el('details', { class: 'pg-more ec-shops', open: shopsOpen, ontoggle: (e) => { shopsOpen = e.target.open; } },
        el('summary', {}, `${domeName(state.domeWeight)}: in stock at ${have} of ${plural(new Set(offers.map((i) => i.shop)).size, 'shop')}`),
        el('table', { class: 'pg-table' }, el('tbody', {}, offers.map((i) => el('tr', {}, el('td', {}, link(i.url, shopName(i.shop)), ' ', el('span', { class: 't' }, shops[i.shop]?.country)), el('td', { class: 't' }, stock(i)), el('td', {}, `${aud(audOf(i))} for ${i.pack}`)))))));
    }
  }
  const sample = sortOffers(of('astro-sample'))[0];
  if (sample) kids.push(note('Not sure? An Astro sample pack has one strip of each of six weights: ', link(sample.url, `${aud(audOf(sample))} at ${shopName(sample.shop)}`), sample.available ? '.' : ' (sold out).'));
  if (astroOf(state.domeWeight)) {
    kids.push(note(state.system === 'metapulse' ? 'Astro Domes are strips for Topre-style (OEM) housings, which is what MetaPulse housings are, but MetaKeebs doesn\'t list them as tested.' : 'Astro Domes are strips for Topre-style boards. DynaCap says any dome with a flat floor should seat in its housings, but hasn\'t tested these. A reviewer at Keebz N Cables used them in a DynaCap build with lubed springs and silencing rings, since they have less preload than stock domes.', ' Their weights are measured at the tactile peak without a spring.'));
  }
  $('domes').replaceChildren(...kids);
}

// ---------- housings

function renderCounts(r, c, plate) {
  const kids = [head('Housings', c && `${keysOf(c)} keys, so ${keysOf(c)} sliders, domes and springs`)];
  if (!r.board && !r.cfg) {
    kids.push(!c && el('p', {}, `The ${r.name}'s layout isn't known here. Pick its size to count the housings.`),
      el('div', { class: 'pl-chips' }, sizes.map((s) => choice(`size-${s.label}`, r.size === s.label, 'pg-chip', () => change({ size: s.label, counts: null }), s.label))));
  }
  if (c) {
    const bars = c.bars ?? [];
    const set = (key, value) => {
      const cur = state.counts ?? { one: c.one, two: c.two, bars: [...bars], wires: c.wires ? [...c.wires] : undefined };
      if (key === 'bars') {
        cur.bars = Array.from({ length: Math.max(0, Math.min(4, value)) }, (_, i) => cur.bars[i] ?? cur.bars[0] ?? 6.25);
        cur.wires = undefined;
      } else cur[key] = Math.max(0, value);
      change({ counts: cur });
    };
    const count = (key, name, value, help) => el('label', { class: 'ec-count' },
      el('input', { type: 'number', min: '0', max: '200', step: '1', inputmode: 'numeric', value, 'data-pick': `count-${key}`, onchange: (e) => set(key, Number(e.target.value) || 0) }),
      el('span', {}, el('b', {}, name), el('span', { class: 'pg-sub' }, help)));
    kids.push(el('div', { class: 'ec-counts' },
      count('one', plate.integrated ? '1u keys' : '1u housings', c.one, 'keys under 2u, and the middle of each spacebar'),
      count('two', plate.integrated ? '2u keys' : '2u housings', c.two, '2u to 2.75u keys: Backspace, Enter, Shift'),
      count('bars', 'spacebars', bars.length, bars.length ? `a stabiliser pair and ${listed(bars.map((b) => `${b}u`))} wire${bars.length > 1 ? 's' : ''}` : 'stabilised keys of 3u and up')));
    if (state.counts && bars.length) {
      kids.push(el('div', { class: 'pl-line' }, bars.map((b, i) => el('label', { class: 'pl-num' }, bars.length > 1 ? `Spacebar ${i + 1}` : 'Spacebar',
        el('select', { 'data-pick': `bar-${i}`, onchange: (e) => change({ counts: { ...state.counts, bars: bars.with(i, Number(e.target.value)) } }) }, [7, 6.25, 6, 3].map((u) => el('option', { value: u, selected: b === u }, `${u}u`)))))));
    }
    kids.push(note(state.counts ? 'These are your own counts. ' : `Counted from ${c.from}.`, state.counts && el('button', { type: 'button', class: 'pg-link', onclick: () => change({ counts: null }) }, 'Count them again')));
    if (state.system === 'dynacap' && !plate.integrated) kids.push(el('div', { class: 'pl-chips' }, choice('thin', state.thinPlate, 'pg-chip', () => change({ thinPlate: !state.thinPlate }), '1.2 mm plate (adds gaskets)')));
    if (state.system === 'metapulse') {
      kids.push(lab('Sliders for'), el('div', { class: 'pl-chips' }, [['mx', 'MX keycaps, such as GMK'], ['oem', 'Topre keycaps']].map(([id, name]) => choice(`stem-${id}`, state.stem === id, 'pg-chip', () => change({ stem: id }), name))));
      const layout = r.size === '60%' || r.size === '65%' ? '6065' : r.size;
      const bundles = sortOffers(items().filter((i) => i.type === 'bundle' && i.brand === 'metapulse' && i.kind === layout && (!i.stem || i.stem === state.stem) && (!i.weight || i.weight === state.domeWeight)));
      if (bundles.length) kids.push(lab('Or a MetaPulse bundle: housings, sliders, domes, springs, wires and rings'), el('div', { class: 'ec-offers' }, bundles.slice(0, 4).map((o) => offer(o))));
    }
  }
  $('counts').replaceChildren(...kids.filter(Boolean));
}

// ---------- the parts list

function renderParts(r, parts) {
  const got = parts.filter((p) => !p.missing), missing = parts.filter((p) => p.missing).map((p) => p.what), sold = got.filter((p) => p.sold).length;
  const total = got.reduce((sum, p) => sum + (p.aud ?? 0), 0);
  const line = (p) => el('li', {}, el('div', {},
    p.url ? link(p.url, p.name) : el('b', {}, p.name),
    p.detail && el('span', { class: 'pg-sub', title: p.need && `${p.need} needed` }, p.detail, p.sold && el('span', { class: 'sold' }, ' · sold out')),
    p.cut && [el('span', { class: 'pg-sub' }, `a guess for ${sys().plate} mm, cut, tapped and shipped in Australia: type your quote`),
      el('select', { 'aria-label': 'Plate material', 'data-pick': 'material', onchange: (e) => change({ material: e.target.value, plateFab: null }) }, PLATE_MATERIALS.map((m) => el('option', { value: m.id, selected: m === p.cut }, m.label)))]),
  p.cut ? el('label', { class: 'pl-num' }, 'A$', el('input', { type: 'number', min: '0', step: '1', inputmode: 'decimal', value: p.aud, 'aria-label': 'What cutting the plate costs', 'data-pick': 'cut', onchange: (e) => change({ plateFab: Number(e.target.value) || 0 }) })) : el('span', { class: 'amt' }, aud(p.aud)));
  list.content.replaceChildren(el('div', { class: 'pg-in' },
    el('div', {}, el('p', { class: 'pg-lab' }, missing.length ? 'Parts you can buy' : 'Total in Australian dollars'), el('p', { class: 'pl-total' }, aud(total)),
      missing.length ? el('p', { class: 'pg-sub sold' }, `Still missing: ${listed(missing)}`) : el('p', { class: 'pg-sub' }, `${plural(got.length, 'part')}, before shipping`),
      sold > 0 && el('p', { class: 'pg-sub sold' }, `${plural(sold, 'part')} sold out everywhere`)),
    el('ul', { class: 'pl-list ec-list' }, got.map(line)),
    el('div', { class: 'pg-acts' },
      el('button', { type: 'button', role: 'switch', class: 'pg-chip big', 'aria-checked': String(state.auFirst), 'data-pick': 'au', title: 'Buy from Australian shops when they have it in stock', onclick: () => change({ auFirst: !state.auFirst }) }, state.auFirst ? '✓ AU shops first' : 'AU shops first'),
      el('button', { type: 'button', class: 'pg-chip big', onclick: (e) => copy([`${sys().label} EC build: ${r.name}`, ...parts.map((p) => p.line ?? `Missing: ${p.what}`), `Total ${aud(total)} (AUD, before shipping)`].join('\n'), e.currentTarget) }, 'Copy list'))));
  $('footTotal').textContent = aud(total);
  $('footParts').textContent = missing.length ? `${listed(missing)} missing` : `${plural(got.length, 'part')}, before shipping`;
  $('footParts').classList.toggle('sold', missing.length > 0);
}

// ---------- main

function render() {
  if (!data) return;
  const r = resolve(state.pick), plate = plateOf(r), pcb = pcbOf(r), c = countsFor(r);
  redraw(() => {
    for (const b of $('system').children) b.setAttribute('aria-pressed', String(b.dataset.system === state.system));
    renderBoards(r);
    renderTabs(r, plate, pcb, c);
    if (state.tab === 'plate') renderPlate(r, plate);
    if (state.tab === 'pcb') renderPcb(r, pcb);
    if (state.tab === 'domes') renderDomes(c);
    if (state.tab === 'counts') renderCounts(r, c, plate);
    renderParts(r, partsOf(r, c, plate, pcb));
  });
  const fx = data.fx;
  $('costNote').textContent = `Prices from ${new Date(data.checkedAt).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}, as each shop charges Australians. ${state.auFirst ? 'Each part comes from the cheapest Australian shop that has it in stock, else the cheapest shop anywhere.' : 'Each part comes from the cheapest shop that has it in stock.'} Shipping isn't included, nor any GST an overseas shop adds.${fx?.date ? ` Converted at the rates of ${fx.date} (${fx.source}).` : ''}`;
}

async function main() {
  list = panel($('side'), 'Parts list');
  list.sheet.classList.add('plain');
  $('openList').addEventListener('click', () => list.open());
  wireSearch();
  for (const b of $('system').children) b.addEventListener('click', () => { state.system = b.dataset.system; fitDomes(); change({ plateChoice: null, pcbChoice: null, plateFab: null }); });
  for (const id of TABS) $(`tab-${id}`).addEventListener('click', () => change({ tab: id }));
  $('tabs').addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    change({ tab: TABS[(TABS.indexOf(state.tab) + step + TABS.length) % TABS.length] });
    $(`tab-${state.tab}`).focus();
  });
  try {
    data = await (await fetch(DATA_URL, { cache: 'no-cache' })).json();
  } catch {
    $('domes').hidden = false;
    $('domes').textContent = 'The shops\' prices couldn\'t be loaded. Reload the page to try again.';
    return;
  }
  shops = Object.fromEntries((data.shops ?? []).map((s) => [s.id, s]));
  try {
    const gb = await (await fetch(GB_URL, { cache: 'no-cache' })).json();
    const seen = new Set();
    gbBoards = gb.items.filter((i) => i.category === 'keyboards').filter((i) => !seen.has(norm(i.name)) && seen.add(norm(i.name)));
  } catch { /* tracker not available */ }
  buildIndex();
  fitDomes();
  render();
}

main().finally(() => document.querySelector('.filling')?.classList.remove('filling'));
