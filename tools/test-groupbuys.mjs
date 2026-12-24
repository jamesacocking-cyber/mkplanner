// Checks the group buy tracker's parsing against saved Geekhack and Communikeys pages
// (tools/fixtures/groupbuys, fetched 18 Dec 2026) and hand-written examples.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { parseTitle, parseDates, parseKits, statusNow, toAUD, isOceania, viewerSetFor } from '../src/groupbuys-lib.js';
import { decodeBody, parseFeed, parseTopicPage, parseFirstPost, organiserUpdate, parseCommunikeys, mergeTopic, topicId } from './update-groupbuys.mjs';

const dir = new URL('./fixtures/groupbuys/', import.meta.url);
const page = async (f) => decodeBody(new Uint8Array(await readFile(new URL(f, dir))), 'text/html; charset=ISO-8859-1');
const ref = new Date('2026-11-15T00:00:00Z');

// titles
let t = parseTitle('[Pre-order] GMK CYL Neon Vice | Nov 18 - Dec 15', ref);
assert.deepEqual([t.kind, t.name, t.profile, t.category, t.start, t.end], ['Pre-order', 'GMK CYL Neon Vice', 'GMK', 'keycaps', '2026-11-18', '2026-12-15']);
assert.equal(parseTitle('[GB] GMK MTNU Dasher').profile, 'MTNU', 'MTNU wins over GMK');
assert.equal(parseTitle('[GB]PBS-Kids Typewriter keycap set | Group Buy Cancelled').status, 'cancelled');
assert.equal(parseTitle('[GB] GMK CYL Selene | Production Complete').status, 'shipping');
assert.equal(parseTitle('[GB] GMK CYL Purple. | MoQ reached!').status, 'production');
assert.equal(parseTitle('[GB] GMK Dragon Witch [COMPLETED]').status, 'complete');
assert.equal(parseTitle('[GB] Ursus - EC & MX 65% | GB on November 25. (Group Buy Live)').category, 'keyboards');
assert.deepEqual(parseTitle("[GB] DCS Blurplish - 40's Kit | Group buy live to 12/9/26", ref).end, '2026-12-09', 'US-style numeric date');
assert.deepEqual(parseTitle('[GB] Tai-Hao TI WoB Alps (31/8/2026 - 31/10/2026) Cancelled').start, '2026-08-31', 'day-first when it must be');
assert.deepEqual(parseTitle('[GB] MW Datenshi | 26 Oct - 16 Nov', ref).end, '2026-11-16');
assert.deepEqual(parseTitle('[GB] SWG Retroguardia | 5 to 23 November 2026', ref).start, '2026-11-05');
assert.deepEqual(parseDates('Group buy: December 1st - January 5th', new Date('2026-11-20')), { start: '2026-12-01', end: '2027-01-05' }, 'range across new year');
assert.deepEqual(parseDates('Pre-Order is live between November 4th and December 6th', ref), { start: '2026-11-04', end: '2026-12-06' });

// kits and prices
assert.deepEqual(parseKits('Base Kit - $140\nNovelties: $60\nInternational - 49€\nMOQ: 250 kits\nUS GB Pricing $465\n100% 65'),
  [{ name: 'Base', price: 140, currency: 'USD' }, { name: 'Novelties', price: 60, currency: 'USD' }, { name: 'International', price: 49, currency: 'EUR' }]);
assert.deepEqual(parseKits('Base Kit - US$140\nNovelties: CA$60').map((k) => k.currency), ['USD', 'CAD']);
const fx = { perAUD: { USD: 0.64404, EUR: 0.60129 } };
assert.equal(Math.round(toAUD(160, 'USD', fx)), 248);
assert.equal(Math.round(toAUD(149, 'EUR', fx)), 248);
assert.ok(isOceania({ name: 'KeebzNCables', region: 'OCE' }) && isOceania({ name: 'Toro Studio', region: 'SEA' }) && !isOceania({ name: 'Geon', region: 'KR' }));

// stage today
assert.equal(statusNow({ status: 'live', start: '2026-11-18', end: '2026-12-15' }, new Date('2026-12-18')), 'closed');
assert.equal(statusNow({ status: 'live', start: '2027-01-05', end: '2027-02-05' }, new Date('2026-12-18')), 'upcoming');
assert.equal(statusNow({ status: 'unknown', start: '2026-12-01', end: '2026-12-31' }, new Date('2026-12-18')), 'live');
assert.equal(statusNow({ status: 'shipping', end: '2026-01-01' }, new Date('2026-12-18')), 'shipping');

// 3D viewer matches
const sets = [{ id: 'rainy-day', name: 'Rainy Day' }, { id: 'rainy-day-r2', name: 'Rainy Day R2' }, { id: 'denim', name: 'Denim' }];
assert.equal(viewerSetFor({ profile: 'GMK', name: 'GMK Rainy Day', title: '[GB] GMK Rainy Day | Round 3' }, sets), 'rainy-day-r2', 'newest round when this one is missing');
assert.equal(viewerSetFor({ profile: 'GMK', name: 'GMK Rainy Day', title: '[GB] GMK Rainy Day' }, sets), 'rainy-day');
assert.equal(viewerSetFor({ profile: 'DCS', name: 'DCS Denim' }, sets), null, 'only GMK sets are in the viewer');

// Geekhack feeds
const recent = parseFeed(await page('gh-rss-recent.xml'));
assert.equal(recent.length, 8);
assert.equal(recent[0].title, 'Re: [GB] GMK CYL Blanks');
assert.equal(topicId(recent[0].link), 127218);
assert.match(recent[0].date, /17 Dec 2026/);
const news = parseFeed(await page('gh-rss-news.xml'));
assert.equal(topicId(news[1].link), 127331);

// Geekhack thread pages
const vice = parseTopicPage(await page('gh-topic-127331.html'), new Date('2026-12-18'));
assert.equal(vice.title, '[Pre-order] GMK CYL Neon Vice | Nov 18 - Dec 15');
assert.equal(vice.starter, 'Gtour');
assert.equal(vice.postedAt, '2026-11-16');
assert.equal(vice.image, 'https://i.imgur.com/ktUXFHe.png');
const vicePost = parseFirstPost(vice.text, new Date(vice.postedAt));
assert.deepEqual(vicePost.kits[0], { name: 'Grand Base', price: 149, currency: 'EUR' }, '€ read from a Windows-1252 page');
assert.deepEqual(vicePost.vendors.map((v) => v.region), ['EU and worldwide', 'USA', 'KR', 'CN']);
assert.equal(vicePost.eta, 'Late Q1 2027 (March)');
assert.match(organiserUpdate(vice.posts, vice.starter, vice.posts[0].id).text, /^Last day to grab Neon Vice/);

const dasher = parseTopicPage(await page('gh-topic-127280.html'));
const dasherPost = parseFirstPost(dasher.text, new Date(dasher.postedAt));
assert.deepEqual([dasherPost.start, dasherPost.end], ['2026-11-04', '2026-12-06']);
assert.deepEqual(dasherPost.vendors.find((v) => v.region === 'OCE'), { name: 'KeebzNCables', region: 'OCE' });
assert.equal(dasherPost.eta, 'on or before June 30th 2027');
const upd = organiserUpdate(dasher.posts, dasher.starter, dasher.posts[0].id);
assert.equal(upd.date, '2026-11-12');
assert.match(upd.text, /^Quick update: there was a miscommunication/);

const nights = parseTopicPage(await page('gh-topic-127328.html'));
const nightsPost = parseFirstPost(nights.text, new Date(nights.postedAt));
assert.deepEqual([nightsPost.start, nightsPost.end], ['2026-11-18', '2026-12-18']);
assert.equal(nightsPost.kits.length, 10);
assert.equal(nightsPost.vendors.length, 8);

// merging: what a run can't read keeps its previous value; title stages win
const prev = { id: 'gh-127280', source: 'geekhack', designer: 'nilslorand', kits: [{ name: 'Old', price: 1, currency: 'USD' }], status: 'live', firstSeen: '2026-11-01', update: { date: '2026-11-01', text: 'old' } };
const merged = mergeTopic(prev, { ...dasher, title: '[GB] GMK MTNU Dasher | Shipping to vendors' }, { id: 127280, lastPostAt: '2026-12-01', update: upd });
assert.equal(merged.designer, 'nilslorand');
assert.equal(merged.kits[0].name, 'Base');
assert.equal(merged.status, 'shipping');
assert.equal(merged.firstSeen, '2026-11-01');
assert.equal(merged.update.date, '2026-11-12');

// Communikeys
const wb = parseCommunikeys(await readFile(new URL('ck-workbench.html', dir), 'utf8'), 'workbench');
assert.equal(wb.length, 129);
const dahlias = wb.find((w) => w.slug === 'history-of-dahlias');
assert.deepEqual([dahlias.name, dahlias.designer, dahlias.tag, dahlias.rev, dahlias.back, dahlias.comments], ['History of Dahlias', 'the_toaster_king', 'GMK MTNU', 5, 12, 8]);
assert.match(dahlias.image, /^https:\/\/communikeys\.xyz\/assets\//);
assert.equal(parseCommunikeys(await readFile(new URL('ck-group-buys.html', dir), 'utf8'), 'group-buys').length, 0, 'no Communikeys group buys yet');

console.log('Group buy parsing OK.');

// stages from organisers' posts
import { updateStage, stageFrom } from './update-groupbuys.mjs';
assert.equal(updateStage('All other kits have hit MOQ and will be made! ETA March 2027. Please refer to your vendor for specifics on shipping.'), 'production');
assert.equal(updateStage('MOQ update: all kits will be made except numpad which sadly will be cancelled.'), 'production');
assert.equal(updateStage('The keycaps are almost finished with production and should be completed within a week'), null);
assert.equal(updateStage('Selene has started shipping to vendors.'), 'shipping');
assert.equal(updateStage('Unfortunately the group buy has been cancelled and refunds are being processed.'), 'cancelled');
assert.equal(stageFrom('closed', 'production', 'live', true), 'production', 'GB ENDED + MOQ reached');
assert.equal(stageFrom('cancelled', 'production', null, true), 'cancelled');
assert.equal(stageFrom(null, null, 'shipping', true), 'shipping');
assert.equal(stageFrom(null, null, null, false), 'unknown');
console.log('Stage detection OK.');

// scope: GMK CYL, GMK MTNU and DCS keycaps; TKL (incl. 80%) and 60% keyboards
import { layoutOf, inScope, cleanName, matchKey } from '../src/groupbuys-lib.js';
import { parseMoney, shopRecords, alexotosRecords, keyAtlasProjects, keyAtlasRecords, mergeRecords, SHOPS } from './update-groupbuys.mjs';
for (const [name, layout] of [['CAT 60', '60%'], ['Neo80v2', 'TKL'], ['Chamber TKL', 'TKL'], ['Beacon 80% (WK F13)', 'TKL'], ['Smurve80 R2', 'TKL'],
  ['Gehirn60 MX', '60%'], ['HHKB Studio', '60%'], ['Neo65', null], ['Pangea', null], ['Keyboard with 60 keys', null], ['Ships in 60 days', null], ['Seal80 TKL, Nights Edition', 'TKL']]) {
  assert.equal(layoutOf(name), layout, name);
}
assert.ok(inScope({ category: 'keycaps', profile: 'DCS' }));
assert.ok(!inScope({ category: 'keycaps', profile: 'PBS' }), 'PBS is out');
assert.ok(!inScope({ category: 'keyboards', layout: null }), '65% and others are out');
assert.ok(!inScope({ category: 'parts', layout: '60%' }));
assert.equal(cleanName('[Pre-Order] GMK CYL Burgundy Keycaps R6'), 'GMK CYL Burgundy R6');
assert.equal(cleanName('GMK Draco (CYL)'), 'GMK CYL Draco');
assert.equal(cleanName('[Pre-order] Nexus60 Custom Keyboard Kit'), 'Nexus60 Custom');
assert.equal(matchKey({ category: 'keycaps', profile: 'GMK', name: 'GMK Pilot' }), matchKey({ category: 'keycaps', profile: 'GMK', name: 'GMK CYL Pilot' }));
assert.equal(matchKey({ category: 'keycaps', profile: 'DCS', name: 'DCS Nights by Kaptain Mike' }), matchKey({ category: 'keycaps', profile: 'DCS', name: 'DCS Nights' }));
assert.equal(matchKey({ category: 'keyboards', name: 'Seal80 TKL, Nights Edition' }), matchKey({ category: 'keyboards', name: 'Seal80 Night Edition' }));
assert.notEqual(matchKey({ category: 'keycaps', profile: 'GMK', name: 'GMK CYL Gorp R2' }), matchKey({ category: 'keycaps', profile: 'GMK', name: 'GMK CYL Gorp' }), 'rounds stay apart');
assert.equal(cleanName('[Group-Buy] MM Studio Class 60 V2'), 'MM Studio Class 60 V2');
assert.equal(cleanName('[ Keyboard ] Stinga 60'), 'Stinga 60');
assert.equal(layoutOf('GMK CYL 80s Vibes'), null);
assert.equal(matchKey({ category: 'keyboards', name: 'Class 60 V2' }), matchKey({ category: 'keyboards', name: 'Class60 V2' }));
assert.equal(parseTitle('[GB] SENSY Seal80 DCS Night Special Edition Barebone Kit').category, 'keyboards', 'a board named after a DCS set');
assert.equal(parseTitle('TOFU TKL R2 Top Case').category, 'parts');
assert.deepEqual(parseMoney('$169 grand base'), { price: 169, currency: 'USD' });
assert.deepEqual(parseMoney('C$399.00'), { price: 399, currency: 'CAD' });
assert.deepEqual(parseMoney('€89 base'), { price: 89, currency: 'EUR' });
assert.equal(parseMoney('TBA'), null);
assert.deepEqual(['US$240', 'CA$255', 'SG$357', 'AU$405', 'HK$2,110.00', 'From $45', '₩350,000', '1.230,00 €', '89,50€', '$1,599'].map((x) => { const m = parseMoney(x); return `${m.price} ${m.currency}`; }),
  ['240 USD', '255 CAD', '357 SGD', '405 AUD', '2110 HKD', '45 USD', '350000 KRW', '1230 EUR', '89.5 EUR', '1599 USD'], 'signs with letters before them, and thousands');
assert.equal(parseMoney('NT$8,900'), null, 'not US dollars');

// sources (saved 19 Dec 2026)
const json = async (f) => JSON.parse(await readFile(new URL(f, dir), 'utf8'));
const today = new Date('2026-12-19T00:00:00Z');
const nkAll = shopRecords(SHOPS.find((s) => s.id === 'novelkeys'), (await json('shop-novelkeys.json')).products, today);
const nk = nkAll.filter((r) => !r.attachTo);
assert.deepEqual(nk.map((r) => r.name), ['GMK MTNU 1976', 'GMK CYL Pilot', 'DCS Mudbeam'], 'wrist rests, components and old boards are skipped');
assert.deepEqual([nk[0].listing.shop, nk[0].listing.price, nk[0].listing.currency, nk[0].listing.available, nk[0].listing.base], ['NovelKeys', 155, 'USD', true, true], 'the base kit, not the novelties');
const kc2 = nkAll.find((r) => r.attachTo);
assert.equal(kc2.attachTo, matchKey({ category: 'keyboards', name: 'Keycult No. 2/60' }), 'the Components product goes on the No. 2/60');
assert.deepEqual(kc2.parts.filter((x) => x.type === 'pcb').map((x) => [x.name, x.price]), [['PCB - Hot Swap', 45], ['PCB - Solder', 40]]);
assert.ok(kc2.parts.some((x) => x.type === 'plate' && x.name === 'Plate - Polycarbonate' && x.price === 30 && x.currency === 'USD'));
const knc = shopRecords(SHOPS.find((s) => s.id === 'knc'), (await json('shop-keebzncables.json')).products, today);
assert.deepEqual(knc.map((r) => [r.name, r.category, r.profile ?? r.layout, r.kind]),
  [['GMK CYL Gorp R2', 'keycaps', 'GMK', 'Pre-order'], ['GMK CYL Burgundy R6', 'keycaps', 'GMK', 'Pre-order'], ['Nexus60 Custom', 'keyboards', '60%', 'Pre-order']], 'desk mats and switches are skipped');
const ax = alexotosRecords(await json('alexotos-data.json'));
assert.ok(ax.every((r) => r.category !== 'accessories' && !/desk|wrist/i.test(r.name)), 'Alexotos accessories are skipped');
const pilot = ax.find((r) => r.name === 'GMK CYL Pilot');
assert.deepEqual([pilot.end, pilot.kits[0].price, pilot.kits[0].currency, pilot.listings.length > 3], ['2026-12-19', 78, 'USD', true]);
assert.equal(ax.find((r) => /beacon/i.test(r.name)).layout, 'TKL');
const ka = keyAtlasRecords(keyAtlasProjects(await readFile(new URL('keyatlas-groupbuys.html', dir), 'utf8')));
assert.equal(ka.length, 12);
assert.ok(ka.some((r) => r.name === 'GMK Pilot' && r.url.startsWith('https://keyatlas.io/projects/')));

// "MM Studio Class 60 V2" at one shop is the "Class60 V2" the trackers list; a board named after a DCS set stays a board
const near = mergeRecords(new Map(), [
  { source: 'alexotos', category: 'keyboards', layout: '60%', name: 'Class60 V2', status: 'live' },
  ...shopRecords(SHOPS.find((x) => x.id === 'swagkeys'), [{ id: 2, title: '[Group-Buy] MM Studio Class 60 V2', handle: 'class60', published_at: '2026-12-08', tags: [], options: [], variants: [{ price: '240.00', available: true }, { price: '2.00', available: true }] }], today),
  ...shopRecords(SHOPS.find((x) => x.id === 'geon'), [{ id: 3, title: '[Group Buy] SENSY Seal80 DCS Night Special Edition Barebone Kit', handle: 'seal', published_at: '2026-12-08', tags: [], options: [], variants: [{ price: '450.00', available: true }] },
    { id: 4, title: '[Group Buy] SENSY Seal80 DCS Night Special Edition Add-ons', handle: 'seal-add', published_at: '2026-12-08', tags: [], options: [], variants: [{ price: '16.00', available: true }] }], today),
], new Set(['alexotos', 'shop:swagkeys', 'shop:geon']), today);
const nearAll = [...near.values()].filter(inScope);
assert.deepEqual(nearAll.map((i) => [i.name, i.category, i.layout]), [['Class60 V2', 'keyboards', '60%'], ['SENSY Seal80 DCS Night Special Edition', 'keyboards', 'TKL']]);
assert.equal(nearAll[0].listings[0].price, 240, 'the $2 add-on variant isn’t the board’s price');

// merging: one item per set, listings from every shop, old listings kept when a source couldn't be read
const mergedSets = mergeRecords(new Map(), [...nk, ...knc, ...ax, ...ka], new Set(['shop:novelkeys', 'shop:knc', 'alexotos', 'keyatlas']), today);
const all = [...mergedSets.values()].filter(inScope);
const p = all.filter((i) => /pilot/i.test(i.name));
assert.equal(p.length, 1, 'Pilot from NovelKeys, Alexotos and KeyAtlas is one item');
assert.deepEqual([...p[0].sources].sort(), ['alexotos', 'keyatlas', 'shop:novelkeys']);
assert.ok(p[0].listings.some((l) => l.shop === 'NovelKeys' && l.price === 78 && l.base));
assert.equal(p[0].end, '2026-12-19');
assert.ok(!all.some((i) => /bad rabbit|zoltraak|koyo/i.test(i.name)), 'MAG, MW and SWG keycaps are out of scope');
const again = mergeRecords(mergedSets, [...ax], new Set(['alexotos']), today);
assert.ok([...again.values()].find((i) => /pilot/i.test(i.name)).listings.some((l) => l.shop === 'NovelKeys'), 'NovelKeys listing kept when NovelKeys wasn’t read');

// board parts for the build planner
import { partType, boardOfParts, withParts } from './update-groupbuys.mjs';
assert.deepEqual(['Base', 'Keyboard + MX', 'Alu plate', 'Hotswap PCB', 'Case Only + FR4 Plate', 'HE Daughterboard + FPC', 'Brass weight'].map((n) => partType(n)),
  ['kit', 'kit', 'plate', 'pcb', 'kit', 'pcb', 'other']);
assert.equal(boardOfParts('Neo80 Cu - Parts (Pre-Order)'), 'Neo80 Cu');
assert.equal(boardOfParts('[PRE-ORDER] Parts for Seal80 Nights Edition [Sensy Lab x Kaptain Mike]'), 'Seal80 Nights Edition');
assert.equal(boardOfParts('Neo80v2 Spare Parts (Pre-Order)'), 'Neo80v2');
assert.equal(boardOfParts('Neo80 Extra Parts - Purchasing Alone'), 'Neo80');
assert.equal(boardOfParts('Cat 60 PCB'), 'Cat 60');
const seal = { id: 1, title: '[PRE-ORDER] Seal80 TKL, Nights Edition', handle: 'seal80', published_at: '2026-12-01', tags: [], product_type: 'Keyboards',
  options: [{ name: 'Top Case', values: ['WK', 'WKL'] }, { name: 'Swtichplate', values: ['Carbon Fiber', 'PEI'] }, { name: 'PCB Type', values: ['Hotswap', 'Solder'] }],
  variants: [['WK', 'Carbon Fiber', 'Hotswap', 476], ['WK', 'Carbon Fiber', 'Solder', 465], ['WK', 'PEI', 'Hotswap', 500], ['WK', 'PEI', 'Solder', 489], ['WKL', 'Carbon Fiber', 'Solder', 465]]
    .map(([option1, option2, option3, price]) => ({ option1, option2, option3, price: String(price), available: true })) };
const sealParts = shopRecords(SHOPS.find((x) => x.id === 'sneakbox'), [seal], today)[0].parts;
assert.deepEqual(sealParts.map((x) => [x.type, x.name, x.price, !!x.inKit]), [
  ['kit', 'Seal80 TKL, Nights Edition', 465, false],
  ['plate', 'Carbon Fiber plate', 0, true], ['plate', 'PEI plate', 24, true],
  ['pcb', 'Hotswap PCB', 11, true], ['pcb', 'Solder PCB', 0, true]]);
const board = withParts({ category: 'keyboards', kits: [{ name: 'Keyboard + MX', price: 465, currency: 'USD' }, { name: 'Alu plate', price: 35, currency: 'USD' }],
  parts: [{ type: 'pcb', name: 'Solder PCB', price: 40, currency: 'USD', source: 'shop:novelkeys', shop: 'NovelKeys', region: 'US' }, { type: 'plate', name: 'Alu', price: 35, currency: 'AUD', source: 'shop:switchkeys', shop: 'SwitchKeys', region: 'AU' }] });
assert.deepEqual(board.parts.map((x) => [x.type, x.name, x.source]), [['kit', 'Keyboard + MX', 'kits'], ['plate', 'Alu plate', 'kits'], ['plate', 'Alu', 'shop:switchkeys'], ['pcb', 'Solder PCB', 'shop:novelkeys']]);
assert.equal(withParts({ category: 'keycaps', parts: [] }).parts, undefined);
// parts sold on their own are attached to a tracked board, and kept when that shop isn't read
const kcBoard = { source: 'alexotos', category: 'keyboards', layout: '60%', name: 'Keycult No. 2/60', status: 'live', listings: [] };
const withBoard = () => mergeRecords(new Map(), [kcBoard, kc2], new Set(['alexotos', 'shop:novelkeys']), today);
const kc = [...withBoard().values()][0];
assert.ok(kc.parts.some((x) => x.type === 'pcb' && x.source === 'shop:novelkeys'));
assert.ok([...mergeRecords(withBoard(), [kcBoard], new Set(['alexotos']), today).values()][0].parts.some((x) => x.source === 'shop:novelkeys'), 'kept when NovelKeys wasn’t read');
assert.ok(!([...mergeRecords(withBoard(), [kcBoard], new Set(['alexotos', 'shop:novelkeys']), today).values()][0].parts ?? []).length, 'dropped once NovelKeys no longer lists it');
// a board the trackers and shops no longer list goes, unless it ended in the last 30 days
assert.equal(mergeRecords(withBoard(), [], new Set(['alexotos']), today).size, 0);
const ended = mergeRecords(new Map(), [{ ...kcBoard, end: '2026-12-10' }], new Set(['alexotos']), today);
assert.equal(mergeRecords(ended, [], new Set(['alexotos']), today).size, 1);
// an item from an earlier run is rebuilt from this run's records (old names and categories don't linger)
const old = new Map([['x-kb-mm-studio-class60-v2-1', { id: 'x-kb-mm-studio-class60-v2-1', source: 'shop:swagkeys', sources: ['shop:swagkeys'], name: '[Group-Buy] MM Studio Class 60 V2', category: 'keyboards', layout: '60%', firstSeen: '2026-12-01' }]]);
const fresh = mergeRecords(old, [{ source: 'shop:swagkeys', category: 'keyboards', layout: '60%', name: 'MM Studio Class 60 V2', status: 'live' }], new Set(['shop:swagkeys']), today);
assert.deepEqual([...fresh.values()].map((i) => [i.name, i.firstSeen]), [['MM Studio Class 60 V2', '2026-12-01']]);

// stale "live" threads
assert.equal(parseTitle('[GB] Wired In Sonoma - Alu + Steel/Copper 65% | 4 Colorways | LIVE til Jul 31', new Date('2026-07-07T00:00:00Z')).end, '2026-07-31');
assert.equal(statusNow({ source: 'geekhack', status: 'live', start: null, end: null, postedAt: '2026-07-07' }, today), 'closed', 'live with no end date, 5 months on');
assert.equal(statusNow({ source: 'geekhack', status: 'live', start: null, end: null, postedAt: '2026-12-01' }, today), 'live');
// shops leave old group buy pages up for backorders (KBDfans' GMK CYL Gonzales, GB from May 2026, still "live" in December)
assert.equal(statusNow({ source: 'shop:kbdfans', sources: ['shop:kbdfans'], status: 'live', start: null, end: null, postedAt: '2026-04-13' }, today), 'closed', 'shop page with no dates, 8 months on');
assert.equal(statusNow({ source: 'shop:klc', sources: ['shop:klc'], status: 'live', start: null, end: null, postedAt: '2026-12-01' }, today), 'live', 'new shop page');
assert.equal(statusNow({ source: 'shop:knc', sources: ['shop:knc', 'shop:kbdfans'], status: 'live', start: '2026-12-15', end: null, postedAt: '2026-08-01' }, today), 'live', 'started this month');
assert.equal(statusNow({ source: 'alexotos', sources: ['alexotos', 'shop:kbdfans'], status: 'live', start: null, end: null, postedAt: '2026-04-13' }, today), 'live', 'a tracker still lists it');
assert.equal(statusNow({ source: 'shop:knc', sources: ['shop:knc'], status: 'live', start: null, end: '2027-01-10', postedAt: '2026-07-07' }, today), 'live', 'has an end date');

// closing times in Sydney (James, 2026-12-22): a shop's date is taken to end at midnight where the shop is
import { clockTime, sydneyTime, sydneyToday, closings, closing, closesOn } from '../src/groupbuys-lib.js';
const at = (iso) => new Date(iso);
const closesAt = (end, region) => { const c = closing({ end, listings: [{ shop: 'Shop', region }] }, today); return c && `${c.at.toISOString().slice(0, 16)}Z ${c.sydney.text}`; };
assert.deepEqual(['US', 'Canada', 'UK', 'EU', 'DE', 'TR', 'IN', 'TH', 'CN', 'SG', 'KR', 'NZ', 'AU'].map((r) => closesAt('2026-12-22', r).slice(18)),
  ['4 pm Wed 23 Dec', '4 pm Wed 23 Dec', '11 am Wed 23 Dec', '10 am Wed 23 Dec', '10 am Wed 23 Dec', '8 am Wed 23 Dec', '5:30 am Wed 23 Dec', '4 am Wed 23 Dec', '3 am Wed 23 Dec', '3 am Wed 23 Dec', '2 am Wed 23 Dec', '10 pm Tue 22 Dec', 'end of Tue 22 Dec']);
// daylight saving: the US changes on 14 March 2027, Europe on 28 March and Sydney on 4 April
assert.deepEqual([['2027-03-13', 'US'], ['2027-03-14', 'US'], ['2027-03-27', 'EU'], ['2027-03-28', 'EU'], ['2027-04-03', 'AU'], ['2027-04-04', 'AU'], ['2027-04-10', 'EU']].map((x) => closesAt(...x)),
  ['2027-03-14T05:00Z 4 pm Sun 14 Mar', '2027-03-15T04:00Z 3 pm Mon 15 Mar', '2027-03-27T23:00Z 10 am Sun 28 Mar', '2027-03-28T22:00Z 9 am Mon 29 Mar', '2027-04-03T13:00Z end of Sat 3 Apr', '2027-04-04T14:00Z end of Sun 4 Apr', '2027-04-10T22:00Z 8 am Sun 11 Apr']);
// how threads and trackers write regions; an unknown one has no estimate
assert.deepEqual(['United States', 'NA', 'United Kingdom', 'EU and worldwide (lead)', 'SEA/SGP', 'Korea', 'Vietnam', 'OCE/AUS', 'Oceania', 'SA', '', null].map((r) => closesAt('2026-12-22', r)?.slice(18).split(' ').slice(0, 2).join(' ')),
  ['4 pm', '4 pm', '11 am', '10 am', '3 am', '2 am', '4 am', 'end of', 'end of', undefined, undefined, undefined]);
assert.equal(clockTime('2026-11-31', 24, 'UTC').toISOString(), '2026-12-02T00:00:00.000Z', '"31 Nov" in a post');
assert.equal(clockTime('2026-12-22', 9).toISOString(), '2026-12-21T22:00:00.000Z', '9 am in Sydney');
assert.deepEqual([sydneyToday(at('2026-12-21T12:59:00Z')), sydneyToday(at('2026-12-21T13:00:00Z'))], ['2026-12-21', '2026-12-22']);
assert.deepEqual(sydneyTime(at('2026-12-31T13:00:00Z')), { date: '2026-12-31', day: 'Thu 31 Dec', time: null, text: 'end of Thu 31 Dec' });
// which shop's time a card shows: Oceania's, else the one it links to, else the first to close; then the last still open
const show = (item, now = today) => { const c = closing(item, now); return c && [c.name, c.sydney.text, c.others?.text ?? null]; };
const class60 = { url: 'https://kbdfans.com/products/class60-v2', end: '2027-01-08', listings: [{ shop: 'KBDfans', region: 'CN', url: 'https://kbdfans.com/products/class60-v2' }, { shop: 'Divinikey', region: 'US' }, { shop: 'Toro Studio', region: 'AU' }] };
assert.deepEqual(show(class60), ['Toro Studio', 'end of Fri 8 Jan', '4 pm Sat 9 Jan']);
assert.deepEqual(show(class60, at('2027-01-08T13:00:00Z')), ['Divinikey', '4 pm Sat 9 Jan', null], 'once Toro has closed');
assert.deepEqual(show({ ...class60, listings: class60.listings.slice(0, 2) }), ['KBDfans', '3 am Sat 9 Jan', '4 pm Sat 9 Jan']);
assert.deepEqual(show({ ...class60, url: 'https://geekhack.org/index.php?topic=1', listings: class60.listings.slice(0, 2).reverse() }), ['KBDfans', '3 am Sat 9 Jan', '4 pm Sat 9 Jan'], 'a thread links to no shop');
assert.deepEqual(show({ ...class60, listings: class60.listings.map((l) => ({ ...l, available: l.shop !== 'Toro Studio' })) }), ['KBDfans', '3 am Sat 9 Jan', '4 pm Sat 9 Jan'], 'Toro has sold out');
assert.deepEqual(show({ ...class60, listings: class60.listings.map((l) => ({ ...l, available: false })) }), ['Toro Studio', 'end of Fri 8 Jan', '4 pm Sat 9 Jan'], 'nothing on sale yet');
assert.equal(show({ ...class60, end: null }), null);
// shops with a closing date of their own (KBDfans Ko-Onibi 60%, December 2026), one of them listed twice
const koOnibi = { url: 'https://kbdfans.com/products/ko-onibi', status: 'live', start: '2026-12-15', end: '2027-01-15', listings: [
  { shop: 'KBDfans', region: 'CN', url: 'https://kbdfans.com/products/ko-onibi', price: 99, currency: 'USD' }, { shop: 'Swag Keys', region: 'KR', price: 92, currency: 'USD' }, { shop: 'Swagkeys', region: 'KR', end: '2027-01-17' }], vendors: [{ name: 'Play Keyboard' }] };
assert.deepEqual(closings(koOnibi).map((s) => [s.name, s.price, s.end, s.at && sydneyTime(s.at).text]), [['KBDfans', 99, '2027-01-15', '3 am Sat 16 Jan'], ['Swag Keys', 92, '2027-01-17', '2 am Mon 18 Jan'], ['Play Keyboard', undefined, '2027-01-15', null]]);
assert.deepEqual([closesOn(koOnibi, today), closesOn(koOnibi, at('2027-01-15T16:00:00Z')), closesOn({ end: '2027-01-15' }, today), closesOn({}, today)], ['2027-01-16', '2027-01-18', '2027-01-15', null]);
// a buy is live until its closing date has ended at every shop, in the time zone where it ends last
const liveUntil = (item, iso) => [new Date(at(iso) - 1000), at(iso)].map((t) => statusNow({ status: 'live', start: '2026-12-01', ...item }, t));
for (const [item, iso] of [
  [{ end: '2026-12-22', listings: [{ shop: 'Bowl Keyboards', region: 'US' }] }, '2026-12-23T08:00:00Z'], // 7 pm on 23 December in Sydney
  [{ end: '2026-12-22', listings: [{ shop: 'Toro Studio', region: 'AU' }] }, '2026-12-22T16:00:00Z'], // Perth
  [{ end: '2026-12-22', vendors: [{ name: 'Prototypist', region: 'UK' }, { name: 'KLC', region: 'KR' }] }, '2026-12-23T00:00:00Z'],
  [koOnibi, '2027-01-17T15:00:00Z'], // Swagkeys' own date
  [{ end: '2026-12-22', vendors: [{ name: 'Play Keyboard' }] }, '2026-12-23T08:00:00Z'], // country not known
  [{ end: '2026-12-22' }, '2026-12-23T08:00:00Z'],
  [{ end: '2026-12-22', listings: [{ shop: 'KLC', region: 'KR', end: '2026-12-20' }] }, '2026-12-23T08:00:00Z'], // extended since the shop's date was read
]) assert.deepEqual(liveUntil(item, iso), ['live', 'closed'], `${JSON.stringify(item)} until ${iso}`);
// KeyAtlas names shops without a country: it comes from the shop list, or another buy that has it
import { fillRegions } from './update-groupbuys.mjs';
const unfilled = [{ listings: [{ shop: 'Bowl Keyboards', region: null }, { shop: 'Unikeys', region: null }, { shop: 'GMK', region: null }] }, { vendors: [{ name: 'UniKeys', region: 'CA' }, { name: 'Play Keyboard' }] }];
assert.deepEqual(fillRegions(unfilled).flatMap((i) => (i.listings ?? i.vendors).map((s) => s.region)), ['US', 'CA', 'DE', 'CA', undefined]);
assert.equal(unfilled[0].listings[0].region, null, 'the items it was given stay as they were');
// a buy its trackers drop on its closing day stays, as it can still be open somewhere
const closingToday = mergeRecords(new Map(), [{ ...kcBoard, end: '2026-12-19' }], new Set(['alexotos']), today);
assert.equal(mergeRecords(closingToday, [], new Set(['alexotos']), at('2026-12-19T20:37:00Z')).size, 1);
console.log('Closing times OK.');

// what sets and boards really cost (James, 2026-12-24: the Ko-Onibi's "base price" was its top case alone)
import { productPrice, readShopPages, withChecked } from './update-groupbuys.mjs';
import { priceOf } from '../src/groupbuys-lib.js';
const variants = (...list) => ({ variants: list.map(([title, price]) => ({ title, price: String(price), price_currency: 'AUD' })) });
assert.deepEqual(productPrice(variants(['International', 41.67], ['All-in-One Base Kit', 125]), 'keycaps'), { price: 125, base: true });
assert.deepEqual(productPrice(variants(['Default Title', 160]), 'keycaps'), { price: 160, base: true }, 'the only kit');
assert.deepEqual(productPrice(variants(['Novelties', 45], ['Spacebars', 60]), 'keycaps'), { price: 45 });
assert.deepEqual(productPrice(variants(['Red Keyboard + Numpad', 251.67], ['Glass Mousepad', 109.17]), 'keyboards'), { price: 251.67 });
assert.deepEqual(productPrice(variants(['Case only', 200], ['Keyboard kit', 290]), 'keyboards'), { price: 290 });
assert.deepEqual(productPrice(variants(['Black / WK', 0], ['Black / WKL', 0]), 'keyboards'), { price: null }, 'priced once you choose');
// a shop's own price beats a tracker's copy of it, and its own closing date counts when it's near the buy's
const rubrehose = { source: 'alexotos', category: 'keycaps', profile: 'GMK', name: 'GMK CYL Rubrehose R2', status: 'live', end: '2027-01-18',
  listings: [{ shop: 'KeebzNCables', region: 'AU', price: 41.67, currency: 'USD' }, { shop: 'KLC', region: 'KR', price: 50, currency: 'USD' }] };
const own = (id, shop, price, end) => ({ source: `shop:${id}`, category: 'keycaps', profile: 'GMK', name: 'GMK Rubrehose R2', status: 'live', listing: { shop, region: null, price, currency: 'AUD', base: true, end, read: 'feed' } });
const [rh] = mergeRecords(new Map(), [rubrehose, own('knc', 'Keebz N Cables', 215, '2027-01-10'), own('klc', 'KLC', 240, '2026-01-10')], new Set(['alexotos', 'shop:knc', 'shop:klc']), today).values();
assert.deepEqual(rh.listings.map((l) => [l.shop, l.price, l.currency, l.base, l.end ?? null]), [['KeebzNCables', 215, 'AUD', true, '2027-01-10'], ['KLC', 240, 'AUD', true, null]]);
// the pages of shops whose feed isn't read: what they charge Australians, whatever the tracker says
const pages = {
  'https://unikeyboards.com/products/rin60.json?country=AU': { title: 'Russ.Works Rin60 R2 Keyboard Kit', ...variants(['Navy', 415.02], ['Green', 415.02]), body_html: '<p>Group Buy: Dec 12 - Dec 31, 2026</p>' },
  'https://coffeekeys.eu/products/class60v2-plates.json?country=AU': { title: 'Class60 V2 Plates', ...variants(['PC', 25]) },
};
const fetched = [];
const page2 = async (url) => { fetched.push(url); if (!pages[url]) throw new Error('HTTP 503'); return JSON.stringify({ product: { published_at: '2026-12-10', ...pages[url] } }); };
const rin = () => ({ id: 'rin', name: 'Rin60 R2', category: 'keyboards', end: '2027-01-02', listings: [
  { shop: 'UniKeys', region: 'CA', url: 'https://unikeyboards.com/collections/gb/products/rin60?variant=1', price: 265, currency: 'CAD', end: null },
  { shop: 'Coffeekeys', region: 'EU', url: 'https://coffeekeys.eu/products/class60v2-plates', price: 240, currency: 'EUR' },
  { shop: 'Keybay', region: 'CA', url: 'https://keybay.tech/products/rin60', price: 255, currency: 'CAD' },
  { shop: 'Toro Studio', region: 'AU', url: 'https://torokeeb.store/products/rin60', price: 420, currency: 'AUD', read: 'feed' },
  { shop: 'GMK', region: 'DE', url: 'https://www.gmk.net/shop/en/rin60/gmk1', price: null },
  { shop: 'Divinikey', region: 'US', url: 'https://divinikey.com/products/rin60', price: 460, currency: 'AUD', source: 'checked' },
] });
const item1 = rin();
await readShopPages([item1], [{ id: 'rin', listings: [{ shop: 'Keybay', url: 'https://keybay.tech/products/rin60', price: 325, currency: 'AUD', end: '2026-12-30', read: 'page' }],
  parts: [{ source: 'page', shop: 'Keybay', type: 'kit', price: 325, currency: 'AUD', available: true }, { source: 'page', shop: 'UniKeys', type: 'kit', price: 400, currency: 'AUD', available: true }] }], page2, 0);
assert.deepEqual(item1.listings.map((l) => [l.shop, l.price, l.currency, l.end ?? null]), [['UniKeys', 415.02, 'AUD', '2026-12-31'], ['Coffeekeys', 240, 'EUR', null], ['Keybay', 325, 'AUD', '2026-12-30'], ['Toro Studio', 420, 'AUD', null], ['GMK', null, undefined, null]],
  'a page that only sells parts keeps the tracker’s price, and one that can’t be read its last price');
assert.deepEqual(fetched.map((u) => new URL(u).hostname), ['unikeyboards.com', 'coffeekeys.eu', 'keybay.tech'], 'not the shops whose feed gave a price');
assert.deepEqual(item1.parts.map((x) => [x.source, x.shop, x.type, x.price, x.currency, x.available]), [['page', 'UniKeys', 'kit', 415.02, 'AUD', true], ['page', 'Keybay', 'kit', 325, 'AUD', true]]);
// hand-checked complete prices, and shops charging much less than one
const rates = { perAUD: { USD: 0.65, EUR: 0.6, GBP: 0.5, SGD: 0.85, CAD: 0.93 } };
const onibi = { category: 'keyboards', name: 'Ko-Onibi', kits: [], listings: [
  { shop: 'Swagkeys', region: 'KR', price: 92, currency: 'USD' }, { shop: 'Keybay', region: 'CA', price: 325, currency: 'AUD' },
  { shop: 'Delta Key Co', region: 'EU', price: 18, currency: 'EUR' }, { shop: 'KBDfans', region: 'CN', price: null }, { shop: 'Pantheon Keys', region: 'SG', price: 357, currency: 'SGD' }] };
const sheet = { kit: { price: 431, currency: 'AUD', shop: 'Thocc Exchange', url: 'https://thoccexchange.com/products/x' }, alsoAt: [{ shop: 'KBDfans', region: 'CN', price: 279, currency: 'USD', url: 'https://kbdfans.com/x' }],
  choices: [{ label: 'Weight bar', required: true, included: true, options: [{ price: 0 }, { price: 128 }] }] };
const listed = (i) => i.listings.map((l) => `${l.shop} ${l.price}${l.part ? '*' : ''}`);
const done = withChecked(onibi, sheet, rates);
assert.deepEqual(listed(done), ['Swagkeys 92*', 'Keybay 325*', 'Delta Key Co null', 'KBDfans 279', 'Pantheon Keys 357', 'Thocc Exchange 431']);
assert.deepEqual(withChecked(done, sheet, rates), done, 'the same when it’s done again');
assert.deepEqual(listed(withChecked(done, undefined, rates)), ['Swagkeys 92*', 'Keybay 325', 'Delta Key Co null', 'KBDfans 279', 'Pantheon Keys 357'], 'unchecked: compared with the other shops');
assert.equal(withChecked(done, undefined, rates).checked, undefined);
assert.equal(withChecked({ ...onibi, listings: [{ shop: 'KeyPro', price: 900, currency: 'TWD' }] }, sheet, rates).listings[0].price, 900, 'kept when there’s no rate to compare it with');
// what a card leads with
const lead = (i, fx = rates) => { const x = priceOf(i, fx); return x && `${x.before}${x.price} ${x.currency}${x.after}`; };
const partsApart = { kit: { price: 240, currency: 'USD', shop: 'KBDfans' }, choices: [
  { label: 'Plate', required: true, options: [{ price: 30 }, { price: 19.5 }] }, { label: 'PCB', required: true, options: [{ price: 26 }, { price: null }] }, { label: 'Foam', options: [{ price: 9 }] }] };
assert.equal(lead(done), 'From 279 USD for a complete kit at KBDfans', 'the cheapest of the shops checked: A$429');
assert.equal(lead(withChecked(onibi, sheet, { perAUD: { USD: 0.6 } })), 'From 431 AUD for a complete kit at Thocc Exchange');
assert.equal(lead(withChecked(onibi, sheet, { perAUD: {} })), 'From 431 AUD for a complete kit at Thocc Exchange', 'no rate to compare the other shop with');
assert.equal(lead(withChecked(onibi, partsApart, rates)), 'From 439.23 AUD with plate and PCB at KBDfans (A$369 without)');
assert.equal(lead(withChecked(onibi, { ...partsApart, choices: [{ label: 'PCB', required: true, options: [{ price: null }] }] }, rates)), 'From 240 USD at KBDfans, without PCB');
assert.equal(lead(withChecked(onibi, { kit: { price: 251.67, currency: 'GBP', shop: 'Prototypist' }, prebuilt: true, choices: [] }, rates)), '251.67 GBP built keyboard at Prototypist');
assert.equal(lead(withChecked(onibi, undefined, rates)), 'From 325 AUD at Keybay, may leave out parts', 'not the part-only price');
assert.equal(lead(rh), '215 AUD base kit at KeebzNCables', 'an Oceania shop’s');
assert.equal(lead({ ...rh, listings: rh.listings.map((l) => ({ ...l, available: l.shop === 'KLC' })) }), '240 AUD base kit at KLC', 'sold out in Oceania');
assert.equal(lead({ category: 'keycaps', kits: [{ name: 'From', price: 78, currency: 'USD' }], listings: [{ shop: 'NovelKeys', region: 'US', price: 26, currency: 'USD' }] }), 'From 78 USD');
assert.equal(lead({ category: 'keycaps', kits: [{ name: 'Novelties', price: 60, currency: 'USD' }, { name: 'Grand Base (WK)', price: 149, currency: 'EUR' }] }), '149 EUR Grand Base kit (WK)');
assert.equal(lead({ category: 'keycaps', kits: [] }), null);
console.log('Prices OK.');

// what the page lists (James, 2026-12-21): open or upcoming group buys and interest checks only
import { onTracker } from '../src/groupbuys-lib.js';
import { shopKind, gmkListing, gmkRecord } from './update-groupbuys.mjs';
const on = (x) => onTracker({ category: 'keycaps', profile: 'GMK', ...x }, today);
assert.ok(on({ kind: 'GB', status: 'live', end: '2026-12-27' }));
assert.ok(on({ kind: 'GB', status: 'live', start: '2027-01-05' }), 'opening soon');
assert.ok(on({ kind: 'IC', status: 'ic' }), 'interest check');
assert.ok(!on({ kind: 'Pre-order', status: 'live', end: '2026-12-27' }), 'pre-orders are left out');
assert.ok(!on({ kind: 'Extras', status: 'live' }));
assert.ok(!on({ kind: 'GB', status: 'live', end: '2026-12-10' }), 'closed by its end date');
for (const status of ['closed', 'production', 'shipping', 'complete', 'cancelled']) assert.ok(!on({ kind: 'GB', status }), status);
assert.ok(on({ kind: 'GB', status: 'unknown', source: 'geekhack', postedAt: '2026-12-10' }), 'a new thread whose dates couldn’t be read');
assert.ok(!on({ kind: 'GB', status: 'unknown', source: 'geekhack', postedAt: '2026-09-10' }));
assert.deepEqual(['[Pre-Order] GMK CYL 3077', '[GB] Class60 V2', 'GMK CYL Pilot', 'Group Buy - Sho Labs HHKB Aluminium Keycaps'].map((t) => shopKind(t, '')), ['Pre-order', 'GB', 'GB', 'GB']);
assert.equal(shopKind('GMK CYL Pilot', 'pre-order'), 'Pre-order');
assert.equal(shopKind('GMK CYL Pilot', 'group buy, pre-order'), 'GB');
const thocc = shopRecords(SHOPS.find((x) => x.id === 'thocc'), [
  { id: 5, title: 'Group Buy - Sho Labs HHKB Aluminium Keycaps', handle: 'sho', published_at: '2026-11-09', tags: [], options: [], variants: [{ price: '95.00', available: true }] },
  { id: 6, title: 'GMK CYL Salamander Group Buy', handle: 'sal', published_at: '2026-10-09', tags: [], options: [], variants: [{ price: '120.00', available: true }] },
  { id: 7, title: '[In Stock] GMK CYL Boneyard R2', handle: 'bone', published_at: '2026-10-09', tags: ['group buy'], options: [], variants: [{ price: '120.00', available: true }] },
], today);
assert.deepEqual(thocc.map((r) => [r.name, r.category, r.profile]), [['Sho Labs HHKB Aluminium', 'keycaps', null], ['GMK CYL Salamander', 'keycaps', 'GMK']], 'keycaps for an HHKB aren’t a 60% board; in-stock sales are skipped');

// GMK's own shop (saved 21 Dec 2026, trimmed)
const gmk = gmkListing(await readFile(new URL('gmk-group-buys.html', dir), 'utf8'));
assert.equal(gmk.pages, 9);
assert.deepEqual(gmk.products.map((x) => [x.name, x.number, x.price]), [['GMK CYL 2 Pack Add-on Kit Keycaps', 10116, 24.37], ['GMK CYL 3077 Keycaps', 10152, 14], ['GMK CYL ADA Keycaps', 10060, 139]]);
const g3077 = gmkRecord(gmk.products[1], await readFile(new URL('gmk-product.html', dir), 'utf8'), new Date('2026-12-21T00:00:00Z'));
assert.deepEqual([g3077.name, g3077.profile, g3077.kind, g3077.start, g3077.end, g3077.eta, g3077.status, g3077.listing.available, g3077.listing.currency],
  ['GMK CYL 3077', 'GMK', 'GB', '2026-11-20', '2026-12-20', 'Q3 2027', 'closed', false, 'EUR']);
console.log('Sources and merging OK.');

// calendar (James, 2026-12-22): opening and closing days by month, and the calendar files
import { calendarEvents, monthWeeks, calendarMonths, foldLine, toICS, googleLink, calendarFiles } from '../src/groupbuys-calendar.js';
const liminal = { id: 'x-gmk-liminal-1', name: 'GMK CYL Liminal', start: '2026-11-16', end: '2026-12-22', firstSeen: '2026-12-19', url: 'https://deltakeyco.com/products/x', kits: [{ name: 'Base', price: 89, currency: 'EUR' }], vendors: [{ name: 'Delta Key Co', region: 'EU' }, { name: 'Keebz N Cables', region: 'AU' }] };
const skies = { id: 'x-gmk-skies-1', name: 'GMK King of the Skies', start: '2026-12-22', end: null, kits: [], vendors: [] };
const wavez = { id: 'x-gmk-wavez-2', name: 'GMK CYL Wavez R2', start: null, end: null };
const evs = calendarEvents([skies, wavez, liminal, { ...skies, start: 'soon' }], today);
assert.deepEqual(evs.map((e) => [e.date, e.type, e.item.name]), [['2026-11-16', 'opens', 'GMK CYL Liminal'], ['2026-12-22', 'closes', 'GMK CYL Liminal'], ['2026-12-22', 'opens', 'GMK King of the Skies']], 'closing first on a shared day; no dates, no entry');
// December 2026 starts on a Tuesday, February 2027 on a Monday
assert.deepEqual([monthWeeks(2026, 11).length, monthWeeks(2026, 11)[0].slice(0, 2), monthWeeks(2026, 11).at(-1).slice(2)], [5, [null, '2026-12-01'], ['2026-12-30', '2026-12-31', null, null, null]]);
assert.deepEqual([monthWeeks(2027, 1).length, monthWeeks(2027, 1)[0][0], monthWeeks(2027, 1)[3][6]], [4, '2027-02-01', '2027-02-28']);
assert.deepEqual(calendarMonths([{ date: '2026-11-16' }, { date: '2027-02-15' }], '2026-12-22'), [{ year: 2026, month: 11 }, { year: 2027, month: 0 }, { year: 2027, month: 1 }]);
assert.deepEqual(calendarMonths([], '2026-12-22'), [{ year: 2026, month: 11 }]);
assert.equal(calendarMonths([{ date: '2029-01-01' }], '2026-12-22').length, 12, 'at most a year');
// lines over 75 bytes fold without splitting a character, and unfold to the same text
const longLine = 'DESCRIPTION:' + '超新星 Supernova – €179, '.repeat(9);
const folded = foldLine(longLine);
assert.ok(folded.split('\r\n').every((l) => Buffer.byteLength(l) <= 75));
assert.equal(folded.replace(/\r\n /g, ''), longLine);
const ics = toICS([liminal], { fx: { perAUD: { EUR: 0.6013 } }, site: 'https://example.com/', now: today });
const unfolded = ics.replace(/\r\n /g, '');
assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n') && !/[^\r]\n/.test(ics));
assert.ok(unfolded.includes('UID:x-gmk-liminal-1-closes@mkplanner\r\nDTSTAMP:20261219T000000Z\r\nDTSTART;VALUE=DATE:20261222\r\nDTEND;VALUE=DATE:20261223\r\nSUMMARY:GMK CYL Liminal closes\r\n'), 'its Oceania shop closes at the end of a Sydney day');
const [opensText, closesText] = [...unfolded.matchAll(/\r\nDESCRIPTION:(Group.*)/g)].map((m) => m[1]);
assert.equal(opensText, 'Group buy 16 Nov 2026 to 22 Dec 2026\\nA$148 Base kit (€89)\\nWhere to buy: Keebz N Cables (AU)\\, Delta Key Co (EU)\\nhttps://deltakeyco.com/products/x\\nOn the tracker: https://example.com/groupbuys.html?q=GMK%20CYL%20Liminal');
assert.equal(closesText, 'Group buy 16 Nov 2026 to 22 Dec 2026\\nA$148 Base kit (€89)\\nEstimated closing times in Sydney:\\nKeebz N Cables (AU): end of Tue 22 Dec\\nDelta Key Co (EU): 10 am Wed 23 Dec\\nhttps://deltakeyco.com/products/x\\nOn the tracker: https://example.com/groupbuys.html?q=GMK%20CYL%20Liminal');
assert.ok(unfolded.includes('TRIGGER:-PT15H') && unfolded.includes('TRIGGER:PT9H'), 'reminders: 9 am the day before it closes, 9 am the day it opens');
assert.ok(!/X-WR-CALNAME|REFRESH/.test(ics), 'one buy is a file to import, not a feed');
assert.ok(/X-WR-CALNAME:Group buys\r\nREFRESH-INTERVAL;VALUE=DURATION:PT12H/.test(toICS([liminal], { name: 'Group buys', now: today })));
assert.equal(toICS([liminal], { now: today }), toICS([liminal], { now: at('2026-12-21T20:37:00Z') }), 'the same buy writes the same file');
assert.ok(toICS([{ ...liminal, end: '2026-12-31' }], { now: today }).includes('DTEND;VALUE=DATE:20270101'));
assert.ok(googleLink(evs[1], {}).startsWith('https://calendar.google.com/calendar/render?action=TEMPLATE&text=GMK%20CYL%20Liminal%20closes&dates=20261222/20261223&details='));
// elsewhere it's an entry at the estimated time, with a reminder at 9 am in Sydney the day before
const abroad = { ...liminal, vendors: [{ name: 'Bowl Keyboards', region: 'US', url: 'https://bowlkeyboards.com/x' }, { name: 'Delta Key Co', region: 'EU', url: 'https://deltakeyco.com/x' }] };
const closingEntry = (item, now = today) => toICS([{ ...item, start: null }], { now }).replace(/\r\n /g, '').split('\r\n').filter((l) => /^(DT(START|END)|SUMMARY|DESCRIPTION:GMK CYL Liminal|TRIGGER)/.test(l));
assert.deepEqual(closingEntry(abroad), ['DTSTART:20261222T230000Z', 'SUMMARY:GMK CYL Liminal closes (est.)', 'DESCRIPTION:GMK CYL Liminal closes tomorrow\\, about 10 am', 'TRIGGER:-PT25H']);
assert.deepEqual(closingEntry(abroad, at('2026-12-23T00:00:00Z')), ['DTSTART:20261223T050000Z', 'SUMMARY:GMK CYL Liminal closes (est.)', 'DESCRIPTION:GMK CYL Liminal closes tomorrow\\, about 4 pm', 'TRIGGER:-PT31H'], 'the last shop, once the one it links to has closed');
assert.equal(closingEntry({ ...abroad, vendors: [{ name: 'NeoMacro', region: 'IN' }] }).at(-1), 'TRIGGER:-PT20H30M');
assert.equal(closingEntry({ ...abroad, end: '2027-04-03', vendors: [abroad.vendors[0]] }).at(-1), 'TRIGGER:-PT30H', '2 pm on the day Sydney’s clocks go back');
const sameDay = calendarEvents([{ ...liminal, end: '2026-12-23' }, abroad, { ...abroad, name: 'Rin60', vendors: [{ name: 'KBDfans', region: 'CN' }] }, { ...skies, start: '2026-12-23' }], today).filter((e) => e.date === '2026-12-23');
assert.deepEqual(sameDay.map((e) => [e.item.name, e.type, e.time]), [['Rin60', 'closes', '3 am'], ['GMK CYL Liminal', 'closes', '10 am'], ['GMK CYL Liminal', 'closes', undefined], ['GMK King of the Skies', 'opens', undefined]]);
assert.ok(googleLink(calendarEvents([abroad], today)[1], {}).includes('text=GMK%20CYL%20Liminal%20closes%20(est.)&dates=20261222T230000Z/20261222T230000Z&details='));
const cals = calendarFiles([liminal, wavez, skies, { ...skies, id: 'X/GMK-Skies 1' }], { now: today });
assert.deepEqual([[...cals.files.keys()], cals.names.get('x-gmk-skies-1'), cals.names.has('x-gmk-wavez-2')], [['x-gmk-liminal-1.ics', 'x-gmk-skies-1.ics', 'x-gmk-skies-1-2.ics'], 'x-gmk-skies-1.ics', false]);
console.log('Calendar OK.');
