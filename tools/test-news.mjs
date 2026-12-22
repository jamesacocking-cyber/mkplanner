// Checks src/news-lib.js: reading the feeds, what is left out, relevance and merging.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SOURCES, sourceOf, parseFeed, parseKeebpedia, wanted, relevance, mergeNews, leads, kindOf, shorten, switchType, FOR_YOU } from '../src/news-lib.js';

// RSS, as KBD.news writes it: a picture and a line of text in CDATA
const rss = parseFeed(`<rss><channel><title>KBD</title><link>https://kbd.news</link>
<item><title>Tom &amp; Jerry&#8217;s TKL</title><link>https://kbd.news/a-1.html?utm_source=rss</link><pubDate>Wed, 16 Dec 2026 18:30:00 +0100</pubDate>
<description><![CDATA[<img src="https://kbd.news/a.jpg" /> A tactile board.]]></description><enclosure url="https://kbd.news/b.jpg" length="1" type="image/jpeg"/></item>
<item><title>No date</title><link>https://kbd.news/x</link></item>
<item><title>Bad link</title><link>javascript:alert(1)</link><pubDate>Wed, 16 Dec 2026 18:30:00 +0100</pubDate></item></channel></rss>`, sourceOf('kbdnews'));
assert.deepEqual(rss, [{ url: 'https://kbd.news/a-1.html', title: 'Tom & Jerry’s TKL', source: 'kbdnews', at: '2026-12-16T17:30:00.000Z', summary: 'A tactile board.', image: 'https://kbd.news/b.jpg' }]);

// Atom, as Shopify writes it
const [atom] = parseFeed(`<feed><entry><id>x</id><published>2026-10-26T09:55:28+00:00</published><updated>2026-10-27T00:00:00+00:00</updated>
<link rel="alternate" type="text/html" href="https://prototypist.net/blogs/j/open-day"/><title>Far Too Many Keyboards</title><author><name>Jae Flynn</name></author>
<content type="html"><![CDATA[<p>Come and <b>visit</b>.</p>]]></content></entry></feed>`, sourceOf('prototypist'));
assert.equal(atom.url, 'https://prototypist.net/blogs/j/open-day');
assert.equal(atom.at, '2026-10-26T09:55:28.000Z');
assert.equal(atom.summary, 'Come and visit .');
assert.equal(atom.author, 'Jae Flynn');

// Keebpedia's news page
const [kp] = parseKeebpedia(`<article class="news-card"><figure><a href="/news/x"><img alt="A &gt; B" loading="lazy" srcSet="/a 1w" src="/_next/image?url=%2Fnews%2Fx.webp&amp;w=1600&amp;q=75"></a></figure>
<div class="news-meta"><span class="news-category">Business</span><span>Published <time dateTime="2026-12-21T06:39:00+09:00">December 21</time></span></div>
<h2><a href="/news/x">Archetype says financial trouble puts deliveries in doubt</a></h2><p>Text here.</p></article>`, sourceOf('keebpedia'));
assert.deepEqual(kp, { url: 'https://keebpedia.com/news/x', title: 'Archetype says financial trouble puts deliveries in doubt', source: 'keebpedia', at: '2026-12-20T21:39:00.000Z', summary: 'Text here.', image: 'https://keebpedia.com/news/x.webp', section: 'Business' });

const item = (title, source = 'kbdnews', extra = {}) => ({ title, source, url: `https://x.test/${encodeURIComponent(title)}`, at: '2026-12-20T00:00:00.000Z', ...extra });
// left out: group buys, raffles, sales, things that aren't keyboards
for (const [t, s, x] of [
  ['Ursus extends its 25-unit group buy to January 10', 'keebpedia'], ['CYSM Caps raffles Frozen Miracle', 'keebpedia'],
  ['NyxKeys Scarab interest check', 'keebpedia'], ['[GB] Artisan keycaps', 'keebtalk'], ['Upcoming: DSS Neon Nights R2', 'snacksclacks', { summary: 'keycaps' }],
  ["Get $70 off Keychron's K2 HE keyboard", 'tomshardware'], ['Keyboard is now just USD69', 'tomshardware'], ['Six gaming keyboard deals', 'pcgamer'],
  ['Meletrix takes $10 off every $100 for Christmas', 'keebpedia', { section: 'Events' }], ["Keychron's G24 HE Haptic mouse", 'keebpedia'],
  ['NyxKeys proposes a Scarab in WK and HHKB layouts', 'keebpedia', { url: 'https://keebpedia.com/news/nyxkeys-scarab-60-interest-check' }],
  ['Swagkeys serves up a salmon fillet', 'keebpedia', { url: 'https://keebpedia.com/news/swagkeys-salmon-deskmats' }], ['Hello? Caps closes its US$110 Vagabond sale', 'keebpedia'],
  ['Installing NZBGet on Rootless Podman', 'matt3o'], ['Selling a GMK set', 'keebtalk', { section: 'Classifieds' }], ['Wired or wireless?', 'keebtalk', { section: 'Custom keyboards' }],
]) assert.equal(wanted(item(t, s, x)), false, t);
// kept
for (const [t, s, x] of [
  ['Walarc', 'kbdnews'], ['Mode Prologue: their first 98% board', 'alexotos', { summary: 'A keyboard.' }], ['RongYuan keyboard software flaw lets a website change key assignments', 'keebpedia'],
  ['KBDfans refunds a group buy after the maker went bankrupt', 'keebpedia'], ['A Way Too Complex GMK TriggerKey Breakdown', 'keebtalk', { section: 'Key switches' }],
]) assert.equal(wanted(item(t, s, x)), true, t);

const pts = (t, s, x) => relevance(item(t, s, x)).points;
assert.ok(pts('Neo65 Cu review') >= FOR_YOU);
assert.ok(pts('DIY DynaCap build') >= FOR_YOU);
assert.ok(pts('Epomaker HE75 V2 TMR review') < FOR_YOU);
assert.ok(pts('Lazy Dragon 64') < FOR_YOU);
assert.deepEqual(relevance(item('How second-hand specs help')).topics, [], 'EC only matches as a capitalised word');
assert.equal(kindOf(item('Phenom Mini review')), 'Review');

assert.equal(switchType('tactile '.repeat(9) + 'linear '.repeat(2)), 'Tactile switch');
assert.equal(switchType('linear '.repeat(9) + 'tactile '.repeat(2)), 'Linear switch');
assert.equal(switchType('tactile'), '');
assert.ok(relevance(item('Bluebell Switch Review', 'theremingoat', { section: 'Tactile switch' })).topics.includes('tactile'));
assert.ok(pts('Cthulhu Switch Review', 'theremingoat', { section: 'Linear switch' }) < FOR_YOU);

// merging: one story per headline, articles before forum threads, old ones dropped
const now = new Date('2026-12-22T00:00:00Z');
const thread = item('Wingtree Bluebell tactile switch review', 'keebtalk', { url: 'https://x.test/thread', section: 'Key switches' });
const article = item('Wingtree Bluebell Tactile Switch Review', 'theremingoat', { url: 'https://x.test/article' });
const merged = mergeNews([thread, item('Old', 'kbdnews', { at: '2026-01-01T00:00:00.000Z' })], [article, { ...article, title: 'Wingtree Bluebell Tactile Switch Review' }], now);
assert.deepEqual(merged.map((i) => i.url), ['https://x.test/article']);
assert.deepEqual(mergeNews(merged, [], now), merged, 'nothing new, nothing changes');
assert.ok(leads([1, 2, 3, 4].map((n) => item(`Topre part ${n}`)), now).length === 2, 'at most two leads from one site');
assert.equal(shorten('word '.repeat(100)).length <= 201, true);

assert.equal(new Set(SOURCES.map((s) => s.id)).size, SOURCES.length);
const { picks } = JSON.parse(await readFile(new URL('../data/news/picks.json', import.meta.url)));
for (const p of picks) assert.ok(p.title && /^https:/.test(p.url) && p.source && p.why && p.kind && !Number.isNaN(Date.parse(p.at)), p.title);
console.log('News: all checks passed.');
