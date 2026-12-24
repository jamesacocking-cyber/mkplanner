// Reads what the EC builder (ec.html: DynaCap and MetaPulse) needs and saves it to
// data/dynacap/dynacap.json:
//
//   - Cipulot's EC plate maker (github.com/Cipulot/cipulot_ec-plate-maker): the boards that have
//     a DynaCap-style plate file, per universal EC PCB (60%, 65%, TKL, Alice), and each PCB's
//     layout options. The DXF files sit in Cipulot's <pcb>-plate-maker repos, so the page links
//     straight to the right file. Read from app.js with regular expressions (never run).
//   - DynaCap parts, DynaCap plates and EC PCBs, with prices and stock, from the shops DynaCap
//     lists as retailers (dynacap.io/retailers) plus shops that sell Cipulot's EC PCBs. All are
//     Shopify, so /products.json gives every product with each variant's price in Australia and stock flag.
//   - AUD exchange rates (European Central Bank, via frankfurter.dev).
//
// Runs on GitHub's runners (.github/workflows/dynacap.yml): the shops are blocked in Claude's
// cloud container. A shop that fails keeps its listings from the previous run, marked stale.
// `--offline` rebuilds the file from the previous run without fetching (for testing).

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { classify } from '../src/dynacap-lib.js';
import { inAustralia, feedCurrency } from './shopify.mjs';

const OUT = new URL('../data/dynacap/dynacap.json', import.meta.url);
const UA = 'ec-parts-tracker (personal, every few hours)';
const PLATE_MAKER = 'https://raw.githubusercontent.com/Cipulot/cipulot_ec-plate-maker/main';
export const DXF_BASE = 'https://raw.githubusercontent.com/Cipulot';

// country: where it ships from. currency: the shop's own; some charge Australians in Australian dollars, so each
// listing is saved with the currency the shop gave.
export const SHOPS = [
  { id: 'keebzncables', name: 'Keebz N Cables', url: 'https://www.keebzncables.com', country: 'AU', currency: 'AUD' },
  { id: 'dailyclack', name: 'Daily Clack', url: 'https://dailyclack.com', country: 'AU', currency: 'AUD' },
  { id: 'dynacap', name: 'DynaCap (Omnitype)', url: 'https://dynacap.io', country: 'US', currency: 'USD' },
  { id: 'cleverkeebs', name: 'Clever Keebs', url: 'https://cleverkeebs.com', country: 'US', currency: 'USD' },
  { id: 'cannonkeys', name: 'CannonKeys', url: 'https://cannonkeys.com', country: 'US', currency: 'USD' },
  { id: 'ktechs', name: 'Ktechs', url: 'https://ktechs.store', country: 'SG', currency: 'SGD' },
  { id: 'prototypist', name: 'Prototypist', url: 'https://prototypist.net', country: 'UK', currency: 'GBP' },
  { id: 'oblotzky', name: 'Oblotzky Industries', url: 'https://oblotzky.industries', country: 'EU', currency: 'EUR' },
  { id: 'geon', name: 'Geon Works', url: 'https://geon.works', country: 'KR', currency: 'USD' },
  { id: 'deskhero', name: 'Deskhero', url: 'https://www.deskhero.ca', country: 'CA', currency: 'CAD' },
  { id: 'kbdfans', name: 'KBDfans', url: 'https://kbdfans.com', country: 'CN', currency: 'USD' },
  // MetaPulse (James asked 2026-12-21): MetaKeebs makes it; Divinikey, UniKeys and Monacokeys resell it.
  { id: 'metakeebs', name: 'MetaKeebs', url: 'https://metakeebs.com', country: 'CN', currency: 'USD' },
  { id: 'divinikey', name: 'Divinikey', url: 'https://divinikey.com', country: 'US', currency: 'USD' },
  { id: 'unikeys', name: 'UniKeys', url: 'https://unikeyboards.com', country: 'US', currency: 'USD' },
  { id: 'monacokeys', name: 'Monacokeys', url: 'https://monacokeys.de', country: 'EU', currency: 'EUR' },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, accept = 'application/json') {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { 'user-agent': UA, accept } });
    if (res.ok) return res.text();
    if (attempt === 3 || (res.status < 500 && res.status !== 429)) throw new Error(`${url}: HTTP ${res.status}`);
    await sleep(3000 * attempt);
  }
}

async function shopifyAll(shop) {
  const products = [];
  for (let page = 1; page <= 60; page++) {
    const { products: batch } = JSON.parse(await get(inAustralia(`${shop.url}/products.json?limit=250&page=${page}`)));
    if (!batch?.length) break;
    products.push(...batch);
    if (batch.length < 250) break;
    await sleep(600);
  }
  return products;
}

// Shopify product → planner listings (one per variant that classifies).
export function listingsOf(shop, p) {
  const out = [];
  const url = `${shop.url}/products/${p.handle}`;
  for (const v of p.variants ?? []) {
    const c = classify(shop.id === 'metakeebs' ? { ...p, metakeebs: true } : p, v);
    if (!c) continue;
    const vt = /^default title$/i.test(v.title ?? '') ? null : v.title;
    out.push({
      shop: shop.id, id: `${shop.id}:${v.id}`, product: p.title.replace(/\s+/g, ' ').trim(), variant: vt,
      url: vt ? `${url}?variant=${v.id}` : url, price: Number(v.price), currency: shop.currency,
      available: v.available !== false, ...c,
      image: p.images?.[0]?.src ?? null,
    });
  }
  return out;
}

// ---------- Cipulot's plate maker

// Pull the plate configs out of app.js without running it.
export function parsePlateMaker(js, en = {}) {
  const pcbs = [];
  const start = js.indexOf('const plateConfigs');
  const end = js.indexOf('const pcbDisplayMap');
  const body = start >= 0 ? js.slice(start, end > start ? end : undefined) : '';
  const blocks = body.split(/\n\s{2}\{\s*\n\s{4}id:/).slice(1);
  const optionsIn = (text) => [...text.matchAll(/\{\s*value:\s*"([^"]+)"(?:,\s*en:\s*"([^"]*)")?\s*\}/g)].map((m) => ({ value: m[1], label: m[2] ?? m[1] }));
  for (const raw of blocks) {
    const b = `id:${raw}`;
    const id = b.match(/^id:\s*"([^"]+)"/)?.[1];
    const repo = b.match(/repo:\s*"([^"]+)"/)?.[1];
    const title = b.match(/title:\s*"([^"]+)"/)?.[1];
    if (!id || !repo) continue;
    const filenameFields = [...(b.match(/filenameFields:\s*\[([^\]]*)\]/)?.[1] ?? '').matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    const defaults = Object.fromEntries([...(b.match(/defaultValues:\s*\{([^}]*)\}/)?.[1] ?? '').matchAll(/(\w+):\s*"([^"]*)"/g)].map((m) => [m[1], m[2]]));
    const fields = {};
    const fieldsAt = b.indexOf('fields: {', b.indexOf('groups:'));
    const fieldText = fieldsAt >= 0 ? b.slice(fieldsAt) : '';
    for (const m of fieldText.matchAll(/\n\s{6}(\w+):\s*\{([\s\S]*?)(?=\n\s{6}\w+:\s*\{|\n\s{4}\},?\s*\n)/g)) {
      const [, key, inner] = m;
      const common = inner.match(/options:\s*commonOptions\.(\w+)/)?.[1];
      let opts = common ? Object.entries(en[common] ?? {}).map(([value, label]) => ({ value, label })) : optionsIn(inner);
      if (!opts.length && common) opts = [];
      fields[key] = { label: inner.match(/en:\s*"([^"]+)"/)?.[1] ?? key, options: opts };
    }
    pcbs.push({ id, title, repo, filenameFields, defaults, fields });
  }
  // pcbDisplayMap: which PCBs each config serves ("EC60X (Rev ≥1.2)", "DC60 (Rev ≥1.0)")
  const disp = js.slice(end, js.indexOf('const state', end));
  for (const p of pcbs) {
    const key = p.id.includes('-') ? `"${p.id}"` : p.id;
    const at = disp.indexOf(`${key}:`);
    if (at < 0) continue;
    const seg = disp.slice(at, disp.indexOf('},', at));
    p.family = seg.match(/main:\s*"([^"]+)"/)?.[1]?.replace('%', '').toLowerCase() ?? null;
    p.pcbs = [...(seg.match(/sub:\s*\[([\s\S]*?)\]/)?.[1] ?? '').matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  }
  return pcbs;
}

async function readPlateMaker(prev) {
  try {
    const [js, enText] = await Promise.all([
      get(`${PLATE_MAKER}/cipulot_ec-plate-maker_files/app.js`, 'text/plain'),
      get(`${PLATE_MAKER}/cipulot_ec-plate-maker_files/i18n/en.json`, 'text/plain'),
    ]);
    const en = JSON.parse(enText).options ?? {};
    const pcbs = parsePlateMaker(js, en);
    const boards = pcbs.reduce((n, p) => n + (p.fields.board?.options.length ?? 0), 0);
    if (pcbs.length < 2 || boards < 10) throw new Error(`only ${pcbs.length} PCBs / ${boards} boards parsed`);
    console.log(`plate maker: ${pcbs.length} PCBs, ${boards} boards`);
    return { source: 'https://github.com/Cipulot/cipulot_ec-plate-maker', dxfBase: DXF_BASE, checkedAt: new Date().toISOString(), pcbs };
  } catch (e) {
    console.warn(`plate maker: ${e.message}`);
    return prev ? { ...prev, stale: true } : null;
  }
}

async function fetchFx(prev) {
  try {
    const j = JSON.parse(await get('https://api.frankfurter.dev/v1/latest?base=AUD&symbols=USD,EUR,GBP,CAD,SGD,KRW,JPY,CNY'));
    if (j.rates?.USD) {
      if (prev?.perAUD?.USD && Math.abs(j.rates.USD / prev.perAUD.USD - 1) < 0.005) return prev;
      return { perAUD: j.rates, date: j.date, source: 'European Central Bank via frankfurter.dev' };
    }
  } catch (e) { console.warn(`fx: ${e.message}`); }
  return prev ?? { perAUD: { USD: 0.645, EUR: 0.6, GBP: 0.5, CAD: 0.9, SGD: 0.84 }, date: null, source: 'fallback estimate' };
}

async function main() {
  const offline = process.argv.includes('--offline');
  let previous = null;
  try { previous = JSON.parse(await readFile(OUT, 'utf8')); } catch { /* first run */ }
  const fx = offline ? previous?.fx : await fetchFx(previous?.fx);
  const plateMaker = offline ? previous?.plateMaker : await readPlateMaker(previous?.plateMaker);

  const items = [];
  const shops = [];
  for (const shop of SHOPS) {
    const prevItems = (previous?.items ?? []).filter((i) => i.shop === shop.id);
    const info = { id: shop.id, name: shop.name, url: shop.url, country: shop.country, currency: shop.currency };
    if (offline) { items.push(...prevItems); shops.push({ ...info, ...(previous?.shops?.find((s) => s.id === shop.id) ?? {}) }); continue; }
    try {
      const products = await shopifyAll(shop);
      const currency = await feedCurrency(shop, products, get);
      const found = products.flatMap((p) => listingsOf({ ...shop, currency }, p));
      console.log(`${shop.name}: ${products.length} products, ${found.length} DynaCap/EC listings`);
      items.push(...found);
      shops.push({ ...info, currency, ok: true, products: products.length, listings: found.length, checkedAt: new Date().toISOString() });
    } catch (e) {
      console.warn(`${shop.name}: ${e.message}`);
      items.push(...prevItems.map((i) => ({ ...i, stale: true })));
      const prevShop = previous?.shops?.find((s) => s.id === shop.id);
      shops.push({ ...info, currency: prevShop?.currency ?? shop.currency, ok: false, error: e.message.slice(0, 200), checkedAt: prevShop?.checkedAt ?? null });
    }
  }

  const data = { checkedAt: new Date().toISOString(), fx, plateMaker, shops, items };
  // don't rewrite the file when only the timestamps moved
  const strip = (d) => JSON.stringify({ ...d, checkedAt: 0, plateMaker: d?.plateMaker && { ...d.plateMaker, checkedAt: 0 }, shops: d?.shops?.map((s) => ({ ...s, checkedAt: 0 })) });
  if (previous && strip(previous) === strip(data)) { console.log('No changes.'); return; }
  await mkdir(new URL('.', OUT), { recursive: true });
  await writeFile(OUT, `${JSON.stringify(data, null, 1)}\n`);
  console.log(`Saved ${items.length} listings.`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
