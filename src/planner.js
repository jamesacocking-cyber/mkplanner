// Build planner: pick a keyboard from a live or upcoming group buy (case, plate, PCB), an in-stock tactile
// switch and stabilisers, and get a parts checklist with quantities and a total in AUD.
// Builds are kept in localStorage.
import { stabs, sizes, extraPresets } from '../data/planner/parts.js';
import { TIERS, PREFERRED, forces, tiersFor } from './weights.js';
import { DATA_URL, groupSwitches, toAud } from './switch-groups.js';
import { audText, closesOn, isOceania, onTracker, priceOf, statusNow, toAUD as gbToAud } from './groupbuys-lib.js';
import { el, menu, panel, picture } from './page.js';

// Live and upcoming group buys only: no pre-orders, extras, in-stock listings or interest checks (James, 2026-12-21).
const isGroupBuy = (i) => onTracker(i) && !/pre-?order|extras|in stock|\bic\b/i.test(i.kind ?? '');

const $ = (id) => document.getElementById(id);
const STORE = 'mkplanner-builds';
const GB_URL = 'data/groupbuys/groupbuys.json';
const PRICES_URL = 'data/planner/board-prices.json';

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
  return el('label', { class: 'pl-num money' }, 'A$', el('input', { type: 'number', min: '0', step: '0.01', inputmode: 'decimal', 'aria-label': label, value: obj[key] ?? '',
    oninput: (e) => { obj[key] = num(e.target.value); onInput(); } }));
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
      key: 'gb:kit', part: 'Kit', short: `from ${k.shop}`, name: `${board.name}${sheet.prebuilt ? ' (built keyboard)' : ' kit'}`, url: k.url,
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
        short: price == null ? 'price not published yet' : c.required ? 'required, not in the kit' : 'optional',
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
          key: `gb:${type}`, part: label, url: p.url ?? board.url, short: `from ${whereOf(p)}${p.soldOut ? ', sold out' : ''}`,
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
      key: 'switches', part: 'Switches', name: b.sw.name || 'Switches', short: b.sw.amt == null ? 'price not set' : `${packs} packs of ${pack}`,
      detail: `${packs} × ${pack}-pack${b.sw.amt != null ? ` at ${aud(b.sw.amt)}` : ''} ${forKeys}`,
      aud: b.sw.amt != null ? b.sw.amt * packs : null, missing: b.sw.amt == null,
    });
  } else {
    const s = switches.find((x) => x.id === b.sw.id);
    if (s) {
      const packs = s.pack ? Math.ceil(need / s.pack) : null;
      out.push({
        key: 'switches', part: 'Switches', name: s.name, url: s.url, short: packs != null ? `${packs} pack${packs === 1 ? '' : 's'} of ${s.pack} from ${s.shop}` : `${s.shop} doesn't say the pack size`,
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
    out.push({ key: 'stabs', part: 'Stabilisers', name: st.name, url: st.url, short: st.shop && `from ${st.shop}${st.soldOut ? ', sold out' : ''}`, detail: [`${buy} for ${sizesText}`, st.shop ? `from ${st.shop}` : null, st.soldOut ? 'sold out when checked' : null].filter(Boolean).join('; '), aud: Math.round(stabAud(st, usd) * 100) / 100 });
  } else {
    out.push({ key: 'stabs', part: 'Stabilisers', name: b.stab.name || 'Stabilisers', detail: `for ${sizesText}`, aud: b.stab.amt, missing: b.stab.amt == null });
  }

  for (const x of b.extras) {
    out.push({ key: `extra:${x.key}`, part: 'Extra', name: x.name || 'Extra', detail: x.amt != null ? '' : 'price not set', aud: x.amt });
  }
  return out;
}

// ---------- rendering: the choices (redrawn when what's on offer changes)

// A button that is one of a set. Redrawing the set gives the focus back to the button that had it.
const choice = (id, on, cls, onclick, ...kids) => el('button', { type: 'button', class: cls, 'data-pick': id, 'aria-pressed': String(on), onclick }, kids);
function redraw(draw) {
  const had = document.activeElement?.dataset.pick;
  draw();
  if (had) document.querySelector(`[data-pick="${CSS.escape(had)}"]`)?.focus({ preventScroll: true });
}

function renderBuilds() {
  $('build').replaceChildren(...store.builds.map((b) => el('option', { value: b.id, selected: b.id === store.current }, b.name || 'Untitled build')));
  $('buildName').value = cur().name;
  $('delBuild').disabled = store.builds.length < 2;
}

const when = (x) => (x.upcoming ? (x.start ? `opens ${fmtDay(x.start)}` : 'upcoming') : x.closes ? `ends ${fmtDay(x.closes)}` : 'open now');
function boardCard(x, on) {
  const p = priceOf(x, gbFx);
  return choice(`board-${x.id}`, on, 'pl-card', () => { setBoard(cur(), x.id); renderAll(); },
    picture(x.image, 'pl-pic', { width: 400 }),
    el('span', { class: 'in' }, el('b', { title: x.name }, x.name),
      el('small', {}, el('b', {}, p ? audText(p, gbFx) : 'No price'), ` · ${sizeOf(x)?.label ?? x.layout ?? ''}`), el('small', {}, when(x))));
}

function renderBoard(b) {
  const board = boardOf(b);
  const live = boards.filter((x) => !x.upcoming).length;
  $('gbNote').textContent = !gbLoaded ? '' : !boards.length ? 'no keyboard group buys are open right now'
    : `${live} group buy${live === 1 ? '' : 's'} open${boards.length > live ? `, ${boards.length - live} coming` : ''}, closing soonest first`;
  $('boards').replaceChildren(...boards.map((x) => boardCard(x, x === board)),
    choice('board-custom', b.gb.id === 'custom', 'pl-card other', () => { setBoard(cur(), 'custom'); renderAll(); }, el('b', {}, 'Other board'), el('small', {}, 'enter its prices')));

  const box = $('gbParts');
  box.replaceChildren(...boardParts(b, board).flat().filter(Boolean));
}

// A part's choices on one line: one button each, with what it adds or costs.
function optionRow(label, options, pick, onPick) {
  const buttons = options.map((o) => {
    const c = choice(`${label}-${o.id}`, o.id === pick, `pg-chip${o.where ? ' tall' : ''}`, () => {
      for (const x of buttons) x.setAttribute('aria-pressed', String(x === c));
      onPick(o.id);
    }, el('span', {}, o.name, o.price && el('span', { class: 'n' }, ` ${o.price}`)), o.where && el('span', { class: 'n' }, o.where));
    c.disabled = !!o.off;
    return c;
  });
  return [el('span', { class: 'pg-lab' }, label), el('div', { class: 'pl-chips', role: 'group', 'aria-label': label }, buttons)];
}
const cents = (n) => aud(n).replace(/\.00$/, '');

function boardParts(b, board) {
  if (b.gb.id && b.gb.id !== 'custom' && !board) return [el('p', { class: 'pl-warn' }, `${b.gb.name || 'That board'}'s group buy has closed. Pick another board.`)];
  if (!gbLoaded) return [el('p', { class: 'pl-warn' }, 'The group buy list could not be loaded, so only "Other board" is available.')];
  if (!board && b.gb.id !== 'custom') return [];
  const name = b.gb.id === 'custom' && el('div', { class: 'pl-line' }, el('span', { class: 'pg-lab' }, 'Name'), el('input', {
    type: 'text', placeholder: 'Board name', 'aria-label': 'Board name', value: b.gb.name, oninput: (e) => { b.gb.name = e.target.value; update(); },
  }));
  const oce = (board?.vendors ?? []).filter(isOceania).map((v) => v.name);
  const page = board && el('a', { href: board.url, target: '_blank', rel: 'noopener' }, 'Group buy page ↗');

  const sheet = board ? checkedPrices[board.id] : null;
  if (sheet) {
    const k = sheet.kit;
    const kit = (sheet.choices ?? []).some((c) => c.required && !c.included) ? 'Kit without the parts above' : 'Complete kit';
    return [
      el('div', { class: 'pl-opts' }, (sheet.choices ?? []).map((c) => [
        optionRow(c.label, c.options.map((o, i) => {
          const price = o.price == null ? null : gbToAud(o.price, o.currency ?? k.currency, gbFx);
          return { id: i, name: o.name, price: c.included ? (price ? `+${cents(price)}` : 'included') : price != null ? cents(price) : 'no price yet' };
        }), b.gb.pick[c.type] ?? 0, (i) => { b.gb.pick[c.type] = i; update(); }),
        !c.included && c.options.some((o) => o.price == null) ? [el('span'), el('div', { class: 'pl-chips' }, audField(b.gb.manual, c.type, update, `${c.label} price`),
          el('span', { class: 'pg-sub' }, `Type the ${c.label.toLowerCase()} price if the shop has told you.`))] : null,
      ])),
      sheet.prebuilt && el('p', { class: 'pg-note' }, 'A built keyboard: switches and stabilisers are left out of the checklist.'),
      el('details', { class: 'pg-more' },
        el('summary', {}, `${kit}: ${cents(gbToAud(k.price, k.currency, gbFx))} from ${k.shop}, checked ${fmtDay(sheet.checked)}`),
        el('p', { class: 'pg-note' }, `Includes ${k.includes.join(', ')}. `, el('a', { href: k.url, target: '_blank', rel: 'noopener' }, `${k.shop} ↗`), k.currency === 'AUD' ? '' : ` (${k.currency} ${k.price})`,
          (sheet.alsoAt ?? []).map((a) => [' Also at ', el('a', { href: a.url, target: '_blank', rel: 'noopener' }, `${a.shop}${a.region ? ` (${a.region})` : ''}`), ` for ${cents(gbToAud(a.price, a.currency, gbFx))}.`]),
          sheet.notes && ` ${sheet.notes}`),
        el('p', { class: 'pg-note' }, page, oce.length ? ` · Oceania: ${oce.join(', ')}` : '')),
    ];
  }

  const parts = board ? partsOf(board) : [];
  return [
    board && el('p', { class: 'pl-warn' }, 'Price not checked yet: a shop\'s listed price can leave out a weight, plate or PCB you have to buy. Check the ', page, ' before trusting the total.'),
    name,
    el('div', { class: 'pl-opts' }, PART_TYPES.map(([type, label]) => {
      const opts = parts.filter((p) => p.type === type);
      if (!opts.length) return [el('span', { class: 'pg-lab' }, label), el('div', { class: 'pl-chips' }, audField(b.gb.manual, type, update, `${label} price`),
        el('span', { class: 'pg-sub' }, board ? 'Not on the group buy page: type it in, or 0 to leave it out.' : 'Type 0 to leave it out.'))];
      const pick = b.gb.pick[type] ?? defaultPart(opts).i;
      return optionRow(label, [
        ...opts.map((p) => ({ id: p.i, name: p.name, price: `${p.inKit ? '+' : ''}${cents(p.aud)}`, where: `${whereOf(p)}${p.inKit ? ', option in the kit' : ''}${p.soldOut ? ', sold out' : ''}`, off: p.soldOut && pick !== p.i })),
        { id: 'none', name: type === 'kit' ? 'Not buying the case' : `No ${type === 'pcb' ? label : label.toLowerCase()}` },
      ], pick, (i) => { b.gb.pick[type] = i; update(); });
    })),
  ];
}

const maxForce = (s) => Math.max(0, ...forces(s.specs?.bottomOutForce));
const find = { q: '', tier: 'mine', all: false }; // which switches the cards show
const phone = matchMedia('(max-width: 899px)');

function switchCard(s, on) {
  return choice(`switch-${s.id}`, on, 'pl-card', () => { cur().sw.id = s.id; const was = find.all; find.all = false; redraw(() => renderSwitch(cur())); update(); if (was) $('switchPart').scrollIntoView({ block: 'nearest' }); },
    picture(s.image, 'pl-pic', { width: 240 }),
    el('span', { class: 'in' }, el('b', { title: s.name }, s.name),
      el('small', {}, [s.force && `${s.force} g`, s.pack ? aud(s.packAud / s.pack) : `${aud(s.packAud)} a pack`].filter(Boolean).join(' · '))));
}

// Two rows of the heaviest switches at the chosen weights (one to swipe through on phones), or all of
// them. A search looks through every weight.
function renderSwitches(b) {
  const words = find.q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = switches.filter((s) => (words.length
    ? words.every((w) => `${s.name} ${s.shop} ${s.tier?.label ?? ''} ${Object.values(s.specs ?? {}).join(' ')}`.toLowerCase().includes(w))
    : find.tier === 'any' || (find.tier === 'mine' ? PREFERRED.includes(s.tier?.id) : s.tier?.id === find.tier)));
  $('swNote').textContent = switches.length ? `${list.length} in stock, heaviest first` : 'the switch list could not be loaded';
  const box = $('switches');
  box.classList.toggle('all', find.all);
  const cols = getComputedStyle(box).gridTemplateColumns.split(' ').length;
  const room = phone.matches ? 10 : cols * 2 - 2;
  const some = !find.all && list.length > room + 2;
  const chosen = list.find((s) => s.id === b.sw.id);
  const show = !some ? list : list.indexOf(chosen) >= room ? [chosen, ...list.slice(0, room - 1)] : list.slice(0, room);
  box.replaceChildren(...show.map((s) => switchCard(s, s.id === b.sw.id)),
    ...(some || find.all ? [choice('switch-all', false, 'pl-card all', () => { find.all = !find.all; redraw(() => renderSwitches(cur())); }, el('b', {}, find.all ? 'Show fewer' : `See all ${list.length} ▸`))] : []));
  if (!list.length && switches.length) box.append(el('p', { class: 'pg-note' }, 'No switch in stock matches.'));
}

function renderSwitch(b) {
  renderSwitches(b);
  const n = needs(b);
  $('keys').value = n.keys ?? '';
  $('keys').placeholder = '?';
  $('spares').value = b.spares;

  const custom = b.sw.id === 'custom';
  const box = $('switchCustom');
  box.hidden = !custom;
  box.replaceChildren(...(custom ? [
    el('input', { type: 'text', placeholder: 'Switch name', 'aria-label': 'Switch name', value: b.sw.name, oninput: (e) => { b.sw.name = e.target.value; update(); } }),
    audField(b.sw, 'amt', update, 'Price per pack'),
    el('label', { class: 'pl-num' }, 'for a pack of', el('input', { type: 'number', min: '1', step: '1', inputmode: 'numeric', value: b.sw.pack, oninput: (e) => { b.sw.pack = num(e.target.value) ?? 1; update(); } })),
  ] : []));
  const s = switches.find((x) => x.id === b.sw.id);
  $('switchHint').replaceChildren(...[
    s && [[s.specs?.bottomOutForce && `Bottom-out ${s.specs.bottomOutForce}`, s.specs?.totalTravel && `${s.specs.totalTravel} travel`,
      s.specs?.stem && `${s.specs.stem} stem`, s.specs?.spring && `${s.specs.spring.replace(/\s*spring$/i, '')} spring`,
      s.rating && `★ ${s.rating.value.toFixed(1)} from ${s.rating.count} review${s.rating.count === 1 ? '' : 's'}`].filter(Boolean).join(' · '), '. ',
    el('a', { href: `switches.html?q=${encodeURIComponent(s.name)}` }, 'See it in the switch list'), '. '],
    n.size && b.keys == null && `${n.keys} keys assumed from the ${n.size.label} size: type the real count if it differs. `,
    custom ? el('button', { type: 'button', class: 'pg-link', onclick: () => { b.sw.id = null; renderSwitch(b); update(); } }, 'Back to the switches in stock')
      : el('button', { type: 'button', class: 'pg-link', onclick: () => { b.sw.id = 'custom'; renderSwitch(b); update(); $('switchCustom').querySelector('input').focus(); } }, 'Enter another switch'),
  ].flat().filter(Boolean));
}

function renderStab(b) {
  const n = needs(b);
  $('stab').replaceChildren(
    ...stabs.map((s) => el('option', { value: s.id, selected: s.id === b.stab.id }, s.name)),
    el('option', { value: 'custom', selected: !stabById[b.stab.id] }, 'Other stabilisers (enter price)'));
  $('twoU').value = n.twoU;
  const st = stabById[b.stab.id];
  const box = $('stabCustom');
  box.hidden = !!st;
  box.replaceChildren(...(st ? [] : [
    el('input', { type: 'text', placeholder: 'Stabiliser name', 'aria-label': 'Stabiliser name', value: b.stab.name, oninput: (e) => { b.stab.name = e.target.value; update(); } }),
    audField(b.stab, 'amt', update, 'Stabiliser price')]));
  const set = st && (st.each ? `${aud(stabAud(st, st.each.amt))} ${st.each.label}` : `${aud(stabAud(st, st.set.amt))} a ${st.set.label}`);
  $('stabHint').hidden = !st;
  $('stabHint').replaceChildren(...(st ? [el('summary', {}, `${set}${st.shop ? ` at ${st.shop}` : ''}`),
    el('p', { class: 'pg-note' }, st.extra2u && `${aud(stabAud(st, st.extra2u.amt))} a ${st.extra2u.label}. `, st.stock && `${st.stock} `, el('a', { href: st.url, target: '_blank', rel: 'noopener' }, `${st.shop ?? 'Shop'} ↗`))] : []));
}

function renderExtras(b) {
  $('extras').replaceChildren(...b.extras.map((x) => el('div', { class: 'pl-line extra' },
    el('input', { type: 'text', 'aria-label': 'Item', placeholder: 'Item', value: x.name, oninput: (e) => { x.name = e.target.value; update(); } }),
    audField(x, 'amt', update, `${x.name || 'Item'} price`),
    el('button', { class: 'pl-x', type: 'button', 'aria-label': `Remove ${x.name || 'item'}`, onclick: () => { b.extras = b.extras.filter((y) => y !== x); renderExtras(b); update(); } }, '×'))));
  const add = (name) => {
    b.extras.push({ key: uid(), name, amt: null }); renderExtras(b); update();
    $('extras').lastElementChild.querySelector(name ? '.money input' : 'input').focus();
  };
  $('extraAdds').replaceChildren(
    ...extraPresets.map((p) => el('button', { class: 'pg-chip', type: 'button', onclick: () => add(p) }, `+ ${p}`)),
    el('button', { class: 'pg-chip', type: 'button', onclick: () => add('') }, '+ Other'));
}

// ---------- rendering: checklist and totals (on every change)

let list = null; // the parts checklist: beside the choices, or in a sheet

function renderSummary(b) {
  const ls = lines(b);
  const live = new Set(ls.map((l) => l.key));
  for (const k of Object.keys(b.got)) if (!live.has(k)) delete b.got[k];
  const total = ls.reduce((s, l) => s + (l.aud ?? 0), 0);
  const bought = ls.filter((l) => b.got[l.key]).reduce((s, l) => s + (l.aud ?? 0), 0);
  const unpriced = ls.filter((l) => l.aud == null).length;
  const parts = `${ls.length} part${ls.length === 1 ? '' : 's'}`;

  redraw(() => list.content.replaceChildren(el('div', { class: 'pg-in' },
    el('div', {}, el('p', { class: 'pg-lab' }, 'Total in Australian dollars'), el('p', { class: 'pl-total' }, aud(total)),
      el('p', { class: 'pg-sub' }, `${parts} · ${bought ? `${aud(bought)} bought, ${aud(total - bought)} to go` : 'nothing bought yet'}`)),
    unpriced > 0 && el('p', { class: 'pl-warn' }, `${unpriced} part${unpriced > 1 ? 's have' : ' has'} no price yet, so the total is too low.`),
    ls.some((l) => l.unchecked) && el('p', { class: 'pl-warn' }, "This board's kit price hasn't been checked, and may leave out required parts."),
    el('ul', { class: 'pl-list' }, ls.map((l) => el('li', { class: `${b.got[l.key] ? 'got' : ''}${l.missing ? ' missing' : ''}` },
      el('input', { type: 'checkbox', checked: !!b.got[l.key], 'data-pick': `got-${l.key}`, 'aria-label': `Got ${l.name}`, onchange: (e) => { b.got[l.key] = e.target.checked; update(); } }),
      el('div', {},
        l.url ? el('a', { href: l.url, target: '_blank', rel: 'noopener' }, l.name) : el('b', {}, l.name),
        el('span', { class: 'pg-sub', title: l.detail }, l.short ?? l.detail)),
      el('span', { class: 'amt' }, aud(l.aud))))),
    el('div', { class: 'pg-acts' },
      el('button', { type: 'button', class: 'pg-chip big', onclick: (e) => copyList(e.currentTarget) }, 'Copy list'),
      el('button', { type: 'button', class: 'pg-chip big', onclick: (e) => copyLink(e.currentTarget) }, 'Copy link')))));
  $('footTotal').textContent = aud(total);
  $('footParts').textContent = `${parts}, ${bought ? `${aud(total - bought)} to go` : 'none bought yet'}`;
  $('stabCost').textContent = ls.some((l) => l.key === 'stabs') ? aud(ls.find((l) => l.key === 'stabs').aud) : '';
}

function update() {
  save();
  renderSummary(cur());
}

function renderAll() {
  const b = cur();
  redraw(() => {
    renderBuilds();
    renderBoard(b);
    renderSwitch(b);
    renderStab(b);
    renderExtras(b);
  });
  update();
}

// ---------- copying and the other controls

async function copy(text, msg, button) {
  try { await navigator.clipboard.writeText(text); } catch { prompt('Copy this:', text); return; }
  $('flash').textContent = msg;
  const was = button.textContent;
  button.textContent = '✓ Copied';
  setTimeout(() => { button.textContent = was; $('flash').textContent = ''; }, 1800);
}
function copyLink(button) {
  const data = btoa(unescape(encodeURIComponent(JSON.stringify(cur())))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  copy(`${location.origin}${location.pathname}#b=${data}`, 'Link copied', button);
}
function copyList(button) {
  const b = cur();
  const ls = lines(b);
  const total = ls.reduce((s, l) => s + (l.aud ?? 0), 0);
  copy([b.name, ...ls.map((l) => `${b.got[l.key] ? '☑' : '☐'} ${l.part}: ${l.name}${l.detail ? ` (${l.detail})` : ''} ${aud(l.aud)}`), `Total ${aud(total)}`].join('\n'), 'Checklist copied', button);
}

function wire() {
  const more = document.querySelector('.pl-builds .pg-menu');
  menu(more);
  $('build').addEventListener('change', (e) => { store.current = e.target.value; renderAll(); });
  $('buildName').addEventListener('input', (e) => {
    cur().name = e.target.value;
    $('build').selectedOptions[0].textContent = e.target.value || 'Untitled build';
    save();
  });
  $('newBuild').addEventListener('click', () => { const b = newBuild(); store.builds.push(b); store.current = b.id; renderAll(); });
  $('dupBuild').addEventListener('click', () => {
    const b = { ...structuredClone(cur()), id: uid() };
    b.name = `${b.name} copy`;
    store.builds.push(b); store.current = b.id; renderAll();
    $('buildName').select();
  });
  // the first press asks, the second deletes
  const del = $('delBuild');
  const calm = () => { del.textContent = 'Delete'; delete del.dataset.sure; };
  del.addEventListener('click', () => {
    if (!del.dataset.sure) { del.dataset.sure = '1'; del.textContent = 'Press again to delete it'; return; }
    calm();
    store.builds = store.builds.filter((b) => b.id !== store.current);
    store.current = store.builds[0].id; renderAll();
  });
  del.addEventListener('blur', calm);
  document.querySelector('[data-copy]').addEventListener('click', (e) => copyLink(e.currentTarget));

  $('tier').replaceChildren(...[['mine', 'Medium to heavy'], ['any', 'Any weight'], ...[...TIERS].reverse().map((t) => [t.id, t.label])].map(([id, label]) => el('option', { value: id }, label)));
  $('tier').addEventListener('change', (e) => { find.tier = e.target.value; renderSwitches(cur()); });
  $('q').addEventListener('input', (e) => { find.q = e.target.value; renderSwitches(cur()); });
  $('keys').addEventListener('input', (e) => { cur().keys = num(e.target.value); update(); });
  $('spares').addEventListener('input', (e) => { cur().spares = Math.max(0, num(e.target.value) ?? 0); update(); });
  $('twoU').addEventListener('input', (e) => { cur().twoU = num(e.target.value); update(); });
  $('stab').addEventListener('change', (e) => { cur().stab.id = e.target.value; renderStab(cur()); update(); });
  $('openList').addEventListener('click', () => list.open());
  // a wider or narrower window has room for more or fewer switches in two rows
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; renderSwitches(cur()); } });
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
          id: g.id, name: g.name, image: g.image, specs: g.specs, rating: g.rating, url: g.cheapest.url, force,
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
      .map((i) => ({ ...i, upcoming: statusNow(i) === 'upcoming', closes: closesOn(i) ?? i.end }))
      // live first (closing soonest first), then upcoming (opening soonest first)
      .sort((a, b) => Number(a.upcoming) - Number(b.upcoming) || (a.upcoming ? (a.start ?? '9999').localeCompare(b.start ?? '9999') : (a.closes ?? '9999').localeCompare(b.closes ?? '9999')) || a.name.localeCompare(b.name));
  }
  load();
  const rate = swFx?.rates?.USD ?? (gbFx?.perAUD?.USD ? 1 / gbFx.perAUD.USD : null);
  $('fxNote').textContent = rate
    ? `US dollar prices are converted at 1 USD = ${rate.toFixed(4)} AUD (European Central Bank), so a card charge will differ slightly. Shipping, and any GST an overseas shop adds, aren't included unless you add them under Extras.`
    : '';
  list = panel($('side'), 'Parts checklist');
  list.sheet.classList.add('plain');
  wire();
  renderAll();
  // a shared link opened over this page changes only what follows the #, so read it afresh
  addEventListener('hashchange', () => { if (location.hash.startsWith('#b=')) location.reload(); });
  window.__planner = { store, lines: () => lines(cur()), boards, switches };
}
main().finally(() => document.querySelector('.filling')?.classList.remove('filling'));
