// Build planner: pick a board, switches, stabilisers, keycaps and extras, and get a parts
// checklist with quantities and a total in AUD. Builds are kept in localStorage.
import { boards } from '../data/boards/index.js';
import { gmkSets } from '../data/sets/gmk.js';
import { boardPrices, stabs, kitEstimate, extraPresets } from '../data/planner/parts.js';
import { PREFERRED, tiersFor } from './weights.js';
import { DATA_URL, groupSwitches, toAud } from './switch-groups.js';

const $ = (id) => document.getElementById(id);
const STORE = 'mkplanner-builds';
const FALLBACK_AUD = 1.55;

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

let fx = { AUD: FALLBACK_AUD, date: null, source: null, fallback: true };
let switches = []; // tactile switches from the tracker, each at its cheapest shop
let shopNames = {};
// A saved build may name a switch by its old UniKeys product number.
const findSwitch = (id) => switches.find((x) => x.id === id || (typeof id === 'number' && x.offerIds.includes(`unikeys:${id}`)));

const boardById = Object.fromEntries(boards.map((b) => [b.id, b]));
const setById = Object.fromEntries(gmkSets.map((s) => [s.id, s]));
const setByName = new Map(gmkSets.map((s) => [s.name.toLowerCase(), s]));
const stabById = Object.fromEntries(stabs.map((s) => [s.id, s]));

// What a board needs: switch count, stabiliser sizes, and keys worth checking keycap kits for.
function needs(board) {
  const keys = board.keys.filter((k) => !k.when && !k.blocked);
  const twoU = keys.filter((k) => { const s = Math.max(k.w ?? 1, k.h ?? 1); return s >= 2 && s < 3; });
  const long = keys.filter((k) => Math.max(k.w ?? 1, k.h ?? 1) >= 3).map((k) => Math.max(k.w ?? 1, k.h ?? 1));
  const odd = [];
  if (keys.some((k) => k.cluster === 'numpad')) odd.push('a numpad');
  for (const s of long) odd.push(`a ${s}u spacebar`);
  if (keys.some((k) => k.stepped)) odd.push('a stepped Caps Lock');
  if (keys.some((k) => k.id === 'f13')) odd.push('an F13 key');
  const rshift = keys.find((k) => k.id === 'rshift')?.w;
  if (rshift && rshift !== 2.75) odd.push(`a ${rshift}u right Shift`);
  return { keys: keys.length, twoU: twoU.length, long, odd };
}

// ---------- money

const toAUD = (amt, cur) => (amt == null || Number.isNaN(amt) ? null : cur === 'USD' ? amt * fx.AUD : amt);
const aud = (n) => (n == null ? '–' : `A$${n.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const native = (amt, cur) => `${cur === 'USD' ? 'US$' : 'A$'}${Number(amt).toFixed(2)}`;
const num = (v) => (v === '' || v == null ? null : Number(v));

// A price input with its currency. obj holds { amt, cur }; onInput runs after each change.
function moneyField(obj, onInput, label = 'Price') {
  const amt = el('input', { type: 'number', min: '0', step: '0.01', inputmode: 'decimal', 'aria-label': label, value: obj.amt ?? '' });
  const cur = el('select', { 'aria-label': `${label} currency` },
    el('option', { value: 'AUD', selected: obj.cur !== 'USD' }, 'A$'),
    el('option', { value: 'USD', selected: obj.cur === 'USD' }, 'US$'));
  amt.addEventListener('input', () => { obj.amt = num(amt.value); onInput(); });
  cur.addEventListener('change', () => { obj.cur = cur.value; onInput(); });
  return el('span', { class: 'money' }, cur, amt);
}

// ---------- builds

const buildName = (board) => `${board.name.split(' (')[0]} build`;
const uid = () => Math.random().toString(36).slice(2, 10);

function suggestedKits(set, board) {
  const n = needs(board);
  const base = set.kits.find((k) => /base|core|^all$|standard/i.test(k)) ?? set.kits[0];
  const on = new Set(base ? [base] : []);
  if (n.odd.includes('a numpad')) for (const k of set.kits) if (/num/i.test(k)) on.add(k);
  return on;
}

function kitsFor(set, board) {
  const on = suggestedKits(set, board);
  return Object.fromEntries(set.kits.map((k) => [k, { on: on.has(k), amt: kitEstimate(k), cur: 'USD', est: true }]));
}

function newBuild(boardId = 'pangea-fullsize') {
  const board = boardById[boardId];
  // Start with the newest set in the library that has a base kit, as an example to change.
  const set = [...gmkSets].filter((s) => s.kits.some((k) => /base/i.test(k)))
    .sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0))[0] ?? gmkSets[0];
  return {
    v: 1, id: uid(), name: buildName(board),
    board: boardId, boardOwned: true, boardPrice: null,
    sw: { id: null, name: '', amt: null, cur: 'AUD', pack: 10 }, spares: 5, prefOnly: true,
    stab: { id: stabs[0].id, amt: null, cur: 'AUD', name: '' },
    caps: { setId: set.id, name: set.name, kits: kitsFor(set, board) },
    extras: [], got: {},
  };
}

let store = { current: null, builds: [] };
function load() {
  try { store = JSON.parse(localStorage.getItem(STORE)) ?? store; } catch { /* first visit or storage blocked */ }
  if (!Array.isArray(store.builds)) store = { current: null, builds: [] };
  const shared = location.hash.match(/^#b=(.+)$/)?.[1];
  if (shared) {
    try {
      const b = JSON.parse(decodeURIComponent(escape(atob(shared.replace(/-/g, '+').replace(/_/g, '/')))));
      if (b?.v === 1 && boardById[b.board]) {
        b.id = uid();
        b.name = `${b.name} (shared)`;
        store.builds.push(b);
        store.current = b.id;
      }
    } catch { /* bad link: ignore */ }
    history.replaceState(null, '', location.pathname + location.search);
  }
  if (!store.builds.length) { const b = newBuild(); store.builds.push(b); store.current = b.id; }
  if (!store.builds.some((b) => b.id === store.current)) store.current = store.builds[0].id;
}
function save() { try { localStorage.setItem(STORE, JSON.stringify(store)); } catch { /* storage unavailable */ } }
const cur = () => store.builds.find((b) => b.id === store.current);

// ---------- line items

function lines(b) {
  const board = boardById[b.board];
  const n = needs(board);
  const out = [];

  const bp = b.boardPrice ?? boardPrices[b.board];
  out.push({
    key: 'board', part: 'Board', name: `${board.name} (${board.colourway})`,
    detail: b.boardOwned ? 'already owned' : bp?.amt != null ? native(bp.amt, bp.cur) : 'price not set',
    aud: b.boardOwned ? null : toAUD(bp?.amt, bp?.cur), owned: b.boardOwned,
  });

  const need = n.keys + Math.max(0, b.spares | 0);
  if (b.sw.id === 'custom' || b.sw.id == null) {
    const pack = Math.max(1, b.sw.pack | 0 || 1);
    const packs = Math.ceil(need / pack);
    out.push({
      key: 'switches', part: 'Switches', name: b.sw.name || (b.sw.id == null ? 'No switch chosen' : 'Switches'),
      detail: `${packs} × ${pack}-pack${b.sw.amt != null ? ` at ${native(b.sw.amt, b.sw.cur)}` : ''} for ${n.keys} keys + ${need - n.keys} spares`,
      aud: b.sw.amt != null ? toAUD(b.sw.amt * packs, b.sw.cur) : null, missing: b.sw.id == null,
    });
  } else {
    const s = findSwitch(b.sw.id);
    if (s) {
      const pack = s.pack || 1;
      const packs = Math.ceil(need / pack);
      out.push({
        key: 'switches', part: 'Switches', name: s.name, url: s.url,
        detail: `${packs} × ${pack}-pack at ${aud(s.packAud)} from ${s.shop} for ${n.keys} keys + ${need - n.keys} spares${s.available ? '' : ' · out of stock everywhere'}`,
        aud: s.packAud * packs,
      });
    } else {
      out.push({ key: 'switches', part: 'Switches', name: 'Switch no longer listed at any tracked shop', detail: 'pick another', aud: null, missing: true });
    }
  }

  const st = stabById[b.stab.id];
  const sizes = [n.twoU && `${n.twoU} × 2u`, ...n.long.map((s) => `${s}u`)].filter(Boolean).join(', ');
  if (st) {
    let usd, buy;
    if (st.each) {
      const count = n.twoU + n.long.length;
      usd = count * st.each.amt; buy = `${count} stabilisers`;
    } else if (st.extra2u) {
      const extra = Math.max(0, Math.ceil((n.twoU - st.set.twoU) / st.extra2u.twoU));
      usd = st.set.amt + extra * st.extra2u.amt;
      buy = `1 ${st.set.label.split(' (')[0]}${extra ? ` + ${extra} × ${st.extra2u.label.split(' (')[0]}` : ''}`;
    } else {
      const sets = Math.max(1, Math.ceil(n.twoU / st.set.twoU));
      usd = sets * st.set.amt; buy = `${sets} × ${st.set.label.split(' (')[0]}`;
    }
    out.push({ key: 'stabs', part: 'Stabilisers', name: st.name, url: st.url, detail: `${buy} for ${sizes}`, aud: toAUD(usd, st.cur) });
  } else {
    out.push({
      key: 'stabs', part: 'Stabilisers', name: b.stab.name || 'Stabilisers',
      detail: `for ${sizes}`, aud: toAUD(b.stab.amt, b.stab.cur),
    });
  }

  const set = setById[b.caps.setId];
  for (const [kit, k] of Object.entries(b.caps.kits)) {
    if (!k.on) continue;
    out.push({
      key: `kit:${kit}`, part: 'Keycaps', name: set ? `GMK ${set.name} ${kit}` : `${b.caps.name || 'Keycaps'} ${kit}`,
      url: set?.gb, detail: k.amt != null ? `${native(k.amt, k.cur)}${k.est ? ' (estimate)' : ''}` : 'price not set',
      aud: toAUD(k.amt, k.cur), est: k.est,
    });
  }

  b.extras.forEach((x, i) => {
    out.push({ key: `extra:${x.key ?? i}`, part: 'Extra', name: x.name || 'Extra', detail: x.amt != null ? native(x.amt, x.cur) : 'price not set', aud: toAUD(x.amt, x.cur) });
  });
  return out;
}

// ---------- rendering: controls (rebuilt when the structure changes)

function renderBuilds() {
  $('build').replaceChildren(...store.builds.map((b) => el('option', { value: b.id, selected: b.id === store.current }, b.name)));
  $('buildName').value = cur().name;
  $('delBuild').disabled = store.builds.length < 2;
}

function renderBoard(b) {
  $('boards').replaceChildren(...boards.map((board) => {
    const n = needs(board);
    return el('label', { class: 'boardopt' },
      el('input', {
        type: 'radio', name: 'board', value: board.id, checked: board.id === b.board,
        onchange: () => {
          const auto = b.name === buildName(boardById[b.board]);
          b.board = board.id; b.boardPrice = null;
          if (auto) b.name = buildName(board);
          const set = setById[b.caps.setId];
          if (set) b.caps.kits = kitsFor(set, board);
          renderAll();
        },
      }),
      el('span', { class: 'bname' }, board.name),
      el('span', { class: 'bmeta' }, `${board.colourway} · ${n.keys} keys`));
  }));
  $('boardOwned').checked = b.boardOwned;
  const bp = b.boardPrice ?? { ...boardPrices[b.board] };
  const row = $('boardPriceRow');
  row.replaceChildren();
  row.hidden = b.boardOwned;
  if (!b.boardOwned) {
    row.append(el('span', { class: 'lab' }, 'Price'), moneyField(bp, () => { b.boardPrice = { amt: bp.amt, cur: bp.cur }; update(); }, 'Board price'));
  }
  const ref = boardPrices[b.board];
  $('boardHint').replaceChildren(...(ref ? [`Reference: ${ref.note}, `, el('a', { href: ref.url, target: '_blank', rel: 'noopener' }, native(ref.amt, ref.cur)), '.'] : []));
}

const tierText = (s) => tiersFor(s.specs).map((t) => t.label.toLowerCase()).join(' / ');
const preferred = (s) => tiersFor(s.specs).some((t) => PREFERRED.includes(t.id));

function renderSwitch(b) {
  const sel = $('switch');
  const list = switches.filter((s) => !b.prefOnly || preferred(s) || s === findSwitch(b.sw.id));
  sel.replaceChildren(
    el('option', { value: '', selected: b.sw.id == null, disabled: true }, switches.length ? 'Choose a switch…' : 'Switch list not loaded: enter your own'),
    ...list.map((s) => el('option', { value: String(s.id), selected: s === findSwitch(b.sw.id) },
      `${s.name}${tierText(s) ? ` · ${tierText(s)}` : ''} · ${aud(s.packAud / (s.pack || 1))} each at ${s.shop}${s.available ? '' : ' · out of stock'}`)),
    el('option', { value: 'custom', selected: b.sw.id === 'custom' }, 'Other switch (enter name and price)'));
  $('spares').value = b.spares;
  $('prefOnly').checked = b.prefOnly;

  const box = $('switchCustom');
  box.hidden = b.sw.id !== 'custom';
  box.replaceChildren();
  if (b.sw.id === 'custom') {
    box.append(
      el('input', { type: 'text', placeholder: 'Switch name', 'aria-label': 'Switch name', value: b.sw.name, oninput: (e) => { b.sw.name = e.target.value; update(); } }),
      el('span', { class: 'lab' }, 'Price per pack'), moneyField(b.sw, update, 'Price per pack'),
      el('label', { class: 'inline' }, 'Pack of', el('input', { type: 'number', min: '1', step: '1', inputmode: 'numeric', value: b.sw.pack, oninput: (e) => { b.sw.pack = num(e.target.value) ?? 1; update(); } })));
  }
  const s = findSwitch(b.sw.id);
  $('switchHint').replaceChildren(...(s ? [
    [s.specs?.bottomOutForce && `Bottom-out ${s.specs.bottomOutForce}`, s.specs?.totalTravel && `${s.specs.totalTravel} travel`,
      s.specs?.stem && `${s.specs.stem} stem`, s.specs?.spring && `${s.specs.spring} spring`, /yes/i.test(s.specs?.lube ?? '') && 'factory lubed',
      s.rating && `${s.rating.value.toFixed(1)}★ from ${s.rating.count} review${s.rating.count === 1 ? "" : "s"}`].filter(Boolean).join(' · ') + '. ',
    el('a', { href: s.url, target: '_blank', rel: 'noopener' }, `${s.shop} listing`), s.shops > 1 ? ` (cheapest of ${s.shops} shops)` : '', ' · ',
    el('a', { href: 'switches.html' }, 'compare in the tracker'),
  ] : []));
}

function renderStab(b) {
  const n = needs(boardById[b.board]);
  $('stab').replaceChildren(
    ...stabs.map((s) => el('option', { value: s.id, selected: s.id === b.stab.id }, s.name)),
    el('option', { value: 'custom', selected: !stabById[b.stab.id] }, 'Other stabilisers (enter price)'));
  const box = $('stabCustom');
  box.hidden = !!stabById[b.stab.id];
  box.replaceChildren();
  if (!stabById[b.stab.id]) {
    box.append(
      el('input', { type: 'text', placeholder: 'Stabiliser name', 'aria-label': 'Stabiliser name', value: b.stab.name, oninput: (e) => { b.stab.name = e.target.value; update(); } }),
      el('span', { class: 'lab' }, 'Total'), moneyField(b.stab, update, 'Stabiliser price'));
  }
  const st = stabById[b.stab.id];
  const sizes = [n.twoU && `${n.twoU} × 2u`, ...n.long.map((s) => `1 × ${s}u`)].filter(Boolean).join(' and ');
  $('stabHint').replaceChildren(`This board needs ${sizes} PCB screw-in stabilisers.`,
    ...(st ? [' ', el('a', { href: st.url, target: '_blank', rel: 'noopener' }, `${st.name}: ${
      st.each ? `${native(st.each.amt, st.cur)} ${st.each.label}` : `${native(st.set.amt, st.cur)} ${st.set.label}${st.extra2u ? `, ${native(st.extra2u.amt, st.cur)} ${st.extra2u.label}` : ''}`}`), '.'] : []));
}

function swatch(c, label) {
  return el('span', { class: 'sw-chip', title: label, style: `background:${c.cap};color:${c.legend}` }, 'A');
}

function renderCaps(b) {
  const set = setById[b.caps.setId];
  $('setSearch').value = set ? set.name : b.caps.name ?? '';
  const card = $('setCard');
  card.replaceChildren();
  if (set) {
    card.append(
      el('div', { class: 'chipsrow' }, swatch(set.alpha, 'Alphas'), swatch(set.mod, 'Modifiers'), swatch(set.accent, 'Accent')),
      el('div', {},
        el('strong', {}, `GMK ${set.name}`),
        el('div', { class: 'bmeta' }, [set.year, /profile/i.test(set.designer) ? null : set.designer].filter(Boolean).join(' · '),
          ' · ', el('a', { href: set.page, target: '_blank', rel: 'noopener' }, 'kit pictures'),
          set.gb ? [' · ', el('a', { href: set.gb, target: '_blank', rel: 'noopener' }, 'Geekhack thread')] : null,
          ' · ', el('a', { href: `viewer.html?board=${encodeURIComponent(b.board)}&set=${encodeURIComponent(set.id)}` }, 'see it in 3D'))));
  } else if (b.caps.name) {
    card.append(el('div', { class: 'bmeta' }, `${b.caps.name} isn't in the GMK library, so add its kits and prices yourself.`));
  }

  const kits = $('kits');
  kits.replaceChildren(...Object.entries(b.caps.kits).map(([kit, k]) => {
    const tag = el('span', { class: 'est' }, k.est ? 'estimate' : '');
    const field = moneyField(k, () => { k.est = false; tag.textContent = ''; update(); }, `${kit} price`);
    return el('div', { class: `kit${k.on ? ' on' : ''}` },
      el('label', { class: 'check' }, el('input', {
        type: 'checkbox', checked: k.on,
        onchange: (e) => { k.on = e.target.checked; e.target.closest('.kit').classList.toggle('on', k.on); update(); },
      }), kit),
      field, tag,
      set ? null : el('button', { class: 'x', type: 'button', 'aria-label': `Remove ${kit}`, onclick: () => { delete b.caps.kits[kit]; renderAll(); } }, '×'));
  }));
  kits.append(el('div', { class: 'row' }, el('button', {
    class: 'btn', type: 'button', onclick: () => {
      const name = prompt('Kit name', 'Base');
      if (name && !b.caps.kits[name]) { b.caps.kits[name] = { on: true, amt: kitEstimate(name), cur: 'USD', est: true }; renderAll(); }
    },
  }, 'Add a kit')));

  const n = needs(boardById[b.board]);
  $('kitHint').textContent = n.odd.length
    ? `The ${boardById[b.board].name.split(' (')[0]} needs ${n.odd.join(', ')}: check the kit pictures to see which kits cover them. Kit prices start as typical GMK group buy prices; type the real ones over them.`
    : 'Kit prices start as typical GMK group buy prices; type the real ones over them.';
}

function renderExtras(b) {
  b.extras.forEach((x) => { x.key ??= uid(); });
  $('extras').replaceChildren(...b.extras.map((x) => el('div', { class: 'extra' },
    el('input', { type: 'text', 'aria-label': 'Item', placeholder: 'Item', value: x.name, oninput: (e) => { x.name = e.target.value; update(); } }),
    moneyField(x, update, `${x.name || 'Item'} price`),
    el('button', { class: 'x', type: 'button', 'aria-label': `Remove ${x.name || 'item'}`, onclick: () => { b.extras = b.extras.filter((y) => y !== x); renderAll(); } }, '×'))));
  $('extraAdds').replaceChildren(
    ...extraPresets.map((p) => el('button', { class: 'btn', type: 'button', onclick: () => { b.extras.push({ key: uid(), name: p, amt: null, cur: 'AUD' }); renderAll(); } }, `+ ${p}`)),
    el('button', { class: 'btn', type: 'button', onclick: () => { b.extras.push({ key: uid(), name: '', amt: null, cur: 'AUD' }); renderAll(); } }, '+ Other'));
}

// ---------- rendering: checklist and totals (on every change)

function renderSummary(b) {
  const ls = lines(b);
  const live = new Set(ls.map((l) => l.key));
  for (const k of Object.keys(b.got)) if (!live.has(k)) delete b.got[k];

  $('checklist').replaceChildren(...ls.map((l) => {
    const got = !!b.got[l.key] || l.owned;
    return el('li', { class: `${got ? 'got' : ''}${l.missing ? ' missing' : ''}` },
      el('input', {
        type: 'checkbox', checked: got, disabled: l.owned, 'aria-label': `Got ${l.name}`,
        onchange: (e) => { b.got[l.key] = e.target.checked; update(); },
      }),
      el('div', { class: 'what' },
        el('span', { class: 'kind' }, l.part),
        l.url ? el('a', { href: l.url, target: '_blank', rel: 'noopener' }, l.name) : el('span', {}, l.name),
        el('span', { class: 'detail' }, l.detail)),
      el('span', { class: 'amt' }, l.owned ? 'owned' : aud(l.aud)));
  }));

  const counted = ls.filter((l) => !l.owned);
  const total = counted.reduce((s, l) => s + (l.aud ?? 0), 0);
  const bought = counted.filter((l) => b.got[l.key]).reduce((s, l) => s + (l.aud ?? 0), 0);
  const unpriced = counted.filter((l) => l.aud == null).length;
  const estimates = counted.filter((l) => l.est).length;
  $('totals').replaceChildren(
    el('dt', {}, 'Total'), el('dd', { class: 'big' }, aud(total)),
    el('dt', {}, 'Bought so far'), el('dd', {}, aud(bought)),
    el('dt', {}, 'Left to buy'), el('dd', {}, aud(total - bought)),
    ...(unpriced || estimates ? [el('dd', { class: 'warn' }, [
      unpriced ? `${unpriced} item${unpriced > 1 ? 's have' : ' has'} no price yet` : null,
      estimates ? `${estimates} keycap price${estimates > 1 ? 's are estimates' : ' is an estimate'}` : null,
    ].filter(Boolean).join('; ') + '.')] : []));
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
  renderCaps(b);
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
  $('newBuild').addEventListener('click', () => { const b = newBuild(cur().board); store.builds.push(b); store.current = b.id; renderAll(); $('buildName').select(); });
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
  $('boardOwned').addEventListener('change', (e) => { cur().boardOwned = e.target.checked; renderBoard(cur()); update(); });
  $('switch').addEventListener('change', (e) => {
    const b = cur();
    b.sw.id = e.target.value;
    renderSwitch(b); update();
  });
  $('spares').addEventListener('input', (e) => { cur().spares = Math.max(0, num(e.target.value) ?? 0); update(); });
  $('prefOnly').addEventListener('change', (e) => { cur().prefOnly = e.target.checked; renderSwitch(cur()); });
  $('stab').addEventListener('change', (e) => { cur().stab.id = e.target.value; renderStab(cur()); update(); });

  $('setList').replaceChildren(...gmkSets.map((s) => el('option', { value: s.name }, s.year ? `${s.year}` : '')));
  $('setSearch').addEventListener('change', (e) => {
    const b = cur();
    const name = e.target.value.trim().replace(/^gmk\s+/i, '');
    if (!name) return;
    const set = setByName.get(name.toLowerCase());
    if (set) {
      if (set.id !== b.caps.setId) { b.caps = { setId: set.id, name: set.name, kits: kitsFor(set, boardById[b.board]) }; }
    } else if (setById[b.caps.setId] || name !== b.caps.name) {
      b.caps = { setId: null, name, kits: { Base: { on: true, amt: kitEstimate('Base'), cur: 'USD', est: true } } };
    }
    renderAll();
  });

  $('copyList').addEventListener('click', () => {
    const b = cur();
    const ls = lines(b);
    const total = ls.filter((l) => !l.owned).reduce((s, l) => s + (l.aud ?? 0), 0);
    const text = [`${b.name}`, ...ls.map((l) => `${b.got[l.key] || l.owned ? '☑' : '☐'} ${l.part}: ${l.name} (${l.detail}) ${l.owned ? 'owned' : aud(l.aud)}`), `Total ${aud(total)}`].join('\n');
    copy(text, 'Checklist copied');
  });
}

async function main() {
  load();
  try {
    const res = await fetch(DATA_URL, { cache: 'no-cache' });
    const data = await res.json();
    if (data.fx?.AUD) fx = data.fx;
    shopNames = Object.fromEntries(Object.entries(data.shops ?? {}).map(([k, v]) => [k, v.name]));
    // each switch at its cheapest shop (in stock first), priced in AUD
    switches = groupSwitches(data).filter((g) => !g.gone && g.cheapest).map((g) => ({
      ...g, offerIds: g.offers.map((o) => o.id), pack: g.cheapest.pack, url: g.cheapest.url,
      packAud: toAud(g.cheapest.price, g.cheapest.currency, data.fx), shop: shopNames[g.cheapest.shop] ?? g.cheapest.shop,
      shops: g.offers.filter((o) => !o.gone && o.price != null).length,
    })).filter((s) => s.packAud != null).sort((a, b) => a.name.localeCompare(b.name));
  } catch { /* switch list missing: custom switches only */ }
  const d = fx.date ? new Date(fx.date).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) : null;
  $('fxNote').textContent = fx.fallback
    ? `US dollar prices are converted at an approximate 1 USD = ${FALLBACK_AUD} AUD.`
    : `US dollar prices are converted at 1 USD = ${fx.AUD.toFixed(4)} AUD${fx.rates?.SGD ? ` (and Ktechs' Singapore dollars at 1 SGD = ${fx.rates.SGD.toFixed(4)} AUD)` : ''} (${fx.source}, ${d}). Switches are priced at their cheapest tracked shop. Shipping and GST are not included unless you add them under Extras.`;
  wire();
  renderAll();
  window.__planner = { store, lines: () => lines(cur()) };
}
main();
