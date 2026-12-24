// Shared by the group buy page (src/groupbuys.js) and its updater (tools/update-groupbuys.mjs):
// reading Geekhack thread titles and first posts, working out a group buy's stage, and AUD prices.

export const STATUSES = {
  upcoming: 'Upcoming',
  live: 'Live',
  closed: 'GB closed',
  production: 'In production',
  shipping: 'Shipping',
  complete: 'Complete',
  cancelled: 'Cancelled',
  ic: 'Interest check',
  unknown: 'Check thread',
};

// Keycap profiles, most specific first. James's own profiles are GMK (Cherry/CYL), MTNU, PBS and DCS.
export const PROFILES = [
  { id: 'MTNU', re: /\bMTNU\b/i },
  { id: 'GMK', re: /\bGMK\b|\bCYL\b/i },
  { id: 'DCS', re: /\bDCS\b/i },
  { id: 'PBS', re: /\bPBS\b/i },
  { id: 'SA', re: /\bSA\b/ },
  { id: 'MW', re: /\bMW\b/ },
  { id: 'SWG', re: /\bSWG\b/i },
  { id: 'KKB', re: /\bKKB\b/i },
  { id: 'DSS', re: /\bDSS\b/i },
  { id: 'KAT', re: /\bKAT\b/ },
  { id: 'MT3', re: /\bMT3\b/i },
  { id: 'XDA', re: /\bXDA\b/i },
  { id: 'CRP', re: /\bCRP\b/i },
];
export const MY_PROFILES = ['GMK', 'MTNU', 'DCS'];

// What James tracks (2026-12-19): GMK keycaps (CYL and MTNU) and DCS, and TKL and 60% keyboards. Nothing else.
export const LAYOUTS = ['TKL', '60%'];
// "TKL", "tenkeyless", "80%", "Smurve80", "Code:002 TKL" → TKL; "60%", "CAT 60", "Rin60", "HHKB" → 60%.
// 65%, 75%, 600 mm and the like don't count.
export function layoutOf(text) {
  const s = String(text ?? '');
  if (/\btkl\b|tenkeyless|(?<![\d.])80\s*%|(?<![\d.])(?:80|87|88)(?![\d.%]|\s*(?:mm|g|gf|keys?\b|pcs|units|days|usd|eur|aud|\$|-day|s\b))|[a-z]80\b/i.test(s)) return 'TKL';
  if (/(?<![\d.])60\s*%|hhkb|(?<![\d.])60(?![\d.%]|\s*(?:mm|g|gf|keys?\b|pcs|units|days|usd|eur|aud|\$|-day|s\b))|[a-z]60\b/i.test(s)) return '60%';
  return null;
}
export function inScope(item) {
  if (item.category === 'keycaps') return MY_PROFILES.includes(item.profile);
  if (item.category === 'keyboards') return LAYOUTS.includes(item.layout);
  return false;
}
// "GMK CYL Neon Vice" (Geekhack), "[Pre-order] GMK CYL Gorp R2 Keycaps" (a shop) and "GMK Gorp R2 | 7~14 Dec"
// (KeyAtlas) → one key per set, so every source's listing lands on the same card.
export function matchKey(item) {
  const base = baseName(cleanName(item.name ?? item.title).replace(/,?\s+by\s+.+$/i, '').replace(/\b(\w{3,}[^s\W])s\b/g, '$1').replace(/\b([a-z]{3,}) (\d{2,3})\b/gi, '$1$2'))
    .replace(/\b(keycaps?|keycap set|set|keyboard|kit|keyboard kit|barebones?|group buy|gb|pre ?order|edition|tkl|custom)\b|,/g, '')
    .replace(/\s+/g, ' ').trim();
  const round = roundOf(item.title ?? item.name);
  return `${item.category === 'keycaps' ? item.profile : 'kb'}|${base}|${round}`;
}
// A shop's product title as a set name: "[Group Buy] GMK MTNU 1976" → "GMK MTNU 1976",
// "Neo80v2 Keyboard Kit (Pre-Order)" → "Neo80v2", "GMK Neon Vice (CYL)" → "GMK CYL Neon Vice".
export function cleanName(title) {
  let s = String(title ?? '').replace(/\s+/g, ' ').trim();
  s = s.replace(/^\s*[[(]\s*(?:group[\s-]?buy|gb|pre[\s-]?orders?|extras|in[\s-]?stock|ic|keyboards?|keycaps?|keyboard kit)\s*[\])]\s*[-–:]?\s*/i, '');
  s = s.replace(/\s*[[(]\s*(?:group[\s-]?buy|gb|pre[\s-]?orders?|preorder)\s*[\])]\s*/gi, ' ');
  s = s.replace(/^\s*(?:group[\s-]?buy|gb|pre[\s-]?order)\s*[:–-]\s*/i, '');
  if (/^GMK\b/i.test(s) && /\(CYL\)/i.test(s)) s = s.replace(/\s*\(CYL\)/i, '').replace(/^GMK\s+/i, 'GMK CYL ');
  s = s.replace(/\s*[-–|]?\s*\b(?:group[\s-]?buy|pre[\s-]?order)\s*$/i, '');
  s = s.replace(/\s+(?:keycaps?|keycap set)\b(?=\s+R\d)/i, '');
  s = s.replace(/\s+(?:keycaps?|keycap set|keyboard kit|keyboard|barebones? kit|kit)\s*$/i, '');
  return s.replace(/\s+/g, ' ').trim();
}

// Oceania vendors (ship from Australia or New Zealand).
const OCE_VENDORS = /keebz\s*n\s*cables?|switchkeys|daily\s*clack|toro\s*studio|kebo|ilumkb\.com\.au|aeboards|dangkeebs|unikeys\s*oce/i;
export const isOceania = (v) => /\b(OCE|OCEANIA|AU|AUS|AUSTRALIA|NZ|ANZ)\b/i.test(v.region ?? '') || OCE_VENDORS.test(v.name ?? '');

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
const DAY = '(\\d{1,2})(?:st|nd|rd|th)?';
const YEAR = '(?:,?\\s*(\\d{4}))?';
const monthIndex = (m) => MONTHS.indexOf(m.slice(0, 3).toLowerCase());
const iso = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

// Every date in a piece of text, in order: "Nov 18", "18th November 2026", "12/9/26", "31/8/2026".
// Numeric dates are read month-first (US style, as most Geekhack posts are) unless the first number is over 12.
function dateTokens(text, dayFirst = false) {
  const out = [];
  const add = (index, length, m, d, y) => { if (m >= 0 && d >= 1 && d <= 31) out.push({ index, end: index + length, m, d, y: y ? Number(y) : null }); };
  const res = [
    [new RegExp(`\\b${MONTH}\\s+${DAY}\\b${YEAR}`, 'gi'), (x) => add(x.index, x[0].length, monthIndex(x[1]), Number(x[2]), x[3])],
    [new RegExp(`\\b${DAY}(?:\\s+of)?\\s+${MONTH}\\b${YEAR}`, 'gi'), (x) => add(x.index, x[0].length, monthIndex(x[2]), Number(x[1]), x[3])],
    [/\b(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})\b/g, (x) => {
      let [a, b] = [Number(x[1]), Number(x[2])];
      const y = x[3].length === 2 ? 2000 + Number(x[3]) : Number(x[3]);
      if (a > 12 || (dayFirst && b <= 12)) [a, b] = [b, a];
      add(x.index, x[0].length, a - 1, b, y);
    }],
    [/\b(20\d\d)-(\d\d)-(\d\d)\b/g, (x) => add(x.index, x[0].length, Number(x[2]) - 1, Number(x[3]), x[1])],
  ];
  for (const [re, fn] of res) for (const x of text.matchAll(re)) fn(x);
  // drop tokens that overlap an earlier, longer one ("18th November 2026" also matches "November 2026"? no, but be safe)
  out.sort((a, b) => a.index - b.index || b.end - a.end);
  return out.filter((t, i) => !out.slice(0, i).some((u) => t.index < u.end));
}

// Fill in missing years: a date without one is taken to be within ~8 months after the reference date
// (when the thread was posted), or in the same year if it's just before it.
function withYear(t, ref) {
  if (t.y) return t;
  const r = new Date(ref);
  let y = r.getUTCFullYear();
  const delta = (t.m - r.getUTCMonth()) * 31 + (t.d - r.getUTCDate());
  if (delta < -120) y += 1;
  return { ...t, y };
}

// A group buy's dates from a title or a line of text. Returns { start, end } as ISO dates (either may be null).
export function parseDates(text, ref = new Date(), dayFirst = false) {
  if (!text) return { start: null, end: null };
  // numeric dates: if reading them month-first gives a backwards or months-long range, read them day-first
  if (!dayFirst && /\d{1,2}\/\d{1,2}\/\d{2}/.test(String(text))) {
    const r = parseDates(text, ref, true);
    const us = parseDatesOnce(text, ref, false);
    const span = (x) => (x.start && x.end ? (new Date(x.end) - new Date(x.start)) / 864e5 : null);
    const bad = (x) => span(x) != null && (span(x) < 0 || span(x) > 100);
    return bad(us) && !bad(r) ? r : us;
  }
  return parseDatesOnce(text, ref, dayFirst);
}
function parseDatesOnce(text, ref, dayFirst) {
  const s = String(text);
  // "Dec 8 - 22", "5 to 23 November 2026": a bare day on one side of a range
  const bare = [
    [new RegExp(`\\b${MONTH}\\s+${DAY}\\s*(?:-|–|—|to|until|till)\\s*(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s*\\/)${YEAR}`, 'i'), (x) => [
      { m: monthIndex(x[1]), d: Number(x[2]), y: x[4] ? Number(x[4]) : null },
      { m: monthIndex(x[1]), d: Number(x[3]), y: x[4] ? Number(x[4]) : null }]],
    [new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:-|–|—|to|until|till)\\s*${DAY}\\s+${MONTH}${YEAR}`, 'i'), (x) => [
      { m: monthIndex(x[3]), d: Number(x[1]), y: x[4] ? Number(x[4]) : null },
      { m: monthIndex(x[3]), d: Number(x[2]), y: x[4] ? Number(x[4]) : null }]],
  ];
  const toks = dateTokens(s, dayFirst);
  let pair = null;
  if (toks.length < 2) for (const [re, fn] of bare) { const x = s.match(re); if (x) { pair = fn(x); break; } }
  if (pair) {
    const [a, b] = pair.map((t) => withYear(t, ref));
    return { start: iso(a.y, a.m, a.d), end: iso(b.y, b.m, b.d) };
  }
  if (!toks.length) return { start: null, end: null };
  // a range: two dates joined by -, to, until, through
  for (let i = 0; i + 1 < toks.length; i++) {
    const between = s.slice(toks[i].end, toks[i + 1].index);
    if (/^\s*(?:-|–|—|~|to|and|until|till?|through|thru)\s*$/i.test(between)) {
      let a = toks[i], b = toks[i + 1];
      // "October 8th - November 2nd, 2026": the year written once at the end applies to both
      if (!a.y && b.y) a = { ...a, y: b.y - (a.m > b.m ? 1 : 0) };
      a = withYear(a, ref); b = withYear(b, ref);
      if (!toks[i + 1].y && b.m < a.m) b = { ...b, y: a.y + 1 };
      return { start: iso(a.y, a.m, a.d), end: iso(b.y, b.m, b.d) };
    }
  }
  const t = withYear(toks[0], ref);
  const before = s.slice(Math.max(0, toks[0].index - 24), toks[0].index);
  if (/(ends?|ending|until|till?|live to|open to|closes?|closing|through|thru|to)\s*(on)?\s*$/i.test(before)) return { start: null, end: iso(t.y, t.m, t.d) };
  if (/(starts?|starting|opens?|from|live|live on|on|begins?)\s*$/i.test(before)) return { start: iso(t.y, t.m, t.d), end: null };
  return { start: null, end: null };
}

// Stage words in a title or update ("Shipping to vendors!", "MoQ reached!", "[COMPLETED]").
export function statusHint(text) {
  const s = String(text ?? '').toLowerCase();
  if (/cancel+ed|cancel+ation|\bcancel\b/.test(s)) return 'cancelled';
  if (/\b(completed?|fulfill?ed|fulfilment complete|fin\.?|all shipped|delivered to customers)\b/.test(s) && !/production complete/.test(s)) return 'complete';
  if (/shipping|shipped|delivering|deliver(ed|ing) to vendors|now delivering|arrived|in stock|units are being delivered|production complete/.test(s)) return 'shipping';
  if (/production|moq (reached|met|hit)|gb successful|will be made|confirmed/.test(s)) return 'production';
  if (/\b(gb |group buy )?(closed|ended|over)\b/.test(s)) return 'closed';
  if (/\blive\b|now open|orders (now )?open|open now/.test(s)) return 'live';
  return null;
}

// "[GB] GMK CYL Neon Vice | Nov 18 - Dec 15" → { kind: 'GB', name: 'GMK CYL Neon Vice', note: 'Nov 18 - Dec 15', profile: 'GMK', ... }
export function parseTitle(title, ref = new Date()) {
  const raw = String(title ?? '').trim();
  const tag = raw.match(/^\s*[[(]\s*(GB|Pre[\s-]?orders?|Extras|IC|In[\s-]?stock)\s*[\])]\s*[-–:]?\s*/i);
  const kind = !tag ? null : /pre/i.test(tag[1]) ? 'Pre-order' : /extra/i.test(tag[1]) ? 'Extras' : tag[1].toUpperCase() === 'IC' ? 'IC' : /stock/i.test(tag[1]) ? 'In stock' : 'GB';
  let rest = tag ? raw.slice(tag[0].length) : raw;
  // the set's name ends at " | ", " - ", " – ", or a bracketed note
  const cut = rest.search(/\s+[|–—-]\s+|\s*\|\s*|\s+[[(]/);
  let name = cut > 0 ? rest.slice(0, cut) : rest;
  let note = cut > 0 ? rest.slice(cut).replace(/^\s*[|–—-]\s*/, '').trim() : '';
  name = name.replace(/[.!]+$/, '').trim();
  // "SENSY Seal80 DCS Night Special Edition Barebone Kit" is a board named after a DCS set, not keycaps
  const board = /\b(barebones?|keyboard)\b/i.test(raw) && !/keycaps?|keyset/i.test(raw) && layoutOf(raw);
  const profile = board ? null : PROFILES.find((p) => p.re.test(name))?.id ?? null;
  const layout = profile ? null : layoutOf(raw);
  // parts and extras for a board aren't the board: "Neo80v2 Spare Parts", "DC60 EC PCB", "Cat 60 PCB"
  const part = /\b(pcbs?|plates?|spare parts?|parts|case only|(?:top|bottom) case|foams?|weights?|stabili[sz]ers?|stabs|switch(es)?|desk ?mats?|desk ?pads?|artisans?|cables?|dynapak|conversion kit|add-?ons?|extras?|accessor(y|ies)|wrist ?rest)\b/i.test(name)
    && !/\bkeyboard kit\b|\bbarebones?\b/i.test(name);
  const category = profile && !/\b(desk ?mats?|desk ?pads?|artisans?|cables?)\b/i.test(name) || !part && /keyset|keycap|novelt/i.test(raw) ? 'keycaps'
    : part ? 'parts'
    : layout || /keyboard|\d{2,3}\s*%|\btkl\b|pcb|numpad|ergo|split|\b(f|ssk)\d{2,3}\b|model f|beam spring|alps|wob|ec\b/i.test(raw) ? 'keyboards' : 'other';
  return { kind, name, note, profile, layout, category, status: statusHint(note || raw), ...parseDates(note || raw, ref) };
}

// Strip GMK/CYL/MTNU/profile words and round markers, for matching a set to the 3D viewer's library.
export function baseName(name) {
  return String(name ?? '').replace(/\b(GMK|CYL|MTNU|DCS|PBS|SA|MW|SWG|KKB|DSS)\b/gi, '')
    .replace(/\b(R\d|round\s*\d+)\b/gi, '').replace(/[^a-z0-9]+/gi, ' ').trim().toLowerCase();
}
export function roundOf(text) {
  const m = String(text ?? '').match(/\b(?:R|round\s*)(\d)\b/i);
  return m ? Number(m[1]) : 1;
}
// The viewer's GMK set id for a group buy, if the 3D viewer has that colourway.
export function viewerSetFor(item, sets) {
  if (item.profile !== 'GMK' && item.profile !== 'MTNU') return null;
  const base = baseName(item.name);
  if (!base) return null;
  const round = roundOf(item.title ?? item.name);
  const same = sets.filter((s) => baseName(s.name) === base);
  if (!same.length) return null;
  return (same.find((s) => roundOf(s.name) === round) ?? same.sort((a, b) => roundOf(b.name) - roundOf(a.name))[0]).id;
}

// ---- prices ----
// A dollar sign counts with the letters before it: "US$" isn't Singapore's "S$", nor "CA$" Australia's "A$", and
// one with other letters ("NT$") isn't read as US dollars.
const CURRENCIES = [
  ['AUD', /(?<![a-z])AU?\$|\bAUD\b/i],
  ['CAD', /(?<![a-z])CA?\$|\bCAD\b/i],
  ['SGD', /(?<![a-z])SG?\$|\bSGD\b/i],
  ['HKD', /(?<![a-z])HK\$|\bHKD\b/i],
  ['EUR', /€|\bEUR\b|\beuros?\b/i],
  ['GBP', /£|\bGBP\b/i],
  ['CNY', /¥|\bCNY\b|\bRMB\b/i],
  ['KRW', /₩|\bKRW\b/i],
  ['USD', /(?<![a-z])(?:US)?\$|\bUSD\b/i],
];
export function currencyOf(text) { return CURRENCIES.find(([, re]) => re.test(text))?.[0] ?? null; }
const SYMBOL = { USD: 'US$', EUR: '€', GBP: '£', CAD: 'C$', SGD: 'S$', HKD: 'HK$', CNY: '¥', KRW: '₩', AUD: 'A$' };
export const money = (n, currency) => `${SYMBOL[currency] ?? `${currency} `}${n % 1 ? n.toFixed(2) : n}`;

// Kits and prices from a first post's text: lines like "Base Kit - $140", "Novelties: 60 USD", "TKL Base €109".
export function parseKits(text) {
  const kits = [];
  const fallback = currencyOf(text) ?? 'USD';
  for (const line of String(text ?? '').split(/\n+/)) {
    const m = line.match(/^\s*[-•*]?\s*([A-Za-z0-9][\w &+/'().-]{1,40}?)\s*(?:kit)?\s*(?:[:–—-]|\s)\s*((?:US|AU?|CA?|SG?|HK)?\$|€|£|¥)?\s*(\d{1,3}(?:[.,]\d{1,2})?)\s*(USD|EUR|GBP|AUD|CAD|SGD|CNY|euros?|€|£)?(?![\w%])(?!\s*(?:%|mm|u\b|keys|caps|pcs|units|sets|kits|moq))/i);
    if (!m || (!m[2] && !m[4])) continue;
    const name = m[1].replace(/\s*(kit|price)\s*$/i, '').trim();
    if (/moq|shipping|vat|deposit|limit|total|sold|pricing|price|bundle|orders?$|^(from|starting|starts|only|just|now|up to)\b/i.test(name) || name.length > 32) continue;
    const amount = Number(m[3].replace(',', '.'));
    if (!(amount >= 3 && amount <= 600)) continue;
    kits.push({ name: /kit$/i.test(name) ? name : `${name}`, price: amount, currency: currencyOf(`${m[2] ?? ''} ${m[4] ?? ''}`) ?? fallback });
  }
  return kits;
}
export const isBaseKit = (name) => /base|value|core|mono ?kit|all[- ]in[- ]one|^100%|grand/i.test(name ?? '');
export function baseKit(kits) {
  if (!kits?.length) return null;
  return kits.find((k) => k.price != null && isBaseKit(k.name)) ?? kits.find((k) => k.price != null) ?? null;
}

// fx.perAUD: { USD: 0.644, EUR: 0.601, ... } (how much of each currency one Australian dollar buys)
export function toAUD(price, currency, fx) {
  if (price == null) return null;
  if (!currency || currency === 'AUD') return price;
  const rate = fx?.perAUD?.[currency];
  return rate ? price / rate : null;
}
// "A$248", or the price as it's given when there's no rate for its currency
export function audText(p, fx) {
  const a = toAUD(p.price, p.currency, fx);
  return a == null ? money(p.price, p.currency) : `A$${Math.round(a)}`;
}
// "Base" → "Base kit", "Base (40s)" → "Base kit (40s)", "MX Base" → "MX Base kit"
const kitLabel = (n) => (/kit\b/i.test(n) ? n : n.replace(/^([^(]*?)(\s*\(.*)?$/, (_, a, b) => `${a} kit${b ?? ''}`));

// The price a card leads with: a board's hand-checked one (item.checked, from the build planner's prices), else what a
// shop charges for the base kit or the whole board (an Oceania shop's if one sells it, otherwise the cheapest), else
// the thread's or tracker's. { price, currency, before, after, shop }: "From" A$431 "for a complete kit at Thocc Exchange".
export function priceOf(item, fx) {
  const c = item.checked;
  if (c) {
    const parts = c.parts && new Intl.ListFormat('en-AU').format(c.parts);
    return { price: c.price, currency: c.currency, shop: c.shop, before: c.built ? '' : 'From ',
      after: c.built ? ` built keyboard at ${c.shop}` : !parts ? ` for a complete kit at ${c.shop}`
        : c.kit ? ` with ${parts} at ${c.shop} (${audText({ ...c, price: c.kit }, fx)} without)` : ` at ${c.shop}, without ${parts}` };
  }
  const keycaps = item.category === 'keycaps';
  const shops = shopsOf(item).filter((s) => s.price && s.available !== false && (keycaps ? s.base : !s.part));
  const near = shops.filter(isOceania);
  const best = (near.length ? near : shops).sort((a, b) => (toAUD(a.price, a.currency, fx) ?? Infinity) - (toAUD(b.price, b.currency, fx) ?? Infinity))[0];
  if (best) return { ...best, shop: best.name, before: keycaps ? '' : 'From ', after: keycaps ? ` base kit at ${best.name}` : ` at ${best.name}, may leave out parts` };
  const kit = baseKit(item.kits);
  return kit && { ...kit, before: kit.name === 'From' ? 'From ' : '', after: kit.name === 'From' ? '' : ` ${kitLabel(kit.name)}` };
}

// ---------- Closing times in Sydney (James, 2026-12-22) ----------
// Sources give a closing date and hardly ever a time, so a shop's date is taken to end at midnight where
// the shop is. A region that covers several time zones lists the one where the day ends first, whose time is
// shown, and the one where it ends last, which keeps a buy listed until it can't still be open.
const REGION_ZONES = [
  [/\b(AU|AUS|AUSTRALIA|OCE|OCEANIA|ANZ)\b/, 'Australia/Sydney', 'Australia/Perth'],
  [/\b(NZ|NEW ZEALAND)\b/, 'Pacific/Auckland'],
  [/\b(KR|KOREA|JP|JAPAN)\b/, 'Asia/Seoul'],
  [/\b(CN|CHINA|HK|HONG KONG|TW|TAIWAN|SG|SGP|SINGAPORE|MY|MALAYSIA|PH|PHILIPPINES)\b/, 'Asia/Shanghai'],
  [/\b(TH|THAILAND|VN|VIETNAM|ID|INDONESIA)\b/, 'Asia/Bangkok'],
  [/\bSEA\b/, 'Asia/Shanghai', 'Asia/Bangkok'],
  [/\bASIA\b/, 'Asia/Seoul', 'Asia/Kolkata'],
  [/\b(IN|INDIA)\b/, 'Asia/Kolkata'],
  [/\b(ME|MIDDLE EAST|UAE)\b/, 'Asia/Dubai', 'Asia/Riyadh'],
  [/\b(TR|TURKEY)\b/, 'Europe/Istanbul'],
  [/\b(EU|EUROPE|DE|GERMANY|FR|FRANCE|NL|NETHERLANDS|BE|BELGIUM|ES|SPAIN|IT|ITALY|PL|POLAND)\b/, 'Europe/Berlin'],
  [/\b(UK|GB|UNITED KINGDOM|ENGLAND)\b/, 'Europe/London'],
  [/\b(US|USA|UNITED STATES|CA|CANADA|NA|NORTH AMERICA)\b/, 'America/New_York', 'America/Los_Angeles'],
];
const LAST_ZONE = 'America/Los_Angeles'; // for a shop whose country isn't known
const SYDNEY = 'Australia/Sydney';
const zonesOf = (region) => REGION_ZONES.filter(([re]) => re.test(String(region ?? '').toUpperCase())).flatMap(([, ...zones]) => zones);

// What a clock in a time zone shows at a moment, as a Date whose UTC fields are that clock's.
const clocks = new Map();
function clockIn(zone, at) {
  if (!clocks.has(zone)) clocks.set(zone, new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  const p = Object.fromEntries(clocks.get(zone).formatToParts(at).map((x) => [x.type, Number(x.value)]));
  return new Date(Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second));
}
// The moment a clock in a time zone shows an hour of a date; hour 24 is the midnight that ends it.
const moments = new Map();
export function clockTime(date, hour, zone = SYDNEY) {
  const key = `${date} ${hour} ${zone}`;
  if (!moments.has(key)) {
    const [y, m, d] = date.split('-').map(Number); // "31 Nov" in a post is 1 December here, in every browser
    const wanted = Date.UTC(y, m - 1, d, hour);
    const guess = 2 * wanted - clockIn(zone, wanted); // an hour out if the clocks change in between, so check it
    moments.set(key, new Date(guess + (wanted - clockIn(zone, guess))));
  }
  return moments.get(key);
}
export const sydneyToday = (now = new Date()) => clockIn(SYDNEY, now).toISOString().slice(0, 10);
// A moment in Sydney: { date: '2026-12-23', day: 'Wed 23 Dec', time: '4 pm', text: '4 pm Wed 23 Dec' }. Midnight
// is the end of the day before, so a Sydney shop's date stays its own: { ..., time: null, text: 'end of Fri 8 Jan' }.
export function sydneyTime(at) {
  const c = clockIn(SYDNEY, at);
  const [h, m] = [c.getUTCHours(), c.getUTCMinutes()];
  const time = h || m ? `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}` : null;
  if (!time) c.setUTCDate(c.getUTCDate() - 1);
  const [weekday, , month] = c.toUTCString().split(/,? /);
  const day = `${weekday} ${c.getUTCDate()} ${month}`;
  return { date: c.toISOString().slice(0, 10), day, time, text: time ? `${time} ${day}` : `end of ${day}` };
}

// Every shop selling a buy, one row each, from shop listings, the trackers' vendor lists and the thread's.
export function shopsOf(item) {
  const rows = new Map();
  const key = (n) => String(n ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const l of item.listings ?? []) {
    const had = rows.get(key(l.shop));
    if (had && (had.price || !l.price)) { had.end ??= l.end; continue; }
    rows.set(key(l.shop), { name: l.shop, region: l.region, url: l.url, price: l.price, currency: l.currency, base: l.base, part: l.part, available: l.available, end: l.end ?? had?.end });
  }
  for (const v of item.vendors ?? []) if (!rows.has(key(v.name))) rows.set(key(v.name), { name: v.name, region: v.region, url: v.url });
  return [...rows.values()];
}
// Those shops with when each closes, estimated: `at` is the time to show (null when the shop's country isn't
// known) and `latest` the last moment it can still be open. Some shops give a closing date of their own.
export function closings(item) {
  return shopsOf(item).map((s) => {
    const end = item.end ? s.end ?? item.end : null;
    const ends = end ? zonesOf(s.region).map((zone) => clockTime(end, 24, zone)).sort((a, b) => a - b) : [];
    return { ...s, end, at: ends[0] ?? null, latest: ends.at(-1) ?? (end && clockTime(end, 24, LAST_ZONE)) };
  });
}
// Whether a buy's closing date has ended at every shop, and wherever it ends last if it's later than all of theirs.
function closedEverywhere(item, now) {
  const shops = closings(item);
  return shops.every((s) => s.latest <= now)
    && (shops.some((s) => s.end >= item.end) || clockTime(item.end, 24, LAST_ZONE) <= now);
}
// The shops with an estimated closing time, first to close first, without sold-out ones unless they all are.
export function closingShops(item) {
  const known = closings(item).filter((s) => s.at).sort((a, b) => a.at - b.at);
  const selling = known.filter((s) => s.available !== false);
  return selling.length ? selling : known;
}
// The closing time to show for a buy: an Oceania shop's if one sells it, otherwise that of the shop it links to,
// otherwise the first to close. Once that shop has closed, the last one still open.
// { ...shop, at, sydney, others }: `others` is when the last shop closes, if later. Null when no shop's country is known.
export function closing(item, now = new Date()) {
  const shops = closingShops(item);
  if (!shops.length) return null;
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return null; } };
  const last = shops.at(-1);
  let shop = shops.find(isOceania) ?? shops.find((s) => s.url && host(s.url) === host(item.url)) ?? shops[0];
  if (shop.at <= now) shop = shops.findLast((s) => s.at > now && isOceania(s)) ?? last;
  return { ...shop, sydney: sydneyTime(shop.at), others: last.at > shop.at ? sydneyTime(last.at) : null };
}
// The day a buy closes in Sydney, or the date its sources give when there's no estimate.
export const closesOn = (item, now = new Date()) => closing(item, now)?.sydney.date ?? item.end ?? null;

// The stage to show today: a "live" buy whose closing date has ended at every shop is closed, one that hasn't
// started is upcoming.
export function statusNow(item, now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  let s = item.status ?? 'unknown';
  const over = item.end && closedEverywhere(item, now);
  if (s === 'ic') return item.start && item.start <= today && !over ? 'live' : item.start && item.start > today ? 'upcoming' : 'ic';
  if ((s === 'live' || s === 'unknown' || s === 'upcoming') && item.start && item.start > today) s = 'upcoming';
  else if ((s === 'live' || s === 'upcoming' || s === 'unknown') && over) s = 'closed';
  else if ((s === 'upcoming' || s === 'unknown') && item.start && item.start <= today) s = 'live';
  // A Geekhack thread still titled "live", or a shop page still titled group buy, with no end date and no tracker
  // listing it, that started two months ago has almost certainly closed: shops leave old group buy pages up for
  // backorders and extras (KBDfans' GMK CYL Gonzales opened in May 2026; KLC's Stinga 60 was a 48-hour raffle).
  const own = (x) => x === 'geekhack' || String(x).startsWith('shop:');
  if (s === 'live' && !item.end && item.kind !== 'Pre-order' && (item.sources ?? [item.source]).every(own)) {
    const began = item.start ?? item.postedAt;
    if (began && (now - new Date(began)) / 864e5 > 60) s = 'closed';
  }
  return s;
}
// What the tracker lists (James, 2026-12-21): group buys that are open or about to open, and interest checks.
// Not pre-orders, extras or in-stock sales, and nothing that has closed, is in production or shipping, or is
// finished or cancelled. A Geekhack thread whose stage can't be read counts while it's under a month old.
const NOT_GROUP_BUYS = ['Pre-order', 'Extras', 'In stock'];
export function onTracker(item, now = new Date()) {
  if (NOT_GROUP_BUYS.includes(item.kind)) return false;
  const s = statusNow(item, now);
  if (s === 'unknown') return !!item.postedAt && (now - new Date(item.postedAt)) / 864e5 <= 30;
  return s === 'upcoming' || s === 'live' || s === 'ic';
}
export const OPEN = ['upcoming', 'live'];
export const SOON = ['ic'];
export const UNDERWAY = ['closed', 'production', 'shipping'];
export const DONE = ['complete', 'cancelled'];
