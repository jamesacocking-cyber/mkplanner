// Checks the tactile switch curation against saved samples of the shops' data.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { merge, isTactileSwitch, parseVideos, parseRating, parseBlogFeed, matchWriteup, fromShopify, fromMilktooth, parseStock, packOf, pagePack, cleanName, fromOldFile, SHOPS } from './update-tactile-switches.mjs';
import { groupSwitches, groupKey, toAud, perSwitchAud, isNewGroup, isExcludedBrand, findGroup } from '../src/switch-groups.js';
import { tiersFor, forces } from '../src/weights.js';

const { products } = JSON.parse(await readFile(new URL('./fixtures/unikeys-products.json', import.meta.url), 'utf8'));
const shop = Object.fromEntries(SHOPS.map((s) => [s.id, s]));
// one day's read of UniKeys alone, as merge() takes it
const uk = (list) => ({ unikeys: { items: list.filter(isTactileSwitch).map((p) => fromShopify(shop.unikeys, p)), listed: new Set(list.map((p) => `unikeys:${p.id}`)) } });
const U = (n) => `unikeys:${n}`;

assert.deepEqual(products.map(isTactileSwitch), [true, true, false, false, true, false], 'keeps tactiles, drops linears and testers');

const day1 = merge(null, uk(products), new Date('2026-12-01T00:00:00Z'));
const [nezuko, meteor, bluebell] = day1.data.items;
assert.equal(day1.data.count, 3);
assert.deepEqual(nezuko.specs, { type: 'Light Tactile', stem: 'POM', bottomOutForce: '53 gf / 58 gf', totalTravel: '4.0 ± 0.2 mm' }, 'reads spec tables with markup in the cells');
assert.equal(meteor.name, 'HMX White Meteor', 'newest listing first, name cleaned');
assert.equal(bluebell.url, 'https://unikeyboards.com/products/wingtree-yowzers-tactile-switch-factory-lubed-10pcs');
assert.equal(bluebell.pack, 10);
assert.equal(bluebell.price, 3.5);
assert.equal(bluebell.specs.stem, 'POM');
assert.equal(bluebell.specs.bottomOutForce, '48gf / 53gf');
assert.equal(meteor.specs.tactileForce, '58gf');
assert.equal(meteor.specs.preTravel, '2.0mm');
assert.equal(meteor.specs.topHousing, 'PC / Nylon');
assert.match(bluebell.overview, /^48gf \/ 53gf bottom-out, 3\.3mm total travel\. POM stem, PA66 housing, 19mm KOS spring, 5-pin\. Factory lubed\. The Bluebell is a crisp/);
assert.doesNotMatch(bluebell.overview, /Shipping/);
assert.match(meteor.overview, /^58gf tactile peak, 45gf actuation, 62gf bottom-out, 2\.0mm pre-travel, 3\.6mm total travel\. POK stem, PC \/ Nylon housing\./);

// next day: Bluebell delisted, a new one appears; firstSeen is kept
const next = structuredClone(products.slice(1, 4));
next.push({ ...products[0], id: 99, title: 'Wingtree Qingyan Tactile Switch (35PCS)', handle: 'qingyan', published_at: '2026-12-02T09:00:00-05:00' });
const day2 = merge(day1.data, uk(next), new Date('2026-12-02T00:00:00Z'));
assert.deepEqual(day2.added, ['Wingtree Qingyan (UniKeys)']);
assert.equal(day2.data.count, 2);
assert.equal(day2.data.seededOn, '2026-12-01');
const byId = Object.fromEntries(day2.data.items.map((i) => [i.id, i]));
assert.equal(byId[U(99)].firstSeen, '2026-12-02');
assert.equal(byId[U(12721900781886)].firstSeen, '2026-12-01');
assert.equal(byId[U(12686929723710)].gone, true);
assert.equal(byId[U(12686929723710)].goneSince, '2026-12-02');
assert.equal(byId[U(12686929723710)].stock.level, 'out');

// an item the rules now leave out is dropped, not shown as delisted
const day3 = merge({ ...day2.data, items: [...day2.data.items, { id: U(products[5].id), shop: 'unikeys', name: 'Bundle' }] }, uk(next.concat(products[5])), new Date('2026-12-03T00:00:00Z'));
assert.ok(!day3.data.items.some((i) => i.id === U(products[5].id)));

// a shop that can't be read keeps its listings; nothing is marked delisted
const failed = merge(day2.data, { unikeys: { error: 'HTTP 503' } }, new Date('2026-12-04T00:00:00Z'));
assert.equal(failed.data.items.filter((i) => !i.gone).length, 2);
assert.equal(failed.data.shops.unikeys.ok, false);
assert.equal(failed.data.shops.unikeys.error, 'HTTP 503');

// videos embedded in a listing, labelled from the text above them
const vids = parseVideos('<h3>Review Video</h3><p>Full Review &amp; Back-to-Back Sound Test, tested by shylocutus</p><iframe src="https://www.youtube.com/embed/2MhDG3q8hzw"></iframe><iframe src="https://www.youtube-nocookie.com/embed/2MhDG3q8hzw?rel=0"></iframe><p>Foamed typing review</p><iframe src="https://www.youtube-nocookie.com/embed/ygDrNafZrkk?rel=0"></iframe>');
assert.deepEqual(vids, [
  { id: '2MhDG3q8hzw', label: 'Full Review & Back-to-Back Sound Test, tested by shylocutus', kind: 'sound' },
  { id: 'ygDrNafZrkk', label: 'Foamed typing review', kind: 'review' },
]);

// star ratings, in the three forms a page can carry them
assert.deepEqual(parseRating('<script type="application/ld+json">{"@type":"Product","aggregateRating":{"@type":"AggregateRating","ratingValue":"4.8","reviewCount":"12"}}</script>'), { value: 4.8, count: 12 });
assert.deepEqual(parseRating('<div class="loox-rating" data-id="1" data-rating="4.9" data-raters="31"></div>'), { value: 4.9, count: 31 });
assert.deepEqual(parseRating('<span>5.0</span><span>(1 reviews)</span>'), { value: 5, count: 1 });
assert.deepEqual(parseRating('<p>Overall rating: 4.5 / 5 from 6 reviews.</p>'), { value: 4.5, count: 6 });
assert.equal(parseRating('<p>No reviews yet</p>'), null);

// UniKeys' own written reviews
const posts = parseBlogFeed('<feed><entry><title>Wingtree Nezuko Light Tactile Switch Review</title><link rel="alternate" type="text/html" href="https://unikeyboards.com/blogs/unikeys-switch-reviews/nezuko"/></entry><entry><title>HMX Meteor Review</title><link rel="alternate" href="https://unikeyboards.com/blogs/unikeys-switch-reviews/meteor"/></entry></feed>');
assert.equal(posts.length, 2);
assert.equal(matchWriteup({ name: 'Wingtree Nezuko Light', vendor: 'WingTree' }, posts)?.url, 'https://unikeyboards.com/blogs/unikeys-switch-reviews/nezuko');
assert.equal(matchWriteup({ name: 'HMX White Meteor', vendor: 'HMX' }, posts), null, 'every distinctive word must match');
const typeR = parseBlogFeed('<feed><entry><title>Gateron x Siliworks Type R Tactile: Review by Vere</title><link rel="alternate" href="https://unikeyboards.com/blogs/unikeys-switch-reviews/type-r"/></entry></feed>');
assert.equal(matchWriteup({ name: 'SILLYWORKS X GATERON Type R', vendor: 'Gateron' }, typeR, new Set(['sillyworks', 'gateron', 'siliworks']))?.url,
  'https://unikeyboards.com/blogs/unikeys-switch-reviews/type-r', 'collab brands are ignored, even misspelt');
assert.deepEqual(parseVideos('<script>var x = "https://www.youtube.com/embed/AAAAAAAAAAA";</script><p>Sound Test</p><iframe src="https://www.youtube.com/embed/BBBBBBBBBBB"></iframe>').map((v) => v.id), ['BBBBBBBBBBB'], 'ignores scripts');

// Milktooth-style weight tiers
assert.deepEqual(forces('48/52/58±2g'), [48, 52, 58]);
assert.deepEqual(forces('53 ± 3 gf'), [53]);
assert.deepEqual(tiersFor({ bottomOutForce: '45g' }).map((t) => t.id), ['ultra-light']);
assert.deepEqual(tiersFor({ bottomOutForce: '52g' }).map((t) => t.id), ['medium-light']);
assert.deepEqual(tiersFor({ bottomOutForce: '55 gf / 62 gf' }).map((t) => t.id), ['medium']);
assert.deepEqual(tiersFor({ bottomOutForce: '62.5g / 67g' }).map((t) => t.id), ['medium-heavy']);
assert.deepEqual(tiersFor({ bottomOutForce: '70gf' }).map((t) => t.id), ['heavy']);
assert.deepEqual(tiersFor({ bottomOutForce: '80gf' }).map((t) => t.id), ['extra-heavy']);
assert.deepEqual(tiersFor({}), []);

// ratings and write-ups carry through merge; a failed rating fetch keeps yesterday's
const withExtras = merge(null, uk(products), new Date('2026-12-01T00:00:00Z'), {
  ratings: new Map([[U(12721900781886), { value: 4.7, count: 3 }]]), videos: new Map([[U(12721900781886), [{ id: 'CCCCCCCCCCC', label: 'Sound test', kind: 'sound' }]]]), posts, fx: { AUD: 1.55, date: '2026-12-01', source: 'test' } });
const meteorX = withExtras.data.items.find((i) => i.id === U(12721900781886));
assert.deepEqual(meteorX.rating, { value: 4.7, count: 3 });
assert.deepEqual(meteorX.videos.map((v) => v.id), ['CCCCCCCCCCC'], 'videos from the product page');
assert.equal(withExtras.data.items.find((i) => i.id === U(3)).writeup.title, 'Wingtree Nezuko Light Tactile Switch Review');
assert.equal(withExtras.data.fx.AUD, 1.55);
const kept = merge(withExtras.data, uk(products), new Date('2026-12-02T00:00:00Z'), { ratings: new Map() });
assert.deepEqual(kept.data.items.find((i) => i.id === U(12721900781886)).rating, { value: 4.7, count: 3 });
assert.equal(kept.data.items.find((i) => i.id === U(12721900781886)).videos.length, 1, 'page videos kept when the page fails');
assert.equal(kept.data.fx.AUD, 1.55);


// ---------- the other shops ----------

// Cafege: "… Tactiles" with no "switch" anywhere, and a product mixing linear and tactile variants
const cafege = [
  { id: 1, title: 'Cherry MX Brown Tactiles', product_type: '', tags: ['brown', 'Cherry', 'MX', 'tactile'], vendor: 'Cafege', handle: 'cherry-hyperglide-brown-tactiles', body_html: '<p>Ten switches.</p>',
    variants: [{ title: 'MX1A', price: '5.00', available: false }, { title: 'MX2A Unlubed', price: '5.00', available: true }] },
  { id: 2, title: "Haimu x Geonworks' Switches", product_type: '', tags: ['geon', 'Haimu', 'linear', 'silent tactile', 'tactile'], vendor: 'Cafege', handle: 'haimu', body_html: '',
    variants: [{ title: 'Black (Linear)', price: '4.50', available: true }, { title: 'White (Tactile)', price: '4.50', available: false }, { title: 'Yellow (Silent Tactile)', price: '4.80', available: true }] },
  { id: 3, title: 'Switch Sliders', product_type: '', tags: ['Slider', 'Switch'], vendor: 'Cafege', handle: 'sliders', body_html: '', variants: [{ title: 'Teal', price: '13', available: true }] },
  { id: 4, title: 'BSUN Pine Tactiles', product_type: '', tags: [], vendor: 'Cafege', handle: 'bsun-pine', body_html: '', variants: [{ title: 'Default Title', price: '7.70', available: false }] },
];
assert.deepEqual(cafege.map(isTactileSwitch), [true, true, false, true]);
const brown = fromShopify(shop.cafege, cafege[0]);
assert.equal(brown.name, 'Cherry MX Brown');
assert.equal(brown.vendor, '', "the shop's own name isn't the maker");
assert.equal(brown.currency, 'AUD');
assert.equal(brown.url, 'https://cafege.com.au/products/cherry-hyperglide-brown-tactiles');
const haimu = fromShopify(shop.cafege, cafege[1]);
assert.equal(haimu.price, 4.8, 'only the tactile variants count');
assert.equal(haimu.available, true);

// Keebz N Cables: weight variants, pack-size variants, pre-orders, mislabelled linears (Ktechs)
const knc = [
  { id: 10, title: 'WingTree x Zuoce Studio Matcha Cream Light Tactile Switches', product_type: 'Keyboard Switches', tags: ['Medium', 'Switches', 'Tactile'], vendor: 'Wingtree', handle: 'matcha', body_html: '<p>1 quantity = 10 switches</p>',
    variants: [{ title: '42g', price: '4.80', available: true }, { title: '55g', price: '4.80', available: true }] },
  { id: 11, title: 'F-ROW Hollow Tips Tactile Switches', product_type: 'Keyboard Switches', tags: ['Tactile'], vendor: 'F-ROW', handle: 'frow', body_html: '',
    variants: [{ title: '35', price: '25.00', available: true }, { title: '70', price: '45.00', available: true }] },
  { id: 12, title: '[Pre-order] Huano Sakura V2 Tactile Switches', product_type: 'Keyboard Switches', tags: ['Tactile'], vendor: 'Huano', handle: 'sakura', body_html: '', variants: [{ title: 'Default Title', price: '6.50', available: true }] },
  { id: 13, title: 'Switchmas Mystery Box 2026', product_type: '', tags: ['new'], vendor: 'Keebz N Cables', handle: 'box', body_html: '', variants: [{ title: 'Default Title', price: '35', available: true }] },
  { id: 14, title: 'Keygeek Kuriyama Linear Switches', product_type: 'Switches', tags: ['instock', 'Switches', 'tactile'], vendor: 'Keygeek', handle: 'k', body_html: '', variants: [] },
];
assert.deepEqual(knc.map(isTactileSwitch), [true, true, true, false, false]);
assert.deepEqual(['JWICK T1 Tactile Switch Bottom Housings', 'Haimu Moonlight Pro Silent Tactile HE', 'Nuphy Moss Low Profile Tactile Switch', 'MX2A Brixies, Deconstructed, Unlubed. Tactile Switch', 'LICHICX Raw Silent Linear/Tactile Switches']
  .map((title) => isTactileSwitch({ title, tags: [], product_type: 'Switches' })), [false, false, false, false, true], 'parts, magnetic and low-profile switches are left out');
const matcha = fromShopify(shop.knc, knc[0]);
assert.equal(matcha.specs.bottomOutForce, '42g / 55g', 'weight variants become the bottom-out force');
assert.equal(matcha.pack, 10);
assert.equal(matcha.name, 'WingTree x Zuoce Studio Matcha Cream Light');
const frow = fromShopify(shop.knc, knc[1]);
assert.deepEqual([frow.price, frow.pack], [45, 70], 'the cheapest switch, whichever pack');
const sakura = fromShopify(shop.knc, knc[2]);
assert.equal(sakura.name, 'Huano Sakura V2');
assert.equal(sakura.preorder, true);

assert.equal(packOf('Wingtree Nezuko (10PCS)'), 10);
assert.equal(packOf('x 35'), 35);
assert.equal(packOf('10 switches per order'), 10);
assert.equal(packOf('Sold in a pack of 10.'), 10);
assert.equal(packOf('Default Title'), null);
assert.equal(packOf('Tecsee Purple Panda Switches (x10)'), 10);
assert.equal(packOf('C³ x TKC Kiwi Switches x10'), 10);
assert.equal(cleanName('Tecsee Purple Panda Switches (x10)'), 'Tecsee Purple Panda');
assert.equal(cleanName('Gateron Baby Kangaroo Switches (X10)'), 'Gateron Baby Kangaroo');
assert.equal(packOf('2024'), null);
// the wordings that were missed, which made a pack of 10 look like one switch
assert.equal(packOf('CHERRY MX Falcon Tactile Switch (10PCS） '), 10, 'a full-width bracket');
assert.equal(cleanName('CHERRY MX Falcon Tactile Switch (10PCS） '), 'CHERRY MX Falcon');
assert.equal(packOf('Switches are sold in packs of 10.'), 10);
assert.equal(packOf('These switches come in packs of 35'), 35);
assert.equal(packOf('Quantity 1 = 10 switches.'), 10);
assert.equal(packOf('1 = 10 switches'), 10);
assert.equal(packOf('Orders of 80 switches or more come with a novelty cup'), null);
const kachang = fromShopify(shop.knc, { id: 15, title: 'Ice Kachang V2 Tactile Switches (Hand Lubed or Unlubed)', vendor: '', handle: 'kachang', body_html: '',
  options: [{ name: 'Lube' }, { name: 'Number of Switches' }],
  variants: [{ title: 'Lubed / 10', option1: 'Lubed', option2: '10', price: '5.50', available: true }, { title: 'Unlubed / 10', option1: 'Unlubed', option2: '10', price: '4.50', available: true }] });
assert.deepEqual([kachang.price, kachang.pack], [4.5, 10], 'a pack size among the options');
const byWeight = fromShopify(shop.knc, { id: 16, title: 'Some Tactile Switches', vendor: '', handle: 'w', body_html: '', options: [{ name: 'Spring weight' }],
  variants: [{ title: '62', option1: '62', price: '5.00', available: true }] });
assert.equal(byWeight.pack, null, "a spring weight isn't a pack size");
// Ktechs says it only on the product page, beside the quantity box
assert.equal(pagePack('<div class="qty"><span>1 Qty = </span><b>33</b> switches</div><section>You may also like</section><p>Sold in packs of 10</p>'), 33);
assert.equal(pagePack('<p>Switches are sold in packs, and the price shown is for the whole pack.</p><h2>Related products</h2><p>Falcon (10PCS)</p>'), null);
// a sampler that only its description gives away
assert.equal(isTactileSwitch({ title: 'KnC Exclusives 3rd Edition', product_type: 'Keyboard Switches', tags: ['Tactile'], body_html: '<p>With so many sample packs out there, we do one too.</p>' }), false);
assert.equal(isTactileSwitch({ title: 'Matcha Tactile Switches', product_type: 'Keyboard Switches', tags: [], body_html: '<p>Try our sample pack first.</p>' }), true);
assert.equal(cleanName('Gateron Type R Tactile Switches'), 'Gateron Type R');
assert.equal(cleanName('GATERON G Pro 3.0 Brown Tactile Switch Edition'), 'GATERON G Pro 3.0 Brown');
assert.equal(cleanName('Durock Medium Tactile Tactile Switch'), 'Durock Medium Tactile');

// stock wording on product pages
assert.deepEqual(parseStock('<header>Only 2 left in cart</header><div class="product"><p>Low stock - 4 items left</p><p>Backordered, shipping soon</p></div><section>You may also like</section><p>Only 1 left</p>'),
  { qty: 4, low: true, backorder: true });
assert.deepEqual(parseStock('<div><span>In stock</span></div>'), { qty: null, low: false, backorder: false });
assert.equal(parseStock('<p>In stock, ready to ship</p><p class="hidden">Backordered, shipping soon</p>').backorder, false, "a theme's hidden alternative isn't the state");
assert.equal(parseStock('<div>Hurry, only 7 left!</div>').qty, 7);
assert.equal(parseStock('<div>23 in stock</div>').qty, 23);
assert.equal(parseStock('<script>var p = {"variants":[{"inventory_quantity":12},{"inventory_quantity":-3},{"inventory_quantity":5}]};</script>').qty, 17);
assert.deepEqual(parseRating('<div class="jdgm-prev-badge" data-average-rating="4.67" data-number-of-reviews="3"></div>'), { value: 4.67, count: 3 });

// stock carried through merge, with a log of changes
const kncDay = (stock, when) => merge(prevKnc, { knc: { items: [fromShopify(shop.knc, knc[1])], listed: new Set(['knc:11']) } }, new Date(when), { stock: new Map([['knc:11', stock]]) });
let prevKnc = null;
const s1 = kncDay({ qty: 40, low: false, backorder: false }, '2026-12-18T00:00:00Z'); prevKnc = s1.data;
const s2 = kncDay({ qty: 40, low: false, backorder: false }, '2026-12-18T03:00:00Z'); prevKnc = s2.data;
const s3 = kncDay({ qty: 8, low: true, backorder: false }, '2026-12-18T06:00:00Z');
const frowStock = s3.data.items[0];
assert.deepEqual(frowStock.stock, { level: 'low', qty: 8 });
assert.deepEqual(frowStock.stockLog, [{ at: '2026-12-18T00', level: 'in', qty: 40 }, { at: '2026-12-18T06', level: 'low', qty: 8 }], 'only changes are logged');
assert.equal(s3.data.shops.knc.seededOn, '2026-12-18');
const noPack = { ...fromShopify(shop.knc, knc[1]), pack: null };
assert.equal(merge(s3.data, { knc: { items: [noPack], listed: new Set(['knc:11']) } }, new Date('2026-12-18T09:00:00Z')).data.items[0].pack, 70, "a pack size stays known when a product page can't be read");
assert.equal(s3.data.shops.knc.currency, 'AUD');

// Milktooth product pages (JSON-LD where there is one, the spec sheet otherwise)
const mtPage = `<html><head><meta property="og:title" content="Durock Medium Tactile Tactile Switch | Milktooth"><meta property="og:image" content="https://img/m.jpg"></head>
<body><nav>Linear Tactile Clicky</nav><h1>Durock Medium Tactile Tactile Switch</h1><p>Pronounced yet balanced tactility with a jelly-like sound signature, for people who like a clear bump.</p>
<span>$4.25 USD</span><span>$5.50 USD</span><p>10 switches per order</p><p>Out of stock</p><button>Notify me when back in stock</button>
<div><div>Type</div><div>Tactile</div><div>Actuation force</div><div>48g</div><div>Bottom-out force</div><div>65g</div><div>Total travel</div><div>4mm</div>
<div>Mount type</div><div>PCB (5-pin)</div><div>Top housing</div><div>Polycarbonate</div><div>Bottom housing</div><div>Nylon</div><div>Stem</div><div>POM</div><div>Spring</div><div>Gold-plated</div></div>
<a href="https://www.youtube.com/watch?v=LxGt5cZLYHs">Watch the typing demo video</a><footer><a href="https://www.youtube.com/@milktooth">YouTube</a></footer></body></html>`;
const mt = fromMilktooth(shop.milktooth, 'https://milktooth.com/products/medium-tactile', mtPage);
assert.equal(mt.id, 'milktooth:medium-tactile');
assert.equal(mt.name, 'Durock Medium');
assert.equal(mt.price, 4.25);
assert.equal(mt.pack, 10);
assert.equal(mt.available, false);
assert.equal(mt.specs.bottomOutForce, '65g');
assert.equal(mt.specs.actuationForce, '48g');
assert.equal(mt.specs.topHousing, 'Polycarbonate');
assert.equal(mt.specs.pins, '5 pins');
assert.equal(fromMilktooth(shop.milktooth, 'https://milktooth.com/products/m2', mtPage.replace('PCB (5-pin)', 'PCB mount (5-pin)')).specs.pins, '5 pins');
assert.equal(fromMilktooth(shop.milktooth, 'https://milktooth.com/products/m', mtPage.replace('<div>Spring</div>', '<div>Factory lubed</div><button>Show more data</button><div>Spring</div>')).specs.lube, undefined, "a button isn't a spec value");
assert.deepEqual(mt.videos.map((v) => [v.id, v.kind]), [['LxGt5cZLYHs', 'sound']]);
assert.equal(mt.image, 'https://img/m.jpg');
assert.equal(fromMilktooth(shop.milktooth, 'https://milktooth.com/products/ice-king-linear', mtPage.replace('<div>Tactile</div>', '<div>Linear</div>').replace(/Tactile Tactile/g, 'Ice King Linear')), null, 'linears are skipped');
assert.equal(fromMilktooth(shop.milktooth, 'https://milktooth.com/products/x', '<html><body>Loading…</body></html>'), undefined, 'an unreadable page is neither kept nor skipped');
const ld = fromMilktooth(shop.milktooth, 'https://milktooth.com/products/bittersweet', `<script type="application/ld+json">{"@type":"Product","name":"Bittersweet","brand":{"name":"Akko"},"image":["https://img/b.jpg"],"offers":{"price":"3.11","priceCurrency":"USD","availability":"https://schema.org/InStock"}}</script><div>Type</div><div>Tactile</div><div>Bottom-out force</div><div>60g</div>`);
assert.deepEqual([ld.name, ld.vendor, ld.price, ld.available, ld.image], ['Bittersweet', 'Akko', 3.11, true, 'https://img/b.jpg']);

// ---------- one card per switch across shops ----------

assert.equal(groupKey({ name: 'Wingtree x Yowzers Bluebell', vendor: 'Wingtree' }), groupKey({ name: 'Wingtree Bluebell', vendor: 'WingTree' }));
assert.equal(groupKey({ name: 'WingTree Golden Apple V2', vendor: 'Wingtree' }), groupKey({ name: 'Wingtree Golden Apple V2.0', vendor: '' }));
assert.equal(groupKey({ name: 'Gateron Type R', vendor: 'Gateron' }), groupKey({ name: 'SILLYWORKS X GATERON Type R', vendor: 'Gateron' }));
assert.equal(groupKey({ name: 'HMX Snowfall', vendor: 'HMX' }), groupKey({ name: 'Snowfall', vendor: '' }));
// names shops word differently
assert.equal(groupKey({ name: 'BSUN Hollow Tip', vendor: 'BSUN' }), groupKey({ name: 'Bsun Hollow Tips', vendor: 'Bsun' }), 'a plural is the same word');
assert.equal(groupKey({ name: 'Haimu Lotus' }), 'lotus', '"Lotus" keeps its s');
assert.equal(groupKey({ name: 'WingTree Golden Apple V2 PEI', vendor: 'Wingtree' }), groupKey({ name: 'WINGTREE Golden Apple V2', vendor: 'WingTree' }));
assert.equal(groupKey({ name: 'Akko Lavender Pro V3', vendor: 'Akko' }), groupKey({ name: 'Akko V3 Lavender Purple Pro', vendor: 'Akko' }));
const hollow = groupSwitches({ fx: { AUD: 1.5, rates: { AUD: 1, USD: 1.5 } }, shops: {}, items: [
  { id: 'unikeys:1', shop: 'unikeys', name: 'BSUN Hollow Tip', vendor: 'BSUN', price: 29, currency: 'AUD', pack: 35, available: false, specs: {}, videos: [] },
  { id: 'knc:2', shop: 'knc', name: 'F-ROW Hollow Tips', vendor: 'F-ROW', price: 25, currency: 'AUD', pack: 35, available: true, specs: {}, videos: [] },
  { id: 'milktooth:3', shop: 'milktooth', name: 'Bsun Hollow Tips', vendor: 'Bsun', price: 5.29, currency: 'USD', pack: 10, available: true, specs: {}, videos: [] },
] });
assert.equal(hollow.length, 1, "F-ROW is Keebz N Cables' own label, not a different maker");
assert.equal(hollow[0].offers.length, 3);
assert.equal(findGroup(hollow, 'hollow tips')?.id, 'hollow tip', 'an id saved before plurals matched still finds its switch');
assert.equal(findGroup(hollow, 'something else'), undefined);
assert.notEqual(groupKey({ name: 'Durock Medium Tactile', vendor: 'Durock' }), groupKey({ name: 'Kailh Medium', vendor: 'Kailh' }), "plain words keep their maker");
assert.notEqual(groupKey({ name: 'Cherry MX Brown', vendor: '' }), groupKey({ name: 'Kailh Box Brown', vendor: '' }));

const fx = { AUD: 1.5, rates: { AUD: 1, USD: 1.5, SGD: 1.15 } };
assert.equal(toAud(10, 'USD', fx), 15);
assert.equal(toAud(10, 'SGD', fx), 11.5);
assert.equal(toAud(10, 'AUD', fx), 10);
const shops = { unikeys: { seededOn: '2026-12-01' }, knc: { seededOn: '2026-12-01' }, milktooth: { seededOn: '2026-12-01' } };
const grouped = groupSwitches({ fx, shops, items: [
  { id: 'unikeys:1', shop: 'unikeys', name: 'Wingtree Bluebell', vendor: 'WingTree', price: 3.5, currency: 'USD', pack: 10, available: false, publishedAt: '2026-12-10T00:00:00Z', specs: { stem: 'POM' }, videos: [{ id: 'A' }], rating: { value: 5, count: 1 }, overview: 'a' },
  { id: 'knc:2', shop: 'knc', name: 'Wingtree x Yowzers Bluebell', vendor: 'Wingtree', price: 5.3, currency: 'AUD', pack: 10, available: true, publishedAt: '2026-12-12T00:00:00Z', specs: { bottomOutForce: '53g', stem: 'POM' }, videos: [{ id: 'A' }, { id: 'B' }], rating: { value: 4, count: 3 }, overview: 'b' },
  { id: 'milktooth:x', shop: 'milktooth', name: 'Durock Medium', vendor: 'Durock', price: 4.25, currency: 'USD', pack: 10, available: true, firstSeen: '2026-12-01', specs: {}, videos: [], overview: 'c' },
] });
assert.equal(grouped.length, 2);
const apart = groupSwitches({ fx, shops, items: [
  { id: 'ktechs:1', shop: 'ktechs', name: 'Haimu Sea Salt', vendor: 'Haimu', specs: {}, videos: [] },
  { id: 'milktooth:1', shop: 'milktooth', name: 'MMD Sea Salt', vendor: 'MMD', specs: {}, videos: [] },
  { id: 'ktechs:2', shop: 'ktechs', name: 'T1', vendor: 'Ktechs', specs: {}, videos: [] },
  { id: 'milktooth:2', shop: 'milktooth', name: 'Durock T1', vendor: 'Durock', specs: {}, videos: [] },
] });
assert.equal(apart.length, 3, 'different makers stay apart; a listing with no maker joins');
const bell = grouped.find((g) => g.key === 'bluebell');
assert.equal(bell.name, 'Wingtree Bluebell', "UniKeys' name leads");
assert.deepEqual(bell.specs, { stem: 'POM', bottomOutForce: '53g' });
assert.deepEqual(bell.videos.map((v) => v.id), ['A', 'B']);
assert.deepEqual(bell.rating, { value: 4.25, count: 4, shops: 2 });
assert.equal(bell.cheapest.shop, 'knc', 'in stock beats cheaper but sold out');
assert.equal(bell.listedAt, '2026-12-10T00:00:00Z');
assert.ok(isNewGroup(bell, new Date('2026-12-18').getTime()));
// a listing that doesn't say how many switches it holds has no price per switch, and comes last
const lotus = [
  { id: 'ktechs:3', shop: 'ktechs', name: 'Haimu Lotus', vendor: 'Haimu', price: 0.5, currency: 'SGD', pack: null, available: true, specs: {}, videos: [] },
  { id: 'milktooth:3', shop: 'milktooth', name: 'Haimu Lotus', vendor: 'Haimu', price: 9, currency: 'USD', pack: 10, available: true, specs: {}, videos: [] },
];
assert.equal(perSwitchAud(lotus[0], fx), null);
assert.equal(perSwitchAud(lotus[1], fx), 1.35);
assert.equal(groupSwitches({ fx, shops, items: lotus })[0].cheapest.shop, 'milktooth');
assert.equal(groupSwitches({ fx, shops, items: lotus.slice(0, 1) })[0].cheapest.shop, 'ktechs', 'still shown when no other shop has it');
assert.ok(!isNewGroup(grouped.find((g) => g.key !== 'bluebell'), new Date('2026-12-18').getTime()), "a shop's first check isn't news");

// brands James isn't interested in: Gateron, Gazzew, Invyr, Cherry, Wuque Studio, Outemu
const brand = (name, vendor = '', specs = {}) => isExcludedBrand({ name, title: name, vendor, specs });
for (const [name, vendor] of [['SILLYWORKS X GATERON Type R', 'Gateron'], ['Gateron x Siliworks Type R', 'Gateron'], ['Ergo Clear', 'Cherry'],
  ['Cherry MX Brown', ''], ['Lubed, Filmed, And Spring Swapped CHERRY Falcon', 'CHERRY'], ['Baby Kangaroo V2', 'Gateron'], ['Gazzew U4Tx RGB', 'Gazzew'],
  ['Invyr Holy Panda', 'Invyr'], ['Wuque Studio WS Heavy', 'Wuque Studio'], ['WS Brown', 'WS Studios'], ['Outemu Silent Lime V3 Pro', 'Outemu'], ['Outemu', 'Outemu']]) {
  assert.ok(brand(name, vendor), `${name} is left out`);
}
assert.ok(brand('Milk Tea', '', { manufacturer: 'Outemu' }), 'the maker field counts when the name names no maker');
for (const [name, vendor] of [['MMD Holy Panda V3', 'MMD'], ['HMX Cherry Blossom', 'HMX'], ['Bsun Ocean', 'Bsun'], ['Akko Ocean', 'Akko'], ['Wingtree Bluebell', 'Wingtree']]) {
  assert.ok(!brand(name, vendor), `${name} stays`);
}
assert.equal(fromMilktooth(shop.milktooth, 'https://milktooth.com/products/gazzew-u4t', mtPage.replace(/Durock Medium Tactile/g, 'Gazzew U4T')), null, 'skipped, so it is not read again');
const dropped = merge({ items: [{ id: 'unikeys:1', shop: 'unikeys', name: 'GATERON Baby Kangaroo', vendor: 'Gateron', available: true, specs: {}, videos: [] }] },
  { unikeys: { items: [], listed: new Set(['unikeys:1']) } }).data;
assert.equal(dropped.items.length, 0, 'still listed by the shop, but no longer kept or marked delisted');
assert.equal(groupSwitches({ fx, shops, items: [{ id: 'k:1', shop: 'ktechs', name: 'MX2A Brown', vendor: 'Cherry', price: 5, currency: 'SGD', pack: 10, available: true, specs: {}, videos: [] }] }).length, 0,
  'the pages leave them out before the next update');

// the old UniKeys-only file carries over
const old = fromOldFile({ seededOn: '2026-12-16', fx: { AUD: 1.55, date: '2026-12-17', source: 'x' }, count: 1, items: [{ id: 5, name: 'A', available: true, specs: {}, videos: [] }] });
assert.equal(old.items[0].id, 'unikeys:5');
assert.equal(old.fx.rates.USD, 1.55);
assert.equal(old.shops.unikeys.seededOn, '2026-12-16');

console.log('✓ Tactile switch curation (UniKeys, Keebz N Cables, Cafege, SwitchKeys, Ktechs, Milktooth)');
