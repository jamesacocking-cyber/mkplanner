// Checks the UniKeys tactile switch curation against a saved products.json sample.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { merge, isTactileSwitch } from './update-unikeys-tactile.mjs';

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

console.log('✓ UniKeys tactile switch curation');
