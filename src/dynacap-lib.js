// Shared logic for the EC builder (ec.html: DynaCap and MetaPulse) and its shop reader
// (tools/update-dynacap.mjs): what a shop listing is, how many parts a layout needs, and what
// the cheapest way to buy them is in AUD.
//
// DynaCap (Omnitype / Clever Keebs) is an electro-capacitive switch kit for MX-style keycaps. A
// build on a laser-cut plate needs, per key: a housing that clips into the plate (1u, or 2u for
// stabilised 2u–2.75u keys), a slider, a dome and a conical spring, plus a silencing ring. Spacebars
// (3u and longer) use a 1u housing in the middle and a pair of stabiliser housings with a wire.
// Plates are 1.5 mm (1.2 mm plates need DynaCap gaskets). Machined "integrated" plates have the
// housings built in. Sources: dynacap.io FAQ and build guide, DynaPak contents at Oblotzky
// (60/65% pack = 4 × 18 1u housings, 2 × 2 2u housings, 1 stab pair, 4 × 18 domes, 108 springs,
// 140 rings, 50 screws; 80% pack has 5 × 18), checked 20 Dec 2026.

// ---------- what a listing is

// Every Astro Domes weight (BlindAssassin, at Keebz N Cables and Ktechs, 20 Dec 2026). Weights
// are the tactile peak without a spring. redux: the BKE Redux dome it feels like.
export const ASTRO_DOMES = [
  { grams: 35, name: 'Shiner', colour: 'Amber', redux: 'lighter than any Redux' },
  { grams: 50, name: 'Pepper', colour: 'Burgundy', redux: 'Redux Ultra Light' },
  { grams: 60, name: 'Whatadome', colour: 'White/Orange', redux: null },
  { grams: 70, name: 'Weird', colour: 'Green/Black', redux: 'Redux Light' },
  { grams: 90, name: 'Lean', colour: 'Purple', redux: 'Redux Heavy' },
  { grams: 120, name: 'Fiesta', colour: 'Teal/Pink/Orange', redux: 'Redux Extreme' },
  { grams: 160, name: 'Big D', colour: 'Blue/Grey', redux: 'heavier than any Redux' },
  { grams: 500, name: 'Texas Tea', colour: 'Crude oil brown (novelty weight)', redux: null },
];
// MetaPulse domes (MetaKeebs): Red Series (rounded, like OEM Hybrid Snow) and Blue Series
// (OG BKE-like, heavier bump). Packs of 23, 70 or 90, pre-sorted 1u–4u.
export const METAPULSE_DOMES = [
  ...['25', '30', '35', '40', '45', '55A', '55B'].map((g) => ({ weight: `mp-rs-${g.toLowerCase()}`, label: `RS ${g.slice(0, 2)}g${g.length > 2 ? ` version ${g[2]}` : ''}`, series: 'Red' })),
  ...['40', '50', '65', '75'].map((g) => ({ weight: `mp-bs-${g}`, label: `BS ${g}g`, series: 'Blue' })),
];
// EC switch systems the builder plans for.
export const SYSTEMS = {
  dynacap: { label: 'DynaCap', plate: 1.5, plateStyle: 'Dynacap_Style', suffix: '_Dynacap' },
  metapulse: { label: 'MetaPulse', plate: 1.2, plateStyle: 'General_OEM_Style', suffix: '' },
};
export const DYNACAP_DOMES = [
  { weight: 'light', label: 'Light 35g' }, { weight: 'medium', label: 'Medium 45g' }, { weight: 'heavy', label: 'Heavy 55g' },
];

export const PART_TYPES = {
  housing1u: { label: '1u housings', pack: 18 },
  slider1u: { label: '1u sliders', pack: 18 },
  housing2u: { label: '2u housings', pack: 2 },
  slider2u: { label: '2u sliders and wires', pack: 2 },
  stab: { label: 'Stabiliser sliders and housings', pack: 2 },
  wire: { label: 'Spacebar wire', pack: 1 },
  domes: { label: 'Domes', pack: 18 },
  springs: { label: 'Conical springs', pack: 108 },
  rings: { label: 'Silencing rings', pack: 140 },
  gaskets: { label: 'Gaskets (1.2 mm plates)', pack: 1 },
  screws: { label: 'Plate screws', pack: 50 },
  dynapak: { label: 'DynaPak', pack: 1 },
  wire2u: { label: '2u wires', pack: 4 },
  bundle: { label: 'Bundle', pack: 1 },
  plate: { label: 'Plate', pack: 1 },
  pcb: { label: 'EC PCB', pack: 1 },
};

const DYNA = /dyna\s*-?\s*cap|dynapak|\bdoems?\b/i;
const META = /meta\s*-?\s*pulse/i;
const EC = /\bcipulot\b|\b(?:ec|dc)\s?-?(?:60|65|80|87|tkl|alice|pro)|\bdyna\s?(?:60|65)\b|electro-?\s?capacitive|\bec\b/i;
const NOT_EC = /hall[\s-]?effect|\bhe\b|magnetic|naevies|topre\s+(?:switch|housing)|keycap/i;

// The cheap parts ship as packs: "x18", "18 pack", "(2 pcs)", "Pack of 72", "108ct".
export function packOf(text, type) {
  const m = String(text).match(/(?:[x×]\s?(\d{1,3})\b)|(?:\b(\d{1,3})\s?(?:x\b|pcs?\b|pieces?\b|pack\b|ct\b|count\b|-pack\b))|(?:pack of (\d{1,3}))/i);
  const n = m && Number(m[1] ?? m[2] ?? m[3]);
  if (n && n > 0 && !(type === 'wire' && n > 4)) return n;
  // a bare count in a variant name ("Medium 45g / 72"), but not a weight, size or length
  if (['domes', 'springs', 'rings', 'housing1u', 'slider1u'].includes(type)) {
    const bare = [...String(text).matchAll(/(?<![\d.])(\d{2,3})(?![\d.]|\s?(?:g|gf|u|mm|%)\b)/gi)].map((x) => Number(x[1])).filter((x) => x >= 6);
    if (bare.length) return bare[bare.length - 1];
  }
  return PART_TYPES[type]?.pack ?? 1;
}

// Which EC PCB family a name belongs to (Cipulot's universal PCBs and Omnitype's DC versions).
export function pcbFamily(text) {
  const t = String(text);
  if (/\balice\b/i.test(t)) return 'alice';
  if (/\b(?:ec|dc)\s?-?tkl|tkl\s?x\b/i.test(t)) return 'tkl';
  if (/\b(?:ec|dc|dyna)\s?-?65/i.test(t)) return '65';
  if (/\b(?:ec|dc|dyna)\s?-?60/i.test(t)) return '60';
  return null;
}

// One shop variant → { type, ... } or null when it isn't a DynaCap part, plate or EC PCB.
// product: a Shopify product ({ title, vendor, tags, product_type }); variant: one of its variants.
export function classify(product, variant = {}) {
  const title = String(product.title ?? '').replace(/\u2122|\u00ae/g, '');
  const vt = /^default title$/i.test(variant.title ?? '') ? '' : String(variant.title ?? '');
  const all = `${title} ${vt}`;
  const meta = `${product.vendor ?? ''} ${(Array.isArray(product.tags) ? product.tags.join(' ') : product.tags) ?? ''} ${product.product_type ?? ''}`;
  if (/lube|puller|deskpad|desk mat|keycaps?\b|gift card|sticker|merch|shirt|hoodie|switch(?:es)? tester/i.test(title)) return null;
  const dyna = DYNA.test(all) || DYNA.test(meta);
  const isPcb = /\bpcb\b|daughter\s?board/i.test(all);

  if (isPcb && !NOT_EC.test(all) && (EC.test(all) || dyna)) {
    // a bundle of a PCB with a Topre/HHKB hub board is still the PCB
    return { type: 'pcb', family: pcbFamily(all), name: vt && !/^\d/.test(vt) ? vt : title };
  }
  if (META.test(all) || META.test(meta) || (product.metakeebs && /\bec\b|dome|em60|ready-to-build/i.test(title))) {
    const c = classifyMetaPulse(title, vt, all);
    return c && { brand: 'metapulse', ...c };
  }
  // Astro Domes by BlindAssassin: EC dome strips (4 domes a strip; a pack is 8 × 1u strips and
  // 1 × 2u strip = 36 domes, one weight), not DynaCap-branded. weight: astro-<grams>.
  if (/astro\s?-?domes?/i.test(title)) {
    const preorder = /pre-?order/i.test(title) || /pre-?order|\beta\b/i.test(String(product.body_html ?? '').replace(/<[^>]+>/g, ' '));
    if (/sample/i.test(vt)) return { type: 'domes', brand: 'astro', weight: 'astro-sample', pack: 24, sample: true, preorder };
    const g = (vt || title).match(/(\d{2,3})\s?g\b/i);
    const name = ASTRO_DOMES.find((d) => (g && d.grams === Number(g[1])) || new RegExp(`\\b${d.name}\\b`, 'i').test(vt));
    if (!name && !g) return null;
    return { type: 'domes', brand: 'astro', weight: `astro-${name?.grams ?? Number(g[1])}`, pack: 36, preorder };
  }
  if (!dyna) return null;
  if (/naevies|offset/i.test(all)) return null; // AEBoards' Naevies parts and plate offsets aren't DynaCap build parts
  if (/dynapak/i.test(all)) {
    const kind = /75|tkl/i.test(title) ? 'tkl-addon' : /hhkb/i.test(title) ? 'hhkb' : /integrated/i.test(title) ? 'integrated' : /60\s?\/\s?65|60%|65%/i.test(title) ? '6065' : 'board';
    return { type: 'dynapak', brand: 'dynacap', kind, plus: /plus|\+/i.test(title), board: kind === 'board' ? boardFrom(title) : null };
  }
  if (/plate/i.test(title) && !/screw/i.test(title)) {
    return { type: 'plate', brand: 'dynacap', integrated: /integrated|plate kit/i.test(title), board: boardFrom(title) };
  }
  const t = title.toLowerCase();
  let type = null;
  if (/\bring/i.test(t)) type = 'rings';
  else if (/stab/i.test(t) && /slider|stem|housing|stabili[sz]ers?\b/i.test(t) && !/wire/i.test(t.replace(/sliders?\s*&\s*wires?/, ''))) type = 'stab';
  else if (/(?:spacebar|stabili[sz]er)\s+wire/i.test(t)) type = 'wire';
  else if (/2u\s*slider/i.test(t)) type = 'slider2u';
  else if (/1u\s*slider/i.test(t) || /^dynacap\s*sliders?\b/i.test(t)) type = 'slider1u';
  else if (/2u\s*housing/i.test(t)) type = 'housing2u';
  else if (/1u\s*housing/i.test(t) || /^dynacap\s*housings?\b/i.test(t)) type = 'housing1u';
  else if (/\bdoems?\b|\bdomes?\b/i.test(t)) type = 'domes';
  else if (/spring/i.test(t)) type = 'springs';
  else if (/gasket/i.test(t)) type = 'gaskets';
  else if (/screw|hardware/i.test(t)) type = 'screws';
  if (!type) return null;
  const out = { type, brand: 'dynacap', pack: packOf(vt || title, type) };
  if (type === 'housing1u' || type === 'domes' || type === 'springs') {
    // the variant may carry the pack size instead of the title ("Light / 72")
    out.pack = packOf(vt, type) !== PART_TYPES[type].pack ? packOf(vt, type) : packOf(title, type);
  }
  if (type === 'wire') {
    const u = all.match(/(\d(?:\.\d{1,2})?)\s?u\b/i);
    out.size = u ? Number(u[1]) : null;
    out.pack = out.size === 3 ? 2 : 1;
  }
  if (type === 'domes') {
    const w = all.match(/\b(light|medium|heavy)\b/i);
    out.weight = w ? w[1].toLowerCase() : null;
    out.brand = 'dynacap';
  }
  return out;
}

// MetaPulse (MetaKeebs) listings: most are variants of one "EC Parts" product
// ("1U Slider Pack - Standard MX - 10PCS", "2U Housings - 4PCS", "Spacebar Wire - 1 Pack (6u+6.25u+7u)").
// stem: mx (MX keycaps) or oem (Topre keycaps); hhkb: sliders for HHKB/Realforce housings.
// Dome weight from a MetaPulse listing: "RS-55g-Version A", "BHS-75g" (a typo for BS), "Red Series - 35g",
// "RS / 55g B", "RS-55g (A)"; Monacokeys puts the series in the title and "55 g-B" in the variant.
export function mpWeight(text, title = '') {
  const s = String(text);
  const series = (t) => /\b(?:BH?S|Blue Series)\b/i.test(t) ? 'bs' : /\b(?:RS|Red Series)\b/i.test(t) ? 'rs' : null;
  const ser = series(s) ?? series(title);
  const g = s.match(/(\d{2})\s?g\b[\s-]*(?:version\s*)?\(?([AB])?\b/i) ?? s.match(/\b(?:BH?S|RS)[\s-]?(\d{2})\b/i);
  if (!ser || !g) return null;
  return `mp-${ser}-${g[1]}${(g[2] ?? '').toLowerCase()}`;
}

// Board named in a MetaPulse plate or kit listing. Shops put it in the variant ("GH60 - ANSI - …",
// "MX / RS-35g / GH60 - ANSI") or the title ("Snake60 extra EC Plate"); a title such as
// "Snake/Toro/GH60 Extra Plate" names three, so the variant goes first.
const MP_BOARDS = [[/\bgh\s?60\b/i, 'GH60'], [/\bsnake\s?(?:60)?\b/i, 'Snake60'], [/\btoro\s?(?:60)?\b/i, 'Toro60'], [/\btofu\s?60\b/i, 'Tofu60'],
  [/\bnexus\s?60\b/i, 'Nexus 60'], [/\bkraze\s?65\b/i, 'Kraze65']];
export function mpBoard(title, vt) {
  for (const t of [vt, title]) {
    if (!t) continue;
    const hits = MP_BOARDS.filter(([re]) => re.test(t));
    if (hits.length === 1) return hits[0][1];
  }
  return null;
}

function classifyMetaPulse(title, vt, all) {
  const v = vt || title;
  const both = `${title} ${vt ?? ''}`;
  const stem = /\bmx\b/i.test(v) ? 'mx' : /\boem\b/i.test(v) ? 'oem' : /\bmx\b/i.test(title) ? 'mx' : /\boem\b/i.test(title) ? 'oem' : null;
  const n = (d) => { const m = v.match(/(\d{1,3})\s?(?:pcs|pieces|st\u00fcck|domes)/i); return m ? Number(m[1]) : d; };
  if (/sample/i.test(all)) return null;
  if (/custom/i.test(title)) return null; // MetaKeebs' custom plate service: listed under plate help instead
  if (/bundle|ready-to-build|kit\b/i.test(title)) {
    const kit = /ready-to-build|kit\b/i.test(title);
    const rest = v.replace(/\d{2}\s?g\b/gi, ' ').replace(/\b(?:BH?S|RS)[\s-]?\d{2}/gi, ' ');
    const layout = /full/i.test(rest) ? 'Full size' : /\b80\b/.test(rest) ? 'TKL' : /\b6[05]\b/.test(rest) ? '6065' : /\bpad\b/i.test(rest) ? 'pad' : null;
    return { type: 'bundle', kind: kit ? 'board' : layout, stem, board: kit ? (mpBoard(title, vt) ?? boardFrom(title.replace(/^ec-?|ready-to-build/gi, ' '))) : null,
      weight: mpWeight(v, title) };
  }
  if (/\bdomes?\b/i.test(title)) {
    const weight = mpWeight(v, title);
    if (!weight) return null;
    return { type: 'domes', weight, pack: n(23) };
  }
  if (/plate/i.test(both)) return { type: 'plate', board: mpBoard(title, vt) ?? boardFrom(title), thickness: 1.2,
    ...(/alumin/i.test(both) ? { material: 'aluminium' } : {}) };
  if (/\bpcb\b|daughter/i.test(all)) return /^\(extra\)/i.test(vt) ? null : { type: 'pcb', family: null, name: title };
  if (/hhkb|realforce/i.test(v) && /slider/i.test(v)) return null; // for HHKB/Realforce housings only
  if (/(?:housing|slider|wire)s?\s*\+/i.test(v)) return null; // Monacokeys' mixed packs: counts unclear
  if (/1u\s*slider/i.test(v)) return { type: 'slider1u', stem, pack: n(10) };
  if (/1u\s*housing/i.test(v)) return { type: 'housing1u', pack: n(10) };
  if (/2u\s*housing/i.test(v)) return { type: 'housing2u', pack: n(4) };
  if (/2u\s*slider/i.test(v)) return { type: 'slider2u', stem, pack: n(4) };
  if (/2u\s*wire/i.test(v)) return { type: 'wire2u', pack: n(4) };
  if (/3u\s*wire/i.test(v)) return { type: 'wire', size: 3, pack: n(4) };
  if (/spacebar\s*wire/i.test(v)) return { type: 'wire', size: null, sizes: [6, 6.25, 7], pack: 1 };
  if (/spacebar\s*housing|spacebar.*slider/i.test(v)) return { type: 'stab', stem, pack: 2 };
  if (/spring/i.test(v)) return { type: 'springs', pack: n(100) };
  if (/ring/i.test(v)) return { type: 'rings', pack: 120 };
  return null;
}

// "Bauer Lite DynaCap Plate" → "Bauer Lite"; "Kohaku DynaCap EC Plate Kit" → "Kohaku".
export function boardFrom(title) {
  return String(title).replace(/\u2122|\u00ae/g, '')
    .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')
    .replace(/\b(dyna\s*-?cap|dynapak|plus|ec|integrated|plates?|kits?|pcbs?|barebones?|diy|group\s?buy|pre-?order|keyboard|add-?ons?|addons|extras?|extra parts|parts|accessories|for|the|edition|bundle)\b|\+/gi, ' ')
    .replace(/[-–|()]+/g, ' ').replace(/\s+/g, ' ').trim() || null;
}

// ---------- what a layout needs

// Keys of a board (from data/boards: { w, h }) → housing counts.
//   one:   keys on a 1u housing (everything under 2u, plus the middle of each spacebar)
//   two:   stabilised keys on a 2u housing (2u–2.75u wide, or 2u tall like a numpad +)
//   bars:  spacebars and other 3u+ keys, by length: each takes a stabiliser pair and a wire
export function countsFromKeys(keys) {
  const c = { one: 0, two: 0, bars: [] };
  for (const k of keys) {
    const long = Math.max(k.w ?? 1, k.h ?? 1);
    if (long >= 3) { c.one++; c.bars.push(long); } else if (long >= 2) c.two++; else c.one++;
  }
  return c;
}

export const keysOf = (c) => c.one + c.two; // every key has one slider, dome and spring

// Cipulot's plate-maker options (Cipulot/cipulot_ec-plate-maker) → housing counts.
// Each universal PCB has a base layout (ANSI, unified keys) without its bottom row; the options
// then add keys. Bottom rows are { one, two, bars }; long split pieces sit on 2u housings when the
// option says so. Counts for the JIS and split rows are estimates.
const BASE = {
  '60': { one: 49, two: 4 }, // number row 13 + 2u Backspace, Tab row 14, Caps row 12 + Enter, Shift row 10 + both shifts
  '65': { one: 55, two: 3 }, // 60% rows plus the right column (4) and arrows (3), 1.75u right Shift
  tkl: { one: 49 + 10, two: 4 }, // 60% rows plus nav (6) and arrows (4); F-row added by its option
  alice: { one: 60, two: 4 }, // Alice: Backspace, Enter, both Shifts on 2u housings; spacebars below
};
const BOTTOM = {
  '60': [
    { one: 6, two: 0, bars: [7] }, { one: 4, two: 0, bars: [7] }, { one: 4, two: 0, bars: [7] },
    { one: 7, two: 0, bars: [6.25] }, { one: 8, two: 2, bars: [] }, { one: 7, two: 0, bars: [6] },
    { one: 7, two: 2, bars: [] }, { one: 7, two: 0, bars: [3, 3] }, { one: 7, two: 3, bars: [] },
    { one: 4, two: 0, bars: [6] }, { one: 4, two: 2, bars: [] }, { one: 4, two: 0, bars: [3, 3] }, { one: 4, two: 3, bars: [] },
    { one: 10, two: 1, bars: [], estimate: true }, { one: 8, two: 1, bars: [], estimate: true },
    { one: 6, two: 0, bars: [7], wire: 6 }, { one: 4, two: 0, bars: [7], wire: 6 }, { one: 4, two: 0, bars: [7], wire: 6 },
  ],
  '65': [
    { one: 7, two: 0, bars: [7] }, { one: 9, two: 0, bars: [6.25] }, { one: 10, two: 2, bars: [] }, { one: 7, two: 0, bars: [7], estimate: true },
  ],
};
BOTTOM.tkl = BOTTOM['60'];

export function countsFromPlateOptions(family, v = {}) {
  const base = BASE[family];
  if (!base) return null;
  const c = { one: base.one, two: base.two, bars: [], wires: [], estimate: false };
  if (family === 'alice') {
    c.two += 2; // split spacebars: left 2u/2.25u and right 2.75u, both on 2u housings
  } else {
    const b = (BOTTOM[family] ?? [])[Number(v.bottom_row ?? 0)] ?? BOTTOM[family]?.[0];
    if (b) {
      c.one += b.one + b.bars.length; c.two += b.two; c.bars = [...b.bars];
      c.wires = b.bars.map((u) => b.wire ?? u);
      c.estimate ||= !!b.estimate;
    }
  }
  if (family === 'tkl') c.one += v.f_row === '1' ? 16 : 17; // Esc + F1–F12 (+F13) and PrtSc, ScrLk, Pause
  const split = (on) => { if (on) { c.one += 2; c.two -= 1; } };
  split(v.backspace === '1');
  split(family !== 'alice' && v.left_shift === '1');
  split(v.right_shift === '1' || v.right_shift === '2');
  if (v.enter === '1') { c.one += 2; c.two -= 1; c.estimate = true; } // ISO: extra key by Enter, short left Shift
  return c;
}

// The stock-size guess the build planner uses for a board with no layout data.
export function countsFromSize(label) {
  return ({
    '40%': { one: 45, two: 1, bars: [6.25] },
    '60%': { one: 57, two: 4, bars: [6.25] },
    '65%': { one: 64, two: 3, bars: [6.25] },
    '75%': { one: 80, two: 3, bars: [6.25] },
    TKL: { one: 83, two: 4, bars: [6.25] },
    '96%': { one: 92, two: 7, bars: [6.25] },
    'Full size': { one: 97, two: 7, bars: [6.25] },
  })[label] ?? null;
}

// Parts list for a build: [{ type, need, note }]. Options: integrated (plate has housings built
// in), thinPlate (1.2 mm plate: add gaskets), domeWeight.
export function needs(counts, { integrated = false, thinPlate = false, system = 'dynacap' } = {}) {
  const keys = keysOf(counts);
  const bars = counts.bars ?? [];
  const wires = (counts.wires?.length ? counts.wires : bars).map((u) => (u >= 6.75 ? 7 : u >= 6.1 ? 6.25 : u >= 5 ? 6 : 3));
  const out = [];
  if (!integrated) out.push({ type: 'housing1u', need: counts.one });
  out.push({ type: 'slider1u', need: counts.one });
  if (counts.two > 0) {
    if (!integrated) out.push({ type: 'housing2u', need: counts.two });
    out.push({ type: 'slider2u', need: counts.two });
    if (system === 'metapulse') out.push({ type: 'wire2u', need: counts.two }); // MetaPulse sells 2u wires apart from the sliders
  }
  if (bars.length) out.push({ type: 'stab', need: bars.length * 2, note: `${bars.length} spacebar${bars.length > 1 ? 's' : ''}` });
  const bySize = {};
  for (const w of wires) bySize[w] = (bySize[w] ?? 0) + 1;
  for (const [size, n] of Object.entries(bySize)) out.push({ type: 'wire', size: Number(size), need: n });
  out.push({ type: 'domes', need: keys });
  out.push({ type: 'springs', need: keys });
  out.push({ type: 'rings', need: system === 'metapulse' ? 1 : counts.one + counts.two + bars.length * 2, note: system === 'metapulse' ? 'one pack: 120 × 0.5 mm, 5 × 1 mm and spacebar pads' : null });
  if (system === 'metapulse') return out; // 1.2 mm plates: no gaskets; MetaPulse doesn't sell a screw kit
  if (thinPlate) out.push({ type: 'gaskets', need: 1 });
  if (!integrated && counts.two + bars.length > 0) out.push({ type: 'screws', need: 1, note: 'M2 screws for the 2u and stabiliser housings' });
  return out;
}

// ---------- prices

// rates: { perAUD: { USD: 0.64, ... } } (AUD per unit = 1 / perAUD[cur]).
export function toAUD(amount, currency, fx) {
  if (amount == null) return null;
  if (!currency || currency === 'AUD') return amount;
  const r = fx?.perAUD?.[currency];
  return r ? amount / r : null;
}

// Cheapest way to buy `need` pieces from a set of offers that may come in different pack sizes
// (e.g. domes in 18s or 72s): returns { offer, packs, aud } with the lowest AUD total, using one
// offer (no mixing). Offers: [{ pack, aud, available }]. In-stock offers win over sold-out ones.
export function cheapest(offers, need) {
  let best = null;
  for (const o of offers) {
    if (o.aud == null) continue;
    const packs = Math.max(1, Math.ceil(need / (o.pack || 1)));
    const total = packs * o.aud;
    const better = !best || (o.available && !best.offer.available) || (o.available === best.offer.available && total < best.aud - 1e-9);
    if (better) best = { offer: o, packs, aud: total };
  }
  return best;
}

// Loose name match for the board search: "bauer-lite", "Bauer Lite", "BAUER LITE R2".
export const norm = (s) => String(s ?? '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
export function nameScore(query, name) {
  const q = norm(query), n = norm(name);
  if (!q || !n) return 0;
  if (q === n) return 100;
  if (n.startsWith(q) || q.startsWith(n)) return 80;
  const qt = q.split(' '), nt = new Set(n.split(' '));
  const hit = qt.filter((t) => nt.has(t) || [...nt].some((x) => x.length > 2 && (x.startsWith(t) || t.startsWith(x)))).length;
  if (!hit) return n.replace(/ /g, '').includes(q.replace(/ /g, '')) ? 60 : 0;
  return Math.round((hit / Math.max(qt.length, nt.size)) * 70);
}
