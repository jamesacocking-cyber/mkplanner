// Checks the UniKeys tactile switch curation against a saved products.json sample.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { merge, isTactileSwitch, parseVideos, parseRating, parseBlogFeed, matchWriteup } from './update-unikeys-tactile.mjs';
import { tiersFor, forces } from '../src/weights.js';

const { products } = JSON.parse(await readFile(new URL('./fixtures/unikeys-products.json', import.meta.url), 'utf8'));

assert.deepEqual(products.map(isTactileSwitch), [true, true, false, false, true, false], 'keeps tactiles, drops linears and testers');

const day1 = merge(null, products, new Date('2026-12-01T00:00:00Z'));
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
const day2 = merge(day1.data, next, new Date('2026-12-02T00:00:00Z'));
assert.deepEqual(day2.added, ['Wingtree Qingyan']);
assert.equal(day2.data.count, 2);
assert.equal(day2.data.seededOn, '2026-12-01');
const byId = Object.fromEntries(day2.data.items.map((i) => [i.id, i]));
assert.equal(byId[99].firstSeen, '2026-12-02');
assert.equal(byId[12721900781886].firstSeen, '2026-12-01');
assert.equal(byId[12686929723710].gone, true);
assert.equal(byId[12686929723710].goneSince, '2026-12-02');

// an item the rules now leave out is dropped, not shown as delisted
const day3 = merge({ ...day2.data, items: [...day2.data.items, { id: 4, name: 'Bundle' }] }, next.concat(products[5]), new Date('2026-12-03T00:00:00Z'));
assert.ok(!day3.data.items.some((i) => i.id === 4));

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
const withExtras = merge(null, products, new Date('2026-12-01T00:00:00Z'), {
  ratings: new Map([[12721900781886, { value: 4.7, count: 3 }]]), videos: new Map([[12721900781886, [{ id: 'CCCCCCCCCCC', label: 'Sound test', kind: 'sound' }]]]), posts, fx: { AUD: 1.55, date: '2026-12-01', source: 'test' } });
const meteorX = withExtras.data.items.find((i) => i.id === 12721900781886);
assert.deepEqual(meteorX.rating, { value: 4.7, count: 3 });
assert.deepEqual(meteorX.videos.map((v) => v.id), ['CCCCCCCCCCC'], 'videos from the product page');
assert.equal(withExtras.data.items.find((i) => i.id === 3).writeup.title, 'Wingtree Nezuko Light Tactile Switch Review');
assert.equal(withExtras.data.fx.AUD, 1.55);
const kept = merge(withExtras.data, products, new Date('2026-12-02T00:00:00Z'), { ratings: new Map() });
assert.deepEqual(kept.data.items.find((i) => i.id === 12721900781886).rating, { value: 4.7, count: 3 });
assert.equal(kept.data.items.find((i) => i.id === 12721900781886).videos.length, 1, 'page videos kept when the page fails');
assert.equal(kept.data.fx.AUD, 1.55);

console.log('✓ UniKeys tactile switch curation');
