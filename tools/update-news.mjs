// Keeps data/news/news.json up to date with keyboard news, reviews, commentary and discussion
// from the sites in src/news-lib.js (their feeds, and Keebpedia's news page). Only the headline,
// a one or two sentence extract, the picture's address and the link are kept.
//
//   node tools/update-news.mjs
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOURCES, parseSource, mergeNews, wanted, relevance } from '../src/news-lib.js';
import { decodeBody } from './update-groupbuys.mjs';

const OUT = fileURLToPath(new URL('../data/news/news.json', import.meta.url));
const UA = 'mkplanner-news/1.0 (personal feed reader)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function read(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'user-agent': UA, accept: 'application/rss+xml, application/atom+xml, application/xml, text/html;q=0.9, */*;q=0.5' },
        signal: AbortSignal.timeout(30_000),
      });
      // only a plain 200 is the page itself; a site checking for robots can answer 202 with something else
      if (res.status === 200) return decodeBody(new Uint8Array(await res.arrayBuffer()), res.headers.get('content-type'));
      throw Object.assign(new Error(`HTTP ${res.status}`), { final: res.status < 500 && res.status !== 429 });
    } catch (e) {
      if (e.final || attempt === 3) throw e;
      await sleep(3000 * attempt);
    }
  }
}

let old = { items: [], sources: {} };
try { old = JSON.parse(await readFile(OUT, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }

const fresh = [];
const sources = {};
async function gather(s) {
  try {
    const found = parseSource(await read(s.url), s);
    if (!found.length) throw new Error('nothing readable on the page');
    fresh.push(...found);
    sources[s.id] = { ok: true };
    const skipped = found.filter((i) => !wanted(i)).map((i) => `${relevance(i).points}  ${i.title}${i.from ? ` (${i.from})` : ''}`);
    console.log(`${s.name}: ${found.length} read, ${skipped.length} left out${skipped.length ? `:\n  ${skipped.join('\n  ')}` : ''}`);
  } catch (e) {
    // its earlier stories stay; the page says it couldn't be read
    sources[s.id] = { ok: false, error: e.message };
    console.log(`${s.name}: ${e.message}`);
  }
}
for (const s of SOURCES) await gather(s);
// one more try, a little later, for those that turned this run away; then leave them until the next run
const failed = () => SOURCES.filter((s) => !sources[s.id].ok);
if (failed().length) {
  await sleep(30_000);
  for (const s of failed()) await gather(s);
  for (const s of failed()) console.log(`::warning::${s.name} couldn't be read: ${sources[s.id].error}`);
}
if (!fresh.length) { console.error('No source could be read; nothing changed.'); process.exit(1); }

const items = mergeNews(old.items, fresh);
const same = JSON.stringify([old.items, old.sources]) === JSON.stringify([items, sources]);
console.log(`${items.length} stories kept.${same ? ' Nothing new.' : ''}`);
if (!same) {
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify({ updatedAt: new Date().toISOString(), sources, items }, null, 1) + '\n');
}
