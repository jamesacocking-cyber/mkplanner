// Build planner: pick a keyboard from a live or upcoming group buy (case, plate, PCB), an in-stock tactile
// switch and stabilisers, and get a parts checklist with quantities and a total in AUD.
// Builds are kept in localStorage.
import { stabs, sizes, extraPresets } from '../data/planner/parts.js';
import { forces, tiersFor } from './weights.js';
import { DATA_URL, groupSwitches, toAud } from './switch-groups.js';
import * as gbLib from './groupbuys-lib.js';

const { statusNow, toAUD: gbToAud, isOceania } = gbLib;
// Live and upcoming group buys only: no pre-orders, extras, in-stock listings or interest checks (James, 2026-12-21). Uses the
// tracker's own rule when it has one.
const isGroupBuy = (i) => (gbLib.onTracker ? gbLib.onTracker(i) : true) && !/pre-?order|extras|in stock|\bic\b/i.test(i.kind ?? '');

const $ = (id) => document.getElementById(id);
const STORE = 'mkplanner-builds';
const GB_URL = 'data/groupbuys/groupbuys.json';
const PRICES_URL = 'data/planner/board-prices.json';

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

// ---------- reference data

let swFx = null; // switch tracker rates: { rates: { USD, SGD, AUD } }
let gbFx = null; // group buy tracker rates: { perAUD: { USD, EUR, ... } }
let switches = []; // in-stock tactiles, heaviest bottom-out first
let boards = []; // keyboards in a live or upcoming group buy (never pre-orders)
let gbLoaded = false;
let checkedPrices = {}; // data/planner/board-prices.json: hand-checked complete kit prices

const stabById = Object.fromEntries(stabs.map((s) => [s.id, s]));
const usdAud = (amt) => toAud(amt, 'USD', swFx) ?? gbToAud(amt, 'USD', gbFx);
const stabAud = (st, amt) => (st.cur === 'AUD' ? amt : toAud(amt, st.cur, swFx) ?? gbToAud(amt, st.cur, gbFx));
const aud = (n) => (n == null ? '–' : `A$${n.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const num = (v) => (v === '' || v == null ? null : Number(v));
const fmtDay = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });

// The priced parts of a group buy: the tracker's `parts` (kit, plate and PCB rows from the GB
// post and from each shop, Oceania shops first) when it has them, else its kit rows sorted by
// name. A row with inKit is a plate or PCB choice inside a kit, priced as the extra over the
// kit's cheapest option. available: false means sold out.
const PART_TYPES = [['kit', 'Case'], ['plate', 'Plate'], ['pcb', 'PCB']];
function partsOf(gb) {
  const rows = gb.parts?.length ? gb.parts : (gb.kits ?? []).map((k) => ({
    ...k, type: /plate/i.test(k.name) ? 'plate' : /\bpcb\b/i.test(k.name) ? 'pcb' : 'kit',
  }));
  const out = rows.map((r, i) => ({ ...r, i })).filter((r) => r.price != null).map((r) => ({
    i: r.i, type: PART_TYPES.some(([t]) => t === r.type) ? r.type : 'other',
    name: r.name === 'From' ? 'Kit (lowest price on the group buy post)' : r.name.replace(/\u00a0/g, ' '),
    price: r.price, currency: r.currency ?? 'USD', aud: gbToAud(r.price, r.currency ?? 'USD', gbFx),
    shop: r.shop ?? null, region: r.region ?? null, url: r.url ?? null, inKit: !!r.inKit, soldOut: r.available === false,
  }));
  // A kit listed at under half what other shops charge for the same board is almost always a
  // part of it (Swagkeys sells the Ko-Onibi's top case alone at US$92), so leave it out.
  const others = [...out.filter((p) => p.type === 'kit').map((p) => p.aud),
    ...(gb.listings ?? []).map((l) => gbToAud(l.price, l.currency, gbFx))].filter((a) => a != null).sort((a, b) => a - b);
  const median = others.length >= 3 ? others[Math.floor(others.length / 2)] : null;
  return out.filter((p) => !(p.type === 'kit' && median && p.aud != null && p.aud < median * 0.5));
}
// Default choice: the first in-stock shop listing (Oceania shops come first), else the GB post's price.
const defaultPart = (opts) => opts.find((o) => o.shop && !o.soldOut) ?? opts.find((o) => !o.soldOut) ?? opts[0];
const whereOf = (p) => (p.shop ? `${p.shop}${p.region ? ` (${p.region})` : ''}` : 'group buy post');

function sizeOf(gb) {
  const text = `${gb?.layout ?? ''} ${gb?.size ?? ''} ${gb?.name ?? ''} ${gb?.note ?? ''} ${gb?.title ?? ''}`;
  return sizes.find((s) => s.match.test(text)) ?? null;
}

// ---------- AUD price inputs

function audField(obj, key, onInput, label) {
  const amt = el('input', { type: 'number', min: '0', step: '0.01', inputmode: 'decimal', 'aria-label': label, value: obj[key] ?? '' });
  amt.addEventListener('input', () => { obj[key] = num(amt.value); onInput(); });
  return el('span', { class: 'money' }, el('span', { class: 'cur' }, 'A$'), amt);
}

// ---------- builds

const uid = () => Math.random().toString(36).slice(2, 10);

function newBuild() {
  return {
    v: 2, id: uid(), name: 'New build',
    gb: { id: null, name: '', pick: {}, manual: {} },
    keys: null, spares: 5, twoU: null,
    sw: { id: null, name: '', amt: null, pack: 10 },
    stab: { id: stabs[0].id, amt: null, name: '' },
    extras: [], got: {},
  };
}

// Builds from the first planner (owned boards, keycaps, US$ prices) keep their name, spares
// and extras; everything else starts again.
function migrate(b) {
  if (b?.v === 2) return b;
  const n = newBuild();
  n.id = b?.id ?? n.id;
  n.name = b?.name ?? n.name;
  n.spares = b?.spares ?? n.spares;
  n.extras = (b?.extras ?? []).map((x) => ({ key: x.key ?? uid(), name: x.name, amt: x.amt == null ? null : x.cur === 'USD' ? Math.round(usdAud(x.amt) * 100) / 100 : x.amt }));
  return n;
}

let store = { current: null, builds: [] };
function load() {
  try { store = JSON.parse(localStorage.getItem(STORE)) ?? store; } catch { /* first visit or storage blocked */ }
  if (!Array.isArray(store.builds)) store = { current: null, builds: [] };
  store.builds = store.builds.map(migrate);
  const shared = location.hash.match(/^#b=(.+)$/)?.[1];
  if (shared) {
    try {
      const b = migrate(JSON.parse(decodeURIComponent(escape(atob(shared.replace(/-/g, '+').replace(/_/g, '/'))))));
      b.id = uid();
      b.name = `${b.name} (shared)`;
      store.builds.push(b);
      store.current = b.id;
    } catch { /* bad link: ignore */ }
    history.replaceState(null, '', location.pathname + location.search);
  }
  // "Plan this build" on the group buy tracker links here with ?board=<its id>: open the build that has
  // that board, else give it to a build with no board yet, else start one for it
  const wanted = boards.find((x) => x.id === new URLSearchParams(location.search).get('board'));
  if (wanted) {
    let b = store.builds.find((x) => x.gb.id === wanted.id) ?? store.builds.find((x) => !x.gb.id);
    if (!b) { b = newBuild(); store.builds.push(b); }
    if (b.gb.id !== wanted.id) setBoard(b, wanted.id);
    store.current = b.id;
    save();
    history.replaceState(null, '', location.pathname);
  }
  if (!store.builds.length) { const b = newBuild(); store.builds.push(b); store.current = b.id; }
  if (!store.builds.some((b) => b.id === store.current)) store.current = store.builds[0].id;
}
function save() { try { localStorage.setItem(STORE, JSON.stringify(store)); } catch { /* storage unavailable */ } }
const cur = () => store.builds.find((b) => b.id === store.current);
const boardOf = (b) => boards.find((x) => x.id === b.gb.id) ?? null;
// Another board clears what was picked for the last one; the build takes its name unless it has its own.
function setBoard(b, id) {
  const board = boards.find((x) => x.id === id);
  const wasDefault = !b.name || b.name === 'New build' || (b.gb.name && b.name === `${b.gb.name} build`);
  b.gb = { id, name: board?.name ?? '', pick: {}, manual: {} };
  b.keys = null; b.twoU = null;
  if (board && wasDefault) b.name = `${board.name} build`;
}

// The build's board size, key count and 2u stabiliser count (typed values win).
function needs(b) {
  const board = boardOf(b);
  const size = sizeOf(board ?? { name: b.gb.name });
  return {
    size,
    keys: b.keys ?? size?.keys ?? null,
    twoU: b.twoU ?? size?.twoU ?? 4,
  };
}

// ---------- line items (all AUD)

function lines(b) {
  const out = [];
  const board = boardOf(b);
  const n = needs(b);

  const sheet = board ? checkedPrices[board.id] : null;
  if (board && sheet) {
    const k = sheet.kit;
    const kitAud = gbToAud(k.price, k.currency, gbFx);
    // another shop can be cheaper: its page doesn't price every choice, its kit still needs parts, or exchange rates moved
    const beaten = (sheet.alsoAt ?? []).map((a) => gbToAud(a.price, a.currency, gbFx)).some((x) => x != null && x < kitAud);
    out.push({
      key: 'gb:kit', part: 'Kit', name: `${board.name}${sheet.prebuilt ? ' (built keyboard)' : ' kit'}`, url: k.url,
      detail: [`${beaten ? '' : 'cheapest '}${(sheet.choices ?? []).some((c) => c.required && !c.included) ? 'kit' : 'complete kit'}, from ${k.shop}`, k.currency === 'AUD' ? null : `${k.currency} ${k.price}`,
        `includes ${k.includes.join(', ')}`,
        ...(sheet.choices ?? []).filter((c) => c.included).map((c) => `${c.label}: ${(c.options[b.gb.pick[c.type] ?? 0] ?? c.options[0]).name}`), `price checked ${fmtDay(sheet.checked)}`].filter(Boolean).join('; '),
      aud: kitAud,
    });
    for (const c of sheet.choices ?? []) {
      const pick = c.options[b.gb.pick[c.type] ?? 0] ?? c.options[0];
      if (c.included) {
        // chosen at checkout: only a dearer option than the kit's cheapest adds a line
        if (!(pick.price > 0)) continue;
        out.push({
          key: `gb:${c.type}`, part: c.label, name: `${board.name} ${c.label}: ${pick.name}`, url: k.url,
          detail: 'extra over the kit\'s cheapest choice', aud: gbToAud(pick.price, pick.currency ?? k.currency, gbFx),
        });
        continue;
      }
      const typed = b.gb.manual[c.type];
      const price = pick.price != null ? gbToAud(pick.price, pick.currency ?? k.currency, gbFx) : typed ?? null;
      out.push({
        key: `gb:${c.type}`, part: c.label, name: `${board.name} ${c.label}: ${pick.name}`, url: k.url,
        detail: [c.required ? 'required, not in the kit' : 'optional', price == null ? "the shop doesn't publish this price yet" : pick.price == null ? 'price typed in' : null].filter(Boolean).join('; '),
        aud: price, missing: price == null,
      });
    }
  } else if (board) {
    const parts = partsOf(board);
    for (const [type, label] of PART_TYPES) {
      const opts = parts.filter((p) => p.type === type);
      const pick = b.gb.pick[type];
      if (opts.length) {
        if (pick === 'none') continue;
        const p = opts.find((o) => o.i === pick) ?? defaultPart(opts);
        const base = type === 'kit' ? board.name : `${board.name} ${p.name}`;
        out.push({
          key: `gb:${type}`, part: label, url: p.url ?? board.url,
          name: type === 'kit' && !/^Kit \(/.test(p.name) ? (p.name.toLowerCase().includes(board.name.toLowerCase()) ? p.name : `${board.name} ${p.name}`) : base,
          detail: [p.inKit ? 'option inside the kit, extra over its cheapest choice' : null, `from ${whereOf(p)}`,
            p.currency === 'AUD' ? null : `${p.currency} ${p.price}`, p.soldOut ? 'sold out' : null,
            board.upcoming ? (board.start ? `group buy opens ${fmtDay(board.start)}` : 'group buy upcoming') : board.closes ? `group buy ends ${fmtDay(board.closes)}` : null].filter(Boolean).join(', '),
          aud: p.aud, missing: p.soldOut, unchecked: type === 'kit',
        });
      } else {
        const m = b.gb.manual[type];
        if (m === 0) continue;
        out.push({
          key: `gb:${type}`, part: label, name: type === 'kit' ? board.name : `${board.name} ${type === 'pcb' ? label : label.toLowerCase()}`, url: board.url,
          detail: m != null ? 'price typed in' : 'price not on the group buy page yet', aud: m ?? null, missing: m == null,
        });
      }
    }
  } else if (b.gb.id === 'custom') {
    for (const [type, label] of PART_TYPES) {
      const m = b.gb.manual[type];
      if (m === 0) continue;
      out.push({ key: `gb:${type}`, part: label, name: `${b.gb.name || 'Board'}${type === 'kit' ? '' : ` ${type === 'pcb' ? label : label.toLowerCase()}`}`, detail: m != null ? '' : 'price not set', aud: m ?? null, missing: m == null });
    }
  } else {
    out.push({
      key: 'gb:none', part: 'Board', name: b.gb.id ? `${b.gb.name || 'That board'}'s group buy has closed` : 'No board chosen',
      detail: 'pick a board in a live or upcoming group buy', aud: null, missing: true,
    });
  }

  if (sheet?.prebuilt) {
    for (const x of b.extras) out.push({ key: `extra:${x.key}`, part: 'Extra', name: x.name || 'Extra', detail: x.amt != null ? '' : 'price not set', aud: x.amt });
    return out;
  }
  const keys = n.keys ?? 0;
  const need = keys + Math.max(0, b.spares | 0);
  const forKeys = n.keys ? `for ${keys} keys + ${need - keys} spares` : 'enter the key count';
  if (b.sw.id === 'custom') {
    const pack = Math.max(1, b.sw.pack | 0 || 1);
    const packs = Math.ceil(need / pack);
    out.push({
      key: 'switches', part: 'Switches', name: b.sw.name || 'Switches',
      detail: `${packs} × ${pack}-pack${b.sw.amt != null ? ` at ${aud(b.sw.amt)}` : ''} ${forKeys}`,
      aud: b.sw.amt != null ? b.sw.amt * packs : null, missing: b.sw.amt == null,
    });
  } else {
    const s = switches.find((x) => x.id === b.sw.id);
    if (s) {
      const packs = s.pack ? Math.ceil(need / s.pack) : null;
      out.push({
        key: 'switches', part: 'Switches', name: s.name, url: s.url,
        detail: packs != null ? `${packs} × ${s.pack}-pack at ${aud(s.packAud)} from ${s.shop} ${forKeys}`
          : `${aud(s.packAud)} a pack at ${s.shop}, which doesn't say how many switches that is`,
        aud: packs != null ? s.packAud * packs : null, missing: packs == null,
      });
    } else {
      out.push({ key: 'switches', part: 'Switches', name: b.sw.id ? 'That switch is out of stock everywhere' : 'No switch chosen', detail: 'pick an in-stock switch', aud: null, missing: true });
    }
  }

  const st = stabById[b.stab.id];
  const sizesText = `${n.twoU} × 2u and a spacebar`;
  if (st) {
    let usd, buy;
    if (st.each) {
      usd = n.twoU * st.each.amt + (st.each.spacebar ?? st.each.amt); buy = `${n.twoU + 1} stabilisers`;
    } else if (st.extra2u) {
      const extra = Math.max(0, Math.ceil((n.twoU - st.set.twoU) / st.extra2u.twoU));
      usd = st.set.amt + extra * st.extra2u.amt;
      buy = `1 ${st.set.label.split(' (')[0]}${extra ? ` + ${extra} × ${st.extra2u.label.split(' (')[0]}` : ''}`;
    } else {
      const sets = Math.max(1, Math.ceil(n.twoU / st.set.twoU));
      usd = sets * st.set.amt; buy = `${sets} × ${st.set.label.split(' (')[0]}`;
    }
    out.push({ key: 'stabs', part: 'Stabilisers', name: st.name, url: st.url, detail: [`${buy} for ${sizesText}`, st.shop ? `from ${st.shop}` : null, st.soldOut ? 'sold out when checked' : null].filter(Boolean).join('; '), aud: Math.round(stabAud(st, usd) * 100) / 100 });
  } else {
    out.push({ key: 'stabs', part: 'Stabilisers', name: b.stab.name || 'Stabilisers', detail: `for ${sizesText}`, aud: b.stab.amt, missing: b.stab.amt == null });
  }

  for (const x of b.extras) {
    out.push({ key: `extra:${x.key}`, part: 'Extra', name: x.name || 'Extra', detail: x.amt != null ? '' : 'price not set', aud: x.amt });
  }
  return out;
}

// ---------- rendering: controls (rebuilt when the structure changes)

function renderBuilds() {
  $('build').replaceChildren(...store.builds.map((b) => el('option', { value: b.id, selected: b.id === store.current }, b.name || 'Untitled build')));
  $('buildName').value = cur().name;
  $('delBuild').disabled = store.builds.length < 2;
}

function renderBoard(b) {
  const board = boardOf(b);
  const closed = b.gb.id && b.gb.id !== 'custom' && !board;
  $('gb').replaceChildren(
    el('option', { value: '', selected: !board && b.gb.id !== 'custom', disabled: true },
      closed ? `${b.gb.name || 'That board'}: group buy closed, pick another` : boards.length ? 'Choose a board in a live or upcoming group buy…' : 'No keyboard group buys are live or upcoming right now'),
    ...boards.map((x) => el('option', { value: x.id, selected: x === board },
      [x.name, sizeOf(x)?.label, x.upcoming ? (x.start ? `opens ${fmtDay(x.start)}` : 'upcoming') : x.closes ? `ends ${fmtDay(x.closes)}` : null].filter(Boolean).join(' · '))),
    el('option', { value: 'custom', selected: b.gb.id === 'custom' }, 'Other board (enter prices)'));
  $('gbNote').textContent = !gbLoaded
    ? 'The group buy list could not be loaded, so only "Other board" is available.'
    : `${boards.filter((x) => !x.upcoming).length} keyboard group buy${boards.filter((x) => !x.upcoming).length === 1 ? ' is' : 's are'} live and ${boards.filter((x) => x.upcoming).length} upcoming.`;

  const card = $('gbCard');
  card.replaceChildren();
  if (board) {
    const oce = (board.vendors ?? []).filter(isOceania).map((v) => v.name);
    card.append(...[
      board.image ? el('img', { src: board.image, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onerror: (e) => e.target.remove() }) : null,
      el('div', {},
        el('strong', {}, board.name),
        el('div', { class: 'bmeta' }, [
          board.note, sizeOf(board)?.label,
          board.upcoming ? (board.start ? `Group buy opens ${fmtDay(board.start)}${board.closes ? `, ends ${fmtDay(board.closes)}` : ''}` : 'Group buy upcoming') : board.start && board.closes ? `Group buy ${fmtDay(board.start)} to ${fmtDay(board.closes)}` : board.closes ? `Group buy ends ${fmtDay(board.closes)}` : board.start ? `Group buy opened ${fmtDay(board.start)}` : 'Group buy live',
          oce.length ? `Oceania: ${oce.join(', ')}` : null,
        ].filter(Boolean).join(' · ')),
        el('div', { class: 'bmeta' }, el('a', { href: board.url, target: '_blank', rel: 'noopener' }, 'Group buy page')))].filter(Boolean));
  }

  const box = $('gbParts');
  box.replaceChildren();
  if (b.gb.id === 'custom') {
    box.append(el('div', { class: 'row' }, el('input', {
      type: 'text', placeholder: 'Board name', 'aria-label': 'Board name', value: b.gb.name,
      oninput: (e) => { b.gb.name = e.target.value; update(); },
    })));
  }
  if (!board && b.gb.id !== 'custom') return;
  const sheet = board ? checkedPrices[board.id] : null;
  if (sheet) {
    const k = sheet.kit;
    box.append(el('div', { class: 'checked' },
      el('div', {}, el('strong', {}, `${(sheet.choices ?? []).some((c) => c.required && !c.included) ? 'Kit, without the parts below' : 'Complete kit'}: ${aud(gbToAud(k.price, k.currency, gbFx))}`), ` from `,
        el('a', { href: k.url, target: '_blank', rel: 'noopener' }, k.shop),
        k.currency === 'AUD' ? '' : ` (${k.currency} ${k.price})`, `, checked ${fmtDay(sheet.checked)}.`),
      el('div', { class: 'bmeta' }, `Includes: ${k.includes.join(', ')}.`),
      ...(sheet.alsoAt ?? []).map((a) => el('div', { class: 'bmeta' }, `Also at `, el('a', { href: a.url, target: '_blank', rel: 'noopener' }, `${a.shop}${a.region ? ` (${a.region})` : ''}`), ` for ${aud(gbToAud(a.price, a.currency, gbFx))}.`)),
      sheet.prebuilt ? el('div', { class: 'bmeta' }, 'A built keyboard: switches and stabilisers are left out of the checklist.') : null,
      sheet.notes ? el('div', { class: 'bmeta' }, sheet.notes) : null));
    for (const c of sheet.choices ?? []) {
      const group = el('fieldset', { class: 'opt' }, el('legend', {}, `${c.label}${c.required ? (c.included ? ' (choose one, in the kit price)' : ' (required, bought separately)') : ' (optional)'}`));
      const pick = b.gb.pick[c.type] ?? 0;
      c.options.forEach((o, i) => {
        const price = o.price == null ? null : gbToAud(o.price, o.currency ?? k.currency, gbFx);
        group.append(el('label', { class: 'check' },
          el('input', { type: 'radio', name: `pick-${c.type}`, checked: pick === i, onchange: () => { b.gb.pick[c.type] = i; update(); } }),
          el('span', { class: 'oname' }, o.name),
          el('span', { class: 'price' }, c.included ? (price ? `+${aud(price)}` : 'included') : price != null ? aud(price) : 'price not published')));
      });
      if (!c.included && c.options.some((o) => o.price == null)) {
        group.append(el('div', { class: 'row' }, audField(b.gb.manual, c.type, update, `${c.label} price`),
          el('span', { class: 'bmeta' }, `Type the ${c.label.toLowerCase()} price from the shop if you have it.`)));
      }
      box.append(group);
    }
    return;
  }
  if (board) {
    box.append(el('p', { class: 'unchecked' }, 'Price not checked yet: a shop\'s listed price can leave out a weight, plate or PCB you have to buy. Check the group buy page before trusting the total.'));
  }
  const parts = board ? partsOf(board) : [];
  for (const [type, label] of PART_TYPES) {
    const opts = parts.filter((p) => p.type === type);
    const group = el('fieldset', { class: 'opt' }, el('legend', {}, label));
    if (opts.length) {
      const name = `pick-${type}`;
      const pick = b.gb.pick[type] ?? defaultPart(opts).i;
      const choose = (v) => { b.gb.pick[type] = v; update(); };
      for (const p of opts) {
        group.append(el('label', { class: `check${p.soldOut ? ' soldout' : ''}` },
          el('input', { type: 'radio', name, checked: pick === p.i, disabled: p.soldOut && pick !== p.i, onchange: () => choose(p.i) }),
          el('span', { class: 'oname' }, p.name, el('span', { class: 'bmeta' }, ` ${whereOf(p)}${p.inKit ? ', option in the kit' : ''}${p.soldOut ? ', sold out' : ''}`)),
          el('span', { class: 'price' }, p.inKit ? `+${aud(p.aud)}` : aud(p.aud))));
      }
      group.append(el('label', { class: 'check' },
        el('input', { type: 'radio', name, checked: pick === 'none', onchange: () => choose('none') }),
        el('span', { class: 'bmeta' }, type === 'kit' ? 'Not buying the case' : `No ${type === 'pcb' ? label : label.toLowerCase()}`)));
    } else {
      group.append(el('div', { class: 'row' },
        audField(b.gb.manual, type, update, `${label} price`),
        el('span', { class: 'bmeta' }, board ? 'Not listed on the group buy page: type it in, or 0 to leave it out.' : 'Type 0 to leave it out.')));
    }
    box.append(group);
  }
}

const maxForce = (s) => Math.max(0, ...forces(s.specs?.bottomOutForce));

function renderSwitch(b) {
  const sel = $('switch');
  const opts = [el('option', { value: '', selected: !switches.some((s) => s.id === b.sw.id) && b.sw.id !== 'custom', disabled: true },
    switches.length ? `Choose one of ${switches.length} in-stock tactiles (heaviest first)…` : 'Switch list not loaded: enter your own')];
  // grouped by weight tier, heaviest tier first
  let group = null;
  let tier = null;
  for (const s of switches) {
    const t = s.tier?.label ?? 'Bottom-out force unknown';
    if (t !== tier) { tier = t; group = el('optgroup', { label: t }); opts.push(group); }
    group.append(el('option', { value: s.id, selected: s.id === b.sw.id },
      `${s.force ? `${s.force} g · ` : ''}${s.name} · ${s.pack ? `${aud(s.packAud / s.pack)} each` : `${aud(s.packAud)} a pack`} at ${s.shop}`));
  }
  opts.push(el('option', { value: 'custom', selected: b.sw.id === 'custom' }, 'Other switch (enter name and price)'));
  sel.replaceChildren(...opts);

  const n = needs(b);
  $('keys').value = n.keys ?? '';
  $('keys').placeholder = '?';
  $('spares').value = b.spares;

  const box = $('switchCustom');
  box.hidden = b.sw.id !== 'custom';
  box.replaceChildren();
  if (b.sw.id === 'custom') {
    box.append(
      el('input', { type: 'text', placeholder: 'Switch name', 'aria-label': 'Switch name', value: b.sw.name, oninput: (e) => { b.sw.name = e.target.value; update(); } }),
      el('span', { class: 'lab' }, 'Price per pack'), audField(b.sw, 'amt', update, 'Price per pack'),
      el('label', { class: 'inline' }, 'Pack of', el('input', { type: 'number', min: '1', step: '1', inputmode: 'numeric', value: b.sw.pack, oninput: (e) => { b.sw.pack = num(e.target.value) ?? 1; update(); } })));
  }
  const s = switches.find((x) => x.id === b.sw.id);
  $('switchHint').replaceChildren(
    ...(s ? [
      [s.specs?.bottomOutForce && `Bottom-out ${s.specs.bottomOutForce}`, s.specs?.totalTravel && `${s.specs.totalTravel} travel`,
        s.specs?.stem && `${s.specs.stem} stem`, s.specs?.spring && `${s.specs.spring.replace(/\s*spring$/i, '')} spring`,
        s.rating && `${s.rating.value.toFixed(1)}★ from ${s.rating.count} review${s.rating.count === 1 ? '' : 's'}`].filter(Boolean).join(' · ') + '. ',
      el('a', { href: s.url, target: '_blank', rel: 'noopener' }, `${s.shop} listing`), ' · ',
      el('a', { href: 'switches.html' }, 'compare in the tracker'), '. ',
    ] : []),
    n.size && b.keys == null ? `Keys assumed from the board's size (${n.size.label}); type the real count if it differs.` : '');
}

function renderStab(b) {
  const n = needs(b);
  $('stab').replaceChildren(
    ...stabs.map((s) => el('option', { value: s.id, selected: s.id === b.stab.id }, s.name)),
    el('option', { value: 'custom', selected: !stabById[b.stab.id] }, 'Other stabilisers (enter price)'));
  $('twoU').value = n.twoU;
  const box = $('stabCustom');
  box.hidden = !!stabById[b.stab.id];
  box.replaceChildren();
  if (!stabById[b.stab.id]) {
    box.append(
      el('input', { type: 'text', placeholder: 'Stabiliser name', 'aria-label': 'Stabiliser name', value: b.stab.name, oninput: (e) => { b.stab.name = e.target.value; update(); } }),
      el('span', { class: 'lab' }, 'Total'), audField(b.stab, 'amt', update, 'Stabiliser price'));
  }
  const st = stabById[b.stab.id];
  $('stabHint').replaceChildren(...(st ? [el('a', { href: st.url, target: '_blank', rel: 'noopener' }, `${st.name}: ${
    st.each ? `${aud(stabAud(st, st.each.amt))} ${st.each.label}` : `${aud(stabAud(st, st.set.amt))} a ${st.set.label}${st.extra2u ? `, ${aud(stabAud(st, st.extra2u.amt))} a ${st.extra2u.label}` : ''}`}`), st.shop ? ` at ${st.shop}.` : '.', ...(st.stock ? [' ', st.stock] : [])] : []));
}

function renderExtras(b) {
  $('extras').replaceChildren(...b.extras.map((x) => el('div', { class: 'extra' },
    el('input', { type: 'text', 'aria-label': 'Item', placeholder: 'Item', value: x.name, oninput: (e) => { x.name = e.target.value; update(); } }),
    audField(x, 'amt', update, `${x.name || 'Item'} price`),
    el('button', { class: 'x', type: 'button', 'aria-label': `Remove ${x.name || 'item'}`, onclick: () => { b.extras = b.extras.filter((y) => y !== x); renderAll(); } }, '×'))));
  const add = (name) => { b.extras.push({ key: uid(), name, amt: null }); renderAll(); };
  $('extraAdds').replaceChildren(
    ...extraPresets.map((p) => el('button', { class: 'btn', type: 'button', onclick: () => add(p) }, `+ ${p}`)),
    el('button', { class: 'btn', type: 'button', onclick: () => add('') }, '+ Other'));
}

// ---------- rendering: checklist and totals (on every change)

function renderSummary(b) {
  const ls = lines(b);
  const live = new Set(ls.map((l) => l.key));
  for (const k of Object.keys(b.got)) if (!live.has(k)) delete b.got[k];

  $('checklist').replaceChildren(...ls.map((l) => el('li', { class: `${b.got[l.key] ? 'got' : ''}${l.missing ? ' missing' : ''}` },
    el('input', {
      type: 'checkbox', checked: !!b.got[l.key], 'aria-label': `Got ${l.name}`,
      onchange: (e) => { b.got[l.key] = e.target.checked; update(); },
    }),
    el('div', { class: 'what' },
      el('span', { class: 'kind' }, l.part),
      l.url ? el('a', { href: l.url, target: '_blank', rel: 'noopener' }, l.name) : el('span', {}, l.name),
      l.detail ? el('span', { class: 'detail' }, l.detail) : null),
    el('span', { class: 'amt' }, aud(l.aud)))));

  const total = ls.reduce((s, l) => s + (l.aud ?? 0), 0);
  const bought = ls.filter((l) => b.got[l.key]).reduce((s, l) => s + (l.aud ?? 0), 0);
  const unpriced = ls.filter((l) => l.aud == null).length;
  const unchecked = ls.some((l) => l.unchecked);
  $('totals').replaceChildren(
    el('dt', {}, 'Total'), el('dd', { class: 'big' }, aud(total)),
    el('dt', {}, 'Bought so far'), el('dd', {}, aud(bought)),
    el('dt', {}, 'Left to buy'), el('dd', {}, aud(total - bought)),
    ...(unpriced ? [el('dd', { class: 'warn' }, `${unpriced} item${unpriced > 1 ? 's have' : ' has'} no price yet, so the total is too low.`)] : []),
    ...(unchecked ? [el('dd', { class: 'warn' }, "This board's kit price hasn't been checked, and may leave out required parts.")] : []));
}

function update() {
  save();
  renderSummary(cur());
}

function renderAll() {
  const b = cur();
  renderBuilds();
  renderBoard(b);
  renderSwitch(b);
  renderStab(b);
  renderExtras(b);
  update();
}

// ---------- static controls

function flash(msg) {
  $('flash').textContent = msg;
  clearTimeout(flash.t);
  flash.t = setTimeout(() => { $('flash').textContent = ''; }, 2500);
}

async function copy(text, msg) {
  try { await navigator.clipboard.writeText(text); flash(msg); } catch { prompt('Copy this:', text); }
}

function wire() {
  $('build').addEventListener('change', (e) => { store.current = e.target.value; renderAll(); });
  $('buildName').addEventListener('input', (e) => {
    cur().name = e.target.value;
    $('build').selectedOptions[0].textContent = e.target.value || 'Untitled build';
    save();
  });
  $('newBuild').addEventListener('click', () => { const b = newBuild(); store.builds.push(b); store.current = b.id; renderAll(); $('buildName').select(); });
  $('dupBuild').addEventListener('click', () => {
    const b = { ...structuredClone(cur()), id: uid() };
    b.name = `${b.name} copy`;
    store.builds.push(b); store.current = b.id; renderAll();
  });
  $('delBuild').addEventListener('click', () => {
    if (store.builds.length < 2 || !confirm(`Delete “${cur().name}”?`)) return;
    store.builds = store.builds.filter((b) => b.id !== store.current);
    store.current = store.builds[0].id; renderAll();
  });
  $('share').addEventListener('click', () => {
    const data = btoa(unescape(encodeURIComponent(JSON.stringify(cur())))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    copy(`${location.origin}${location.pathname}#b=${data}`, 'Link copied');
  });
  $('gb').addEventListener('change', (e) => { setBoard(cur(), e.target.value); renderAll(); });
  $('switch').addEventListener('change', (e) => { const b = cur(); b.sw.id = e.target.value; renderSwitch(b); update(); });
  $('keys').addEventListener('input', (e) => { cur().keys = num(e.target.value); update(); });
  $('spares').addEventListener('input', (e) => { cur().spares = Math.max(0, num(e.target.value) ?? 0); update(); });
  $('twoU').addEventListener('input', (e) => { cur().twoU = num(e.target.value); update(); });
  $('stab').addEventListener('change', (e) => { cur().stab.id = e.target.value; renderStab(cur()); update(); });

  $('copyList').addEventListener('click', () => {
    const b = cur();
    const ls = lines(b);
    const total = ls.reduce((s, l) => s + (l.aud ?? 0), 0);
    const text = [b.name, ...ls.map((l) => `${b.got[l.key] ? '☑' : '☐'} ${l.part}: ${l.name}${l.detail ? ` (${l.detail})` : ''} ${aud(l.aud)}`), `Total ${aud(total)}`].join('\n');
    copy(text, 'Checklist copied');
  });
}

async function getJson(url) {
  try {
    const res = await fetch(url, { cache: 'no-cache' });
    return res.ok ? await res.json() : null;
  } catch { return null; }
}

async function main() {
  const [swData, gbData, prices] = await Promise.all([getJson(DATA_URL), getJson(GB_URL), getJson(PRICES_URL)]);
  checkedPrices = prices ?? {};
  if (swData) {
    swFx = swData.fx;
    const shopNames = Object.fromEntries(Object.entries(swData.shops ?? {}).map(([k, v]) => [k, v.name]));
    switches = groupSwitches(swData)
      .filter((g) => g.available && g.cheapest?.available)
      .map((g) => {
        const force = maxForce(g) || null;
        return {
          id: g.id, name: g.name, specs: g.specs, rating: g.rating, url: g.cheapest.url, force,
          tier: force ? tiersFor({ bottomOutForce: `${force}g` })[0] : null,
          pack: g.cheapest.pack, packAud: toAud(g.cheapest.price, g.cheapest.currency, swData.fx),
          shop: shopNames[g.cheapest.shop] ?? g.cheapest.shop,
        };
      })
      .filter((s) => s.packAud != null)
      .sort((a, b) => (b.force ?? -1) - (a.force ?? -1) || a.name.localeCompare(b.name));
  }
  if (gbData) {
    gbLoaded = true;
    gbFx = gbData.fx;
    boards = (gbData.items ?? [])
      .filter((i) => i.category === 'keyboards' && isGroupBuy(i) && ['live', 'upcoming'].includes(statusNow(i)))
      // closes: the day it closes in Sydney, as the tracker estimates it
      .map((i) => ({ ...i, upcoming: statusNow(i) === 'upcoming', closes: gbLib.closesOn?.(i) ?? i.end }))
      // live first (closing soonest first), then upcoming (opening soonest first)
      .sort((a, b) => Number(a.upcoming) - Number(b.upcoming) || (a.upcoming ? (a.start ?? '9999').localeCompare(b.start ?? '9999') : (a.closes ?? '9999').localeCompare(b.closes ?? '9999')) || a.name.localeCompare(b.name));
  }
  load();
  const rate = swFx?.rates?.USD ?? (gbFx?.perAUD?.USD ? 1 / gbFx.perAUD.USD : null);
  $('fxNote').textContent = rate
    ? `All prices are in AUD. US dollar prices are converted at 1 USD = ${rate.toFixed(4)} AUD (European Central Bank), so a card charge will differ slightly. Shipping, and any GST an overseas shop adds, aren't included unless you add them under Extras.`
    : 'All prices are in AUD.';
  wire();
  renderAll();
  window.__planner = { store, lines: () => lines(cur()), boards, switches };
}
main().finally(() => document.querySelector('.filling')?.classList.remove('filling'));
