// Checks how the trackers ask Shopify shops for their Australian prices (tools/shopify.mjs).
import assert from 'node:assert/strict';
import { inAustralia, feedCurrency } from './shopify.mjs';

assert.equal(inAustralia('https://shop.example/products.json?limit=250'), 'https://shop.example/products.json?limit=250&country=AU');
assert.equal(inAustralia('https://shop.example/products/rin60.json'), 'https://shop.example/products/rin60.json?country=AU');

// a Canadian shop that charges Australians in Australian dollars: a priced product's own record says so
const shop = { url: 'https://shop.example', currency: 'CAD' };
const feed = [{ handle: 'raffle', variants: [{ id: 1, price: '0.00' }] }, { handle: 'hidden', variants: [{ id: 4, price: '98.00' }] }, { handle: 'rin60', variants: [{ id: 2, price: '0.00' }, { id: 3, price: '415.02' }] }];
const asked = [];
const record = (price, currency) => async (url) => {
  asked.push(url);
  if (!url.includes('rin60')) throw new Error(`${url}: HTTP 404`);
  return JSON.stringify({ product: { variants: [{ id: 2, price: '0.00', price_currency: currency }, { id: 3, price, price_currency: currency }] } });
};
assert.equal(await feedCurrency(shop, feed, record('415.02', 'AUD')), 'AUD');
assert.deepEqual(asked, ['https://shop.example/products/hidden.json?country=AU', 'https://shop.example/products/rin60.json?country=AU']);
assert.equal(await feedCurrency(shop, feed, record('415.02')), 'CAD', 'a record that doesn’t name its currency');
assert.equal(await feedCurrency(shop, feed.slice(0, 1), record('415.02', 'AUD')), 'CAD', 'nothing with a price');
// a feed that isn't the Australian one can't be trusted, so the shop counts as unread
await assert.rejects(feedCurrency(shop, feed, record('265.00', 'USD')), /rin60 is 415.02 in the feed and 265.00 USD on its own/);
await assert.rejects(feedCurrency(shop, feed.slice(0, 2), record('415.02', 'AUD')), /HTTP 404/);
console.log('Australian shop prices OK.');
