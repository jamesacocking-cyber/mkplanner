// The switch tracker's data (data/switches/tactile.json) has one entry per shop listing.
// This groups listings of the same switch across shops, so a page can show one card per switch
// with every shop's price and stock. Used by switches.html, the build planner, the sound test
// library and the hub.

export const DATA_URL = 'data/switches/tactile.json';
export const NEW_DAYS = 45;
const DAY = 86400e3;

// Shop order for picking a group's name, photo and specs: fullest listings first.
const SHOP_ORDER = ['unikeys', 'knc', 'switchkeys', 'cafege', 'ktechs', 'milktooth'];

// Makers, collab partners and shops: left out of a switch's identity, because shops don't
// agree on them ("Wingtree x Yowzers Bluebell" at one, "Wingtree Bluebell" at another).
const MAKERS = new Set(`gateron kailh durock jwk hmx wingtree akko outemu ttc cherry tecsee bsun haimu ktt kttx everglide
  zeal zealpc zealio invokeys wuque ws lichicx gazzew keygeek huano aflion leobog jerrzi geonworks geon sillyworks siliworks
  yowzers zuoce studio mmd c c3 c3equalz equalz tkc jwick tangerine keebzncables knc clickpig swk swagkeys cidoo raesha lumia unikeys cafege
  switchkeys ktechs milktooth grey greyswitch novelkeys nk drop kbdfans epomaker hippo bobagum boba lcet sp star spstar hmx
  dareu sarokeys ajazz glorious tealios mode thic thock keychron owlab owl haimu hyperx razer f row frow ktechs`.split(/\s+/).filter(Boolean));
const NOISE = new Set(['switch', 'switches', 'tactile', 'tactiles', 'mechanical', 'keyboard', 'factory', 'lubed', 'prelubed', 'pre', 'lube',
  'pcs', 'pack', 'x', 'the', 'and', 'edition', 'new', 'in', 'stock', 'order', 'restock', 'version']);
const NUMWORD = /^x?\d+(pcs|g|gf)?$/;
// Words too common to name a switch on their own ("Durock Medium", "Cherry Brown").
const PLAIN = new Set(['light', 'medium', 'heavy', 'silent', 'brown', 'clear', 'white', 'black', 'red', 'blue', 'green', 'yellow',
  'pink', 'purple', 'orange', 'grey', 'gray', 'gold', 'silver', 'mx', 'mx2a', 'pro', 'max', 'mini', 'v2', 'v3', 'v4', 'ergo', 'u4t', 'type']);

const tokens = (s) => String(s ?? '').toLowerCase()
  .replace(/\[[^\]]*\]|\([^)]*pcs\)/g, ' ')
  .replace(/v\s?(\d)(\.0)?\b/g, 'v$1') // "V 2.0" → v2
  .replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);

// A plural is the same word ("Hollow Tips" at one shop, "Hollow Tip" at another); "Lotus", "Glass" and makers stay.
const stem = (w) => w.length > 3 && w.endsWith('s') && !/(ss|us|is|os)$/.test(w) && !MAKERS.has(w) ? w.slice(0, -1) : w;

function nameKey(item) {
  const all = tokens(item.name).filter((w) => !NOISE.has(w) && !NUMWORD.test(w));
  const maker = new Set([...MAKERS, ...tokens(item.vendor)]);
  const own = all.filter((w) => !maker.has(w));
  // "Durock Medium" → keep the maker, or every maker's "Medium" would merge
  const words = own.some((w) => !PLAIN.has(w)) ? own : all;
  return [...new Set(words.map(stem))].sort().join(' ') || String(item.id);
}

// Switches a shop names its own way, checked by hand against the listings' specs and text:
// [that shop's name, the name the other shops use].
const SAME_SWITCH = [
  ['WingTree Golden Apple V2 PEI', 'Wingtree Golden Apple V2'], // Keebz N Cables adds the housing material
  ['Akko Lavender Pro V3', 'Akko V3 Lavender Purple Pro'], // Ktechs leaves out "Purple"
];
const ALIAS = new Map(SAME_SWITCH.map(([a, b]) => [nameKey({ name: a }), nameKey({ name: b })]));

// The identity of a switch: the distinctive words of its name, in any order.
export function groupKey(item) {
  const key = nameKey(item);
  return ALIAS.get(key) ?? key;
}

// A switch by its id, also for an id saved before a naming rule changed ("hollow tips" → "hollow tip").
export function findGroup(list, id) {
  if (id == null) return undefined;
  const loose = (k) => String(k).split(' ').map(stem).sort().join(' ');
  const want = loose(id);
  return list.find((g) => g.id === id) ?? list.find((g) => loose(g.id) === want || g.id === ALIAS.get(want));
}

// AUD for an amount in a shop's currency, with the rates from the data file.
export function toAud(amount, currency, fx) {
  if (amount == null) return null;
  if (!currency || currency === 'AUD') return amount;
  const rate = fx?.rates?.[currency] ?? (currency === 'USD' ? fx?.AUD : null);
  return rate ? amount * rate : null;
}

// What one switch costs, or null when the shop doesn't say how many a pack holds.
export const perSwitchAud = (offer, fx) => {
  const a = toAud(offer.price, offer.currency, fx);
  return a == null || !offer.pack ? null : a / offer.pack;
};

// Best offer first: in stock, then cheapest per switch, with unknown pack sizes last.
export const byOffer = (fx) => (a, b) => Number(b.available) - Number(a.available)
  || (perSwitchAud(a, fx) ?? 1e6) - (perSwitchAud(b, fx) ?? 1e6);

// When a listing counts as new: the shop's own publish date, or (for shops that don't give one)
// the day this tracker first saw it, unless that was the shop's very first check.
export function listedAt(item, shops) {
  if (item.publishedAt) return item.publishedAt;
  const seeded = shops?.[item.shop]?.seededOn;
  return item.firstSeen && item.firstSeen !== seeded ? item.firstSeen : null;
}

// The makers a listing names ("Haimu Sea Salt" → haimu), so "Haimu Sea Salt" and "MMD Sea Salt"
// stay apart while "Durock T1" and a bare "T1" still meet.
// F-ROW is Keebz N Cables' own label: its Hollow Tips is the BSUN Hollow Tip other shops sell.
const SHOP_WORDS = new Set(['keebzncables', 'knc', 'cafege', 'switchkeys', 'ktechs', 'milktooth', 'unikeys', 'keebz', 'cables', 'n', 'f', 'row', 'frow']);
// Only the name counts: shops fill the vendor field loosely (Ktechs lists Emogogo under "Durock/JWK").
function makersOf(item) {
  return new Set(tokens(item.name).filter((w) => MAKERS.has(w) && !SHOP_WORDS.has(w)));
}
const compatible = (a, b) => !a.size || !b.size || [...a].some((w) => b.has(w));

// Brands James isn't interested in (2026-12-24): left out of the tracker, the build planner and the
// home page, and the stock update stops collecting them. Words as they appear in names and maker fields.
export const EXCLUDED_BRANDS = ['Gateron', 'Gazzew', 'Invyr', 'Cherry', 'Wuque Studio', 'Outemu'];
const EXCLUDED = new Set(['gateron', 'gazzew', 'invyr', 'cherry', 'wuque', 'ws', 'outemu']);

// True for a listing from one of those brands: the name leads with the brand or names it in a collab
// ("Sillyworks x Gateron Type R"), or the name names no other maker and the brand turns up in the name
// or the maker field (Ktechs lists Cherry's "Ergo Clear" with no brand in the name). A switch from
// another maker that only borrows the word ("HMX Cherry Blossom") stays.
export function isExcludedBrand(item) {
  const name = tokens(item.name || item.title);
  if (EXCLUDED.has(name[0]) || name.some((w, k) => EXCLUDED.has(w) && (name[k - 1] === 'x' || name[k + 1] === 'x'))) return true;
  if (name.some((w) => MAKERS.has(w) && !SHOP_WORDS.has(w) && !EXCLUDED.has(w))) return false;
  return [...name, ...tokens(item.vendor), ...tokens(item.specs?.manufacturer)].some((w) => EXCLUDED.has(w));
}

export function groupSwitches(data) {
  const fx = data.fx;
  const groups = new Map();
  const clusters = new Map(); // key → [{ makers, id }]
  for (const i of (data.items ?? []).filter((i) => !isExcludedBrand(i))) {
    const base = groupKey(i);
    const makers = makersOf(i);
    const list = clusters.get(base) ?? [];
    let hit = list.find((c) => compatible(c.makers, makers));
    if (!hit) { hit = { makers: new Set(), id: list.length ? `${base} ${[...makers].sort().join(' ')}` : base }; list.push(hit); clusters.set(base, list); }
    for (const w of makers) hit.makers.add(w);
    if (!groups.has(hit.id)) groups.set(hit.id, []);
    groups.get(hit.id).push(i);
  }
  const rank = (o) => (o.gone ? 100 : 0) + SHOP_ORDER.indexOf(o.shop);
  return [...groups].map(([key, list]) => {
    const offers = [...list].sort((a, b) => rank(a) - rank(b));
    const live = offers.filter((o) => !o.gone);
    const lead = live[0] ?? offers[0];
    const specs = {};
    for (const o of offers) for (const [k, v] of Object.entries(o.specs ?? {})) if (v && !specs[k]) specs[k] = v;
    const richest = [...offers].sort((a, b) => Object.keys(b.specs ?? {}).length - Object.keys(a.specs ?? {}).length)[0];
    const videos = [];
    for (const o of offers) for (const v of o.videos ?? []) if (!videos.some((w) => w.id === v.id)) videos.push(v);
    // star ratings from every shop, weighted by how many reviews each has
    const rated = offers.filter((o) => o.rating?.count);
    const count = rated.reduce((s, o) => s + o.rating.count, 0);
    const rating = count ? { value: rated.reduce((s, o) => s + o.rating.value * o.rating.count, 0) / count, count, shops: rated.length } : null;
    const dates = offers.map((o) => listedAt(o, data.shops)).filter(Boolean).sort();
    const cheapest = live.filter((o) => toAud(o.price, o.currency, fx) != null).sort(byOffer(fx))[0] ?? null;
    return {
      key,
      id: key,
      name: lead.name,
      vendor: offers.find((o) => o.vendor)?.vendor ?? '',
      image: offers.find((o) => o.image)?.image ?? null,
      specs,
      overview: richest.overview,
      videos,
      rating,
      writeup: offers.find((o) => o.writeup)?.writeup ?? null,
      listedAt: dates[0] ?? null,
      publishedAt: dates[0] ?? null,
      offers,
      available: live.some((o) => o.available),
      gone: !live.length,
      cheapest,
      url: (cheapest ?? lead).url,
    };
  });
}

export const isNewGroup = (g, now = Date.now()) => !g.gone && g.listedAt && now - new Date(g.listedAt) < NEW_DAYS * DAY;
