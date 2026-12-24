// Checks src/news-lib.js: reading the feeds, what is left out, relevance and merging.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SOURCES, sourceOf, parseFeed, parseKeebpedia, parseHackerNews, wanted, relevance, mergeNews, leads, kindOf, headline, shorten, switchType, FOR_YOU, cardImage } from '../src/news-lib.js';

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
assert.equal(parseFeed('<entry><published>2026-10-26T09:55:28+00:00</published><link rel="alternate" href="https://prototypist.net/k"/><title>Keyboards</title><summary type="html"><![CDATA[<p>Log in?</p><p><a class="read-more" href="/k">More</a></p>]]></summary></entry>', sourceOf('prototypist'))[0].summary, 'Log in?');

// Keebpedia's news page
const [kp] = parseKeebpedia(`<article class="news-card"><figure><a href="/news/x"><img alt="A &gt; B" loading="lazy" srcSet="/a 1w" src="/_next/image?url=%2Fnews%2Fx.webp&amp;w=1600&amp;q=75"></a></figure>
<div class="news-meta"><span class="news-category">Business</span><span>Published <time dateTime="2026-12-21T06:39:00+09:00">December 21</time></span></div>
<h2><a href="/news/x">Archetype says financial trouble puts deliveries in doubt</a></h2><p>Text here.</p></article>`, sourceOf('keebpedia'));
assert.deepEqual(kp, { url: 'https://keebpedia.com/news/x', title: 'Archetype says financial trouble puts deliveries in doubt', source: 'keebpedia', at: '2026-12-20T21:39:00.000Z', summary: 'Text here.', image: 'https://keebpedia.com/news/x.webp', section: 'Business' });

// Geekhack cuts a title in two at a square bracket
const [gh] = parseFeed('<item><title><![CDATA[[Made by Meow]]>]<![CDATA[ Tom & Jerry]]></title><link>https://geekhack.org/index.php?topic=1.0</link><description>It&#39;s &lt;b&gt;here&lt;/b&gt;</description><category><![CDATA[geekhack Media]]></category><pubDate>Fri, 24 Jul 2026 00:00:00 GMT</pubDate></item>', sourceOf('geekhack'));
assert.deepEqual(gh, { url: 'https://geekhack.org/index.php?topic=1.0', title: '[Made by Meow] Tom & Jerry', source: 'geekhack', at: '2026-07-24T00:00:00.000Z', summary: "It's here", section: 'geekhack Media' });

// Hacker News: stories its readers voted up, without keyboards on a screen or programs worked from one
const hn = (title, url) => parseHackerNews(JSON.stringify({ hits: [{ title, url, created_at: '2026-10-25T03:47:56Z', points: 320, num_comments: 116, objectID: '7' }] }), sourceOf('hackernews'))[0];
assert.deepEqual(hn('Show HN: A Truly Modular Keyboard', 'https://www.github.com/x/keybytes'), { url: 'https://www.github.com/x/keybytes', title: 'A Truly Modular Keyboard', source: 'hackernews', at: '2026-10-25T03:47:56.000Z', summary: '320 points and 116 comments on Hacker News.', from: 'github.com' });
assert.equal(hn('Ask HN: Best keyboard?').url, 'https://news.ycombinator.com/item?id=7');
for (const [t, ok] of [['GUIs should be fully keyboard-driven', false], ['Fix the iOS keyboard', false], ['Guitoro, a virtual guitar you strum with your keyboard', false], ['I spent 2 years designing a mechanical Magic Keyboard', true], ['Diatec, known for its mechanical keyboard brand FILCO, has ceased operations', true]]) assert.equal(wanted(hn(t, 'https://a.test/')), ok, t);
assert.ok(relevance(hn('Diatec, known for its mechanical keyboard brand FILCO, has ceased operations', 'https://a.test/')).points >= FOR_YOU);

// a roundup of other sites: where each story comes from, and nothing that sells something or that is read from its own site
const wire = (title, from, summary, url = 'https://reddit.com/r/x') => parseFeed(`<item><title>${title}</title><link>${url}</link><pubDate>Wed, 16 Dec 2026 12:00:00 +0000</pubDate><source url="https://a.test">${from}</source><description>${summary} — ${from}</description></item>`, sourceOf('newswire'))[0];
const psa = wire('Launcher distributed malware', 'r/MechanicalKeyboards', 'Scan your computer.');
assert.deepEqual([psa.from, psa.summary, wanted(psa)], ['r/MechanicalKeyboards', 'Scan your computer.', true]);
const late = wire('NovelKeys delays GMK CYL Motif', '✉ Novelkeys', 'Now due in 2027.');
assert.deepEqual([late.from, late.summary, wanted(late)], ['Novelkeys', 'Now due in 2027.', true]);
assert.equal(wanted(wire('Omnitype announces GMK Neon Vice', '✉ Omnitype', 'Omnitype has opened preorders.')), false);
assert.equal(wanted(wire('Keychron firmware compromised', 'Hacker News', '6 pts')), false);
assert.equal(wanted(wire('ZMK vim mode', 'r/olkb', 'A split board.')), false, 'only what is for James');

// a site that covers other things too: judged on the headline, the extract, then the whole post
const post = (title, body) => parseFeed(`<item><title>${title}</title><link>https://prototypist.net/x</link><pubDate>Fri, 04 Sep 2026 00:00:00 +0000</pubDate><description><![CDATA[Short.]]></description><content:encoded><![CDATA[<p>${body}</p>]]></content:encoded></item>`, sourceOf('prototypist'))[0];
assert.equal(wanted(post('I am a hypocrite', 'keyboards '.repeat(3))), true);
assert.equal(wanted(post("You Can't Reproduce Terry", 'cars and one keyboard')), false);
assert.equal(wanted(post('A new keycap', '')), true);
assert.equal(wanted(post('MTNU: October update', '')), true);

const item = (title, source = 'kbdnews', extra = {}) => ({ title, source, url: `https://x.test/${encodeURIComponent(title)}`, at: '2026-12-20T00:00:00.000Z', ...extra });
// left out: group buys, raffles, sales, things that aren't keyboards
for (const [t, s, x] of [
  ['Ursus extends its 25-unit group buy to January 10', 'keebpedia'], ['CYSM Caps raffles Frozen Miracle', 'keebpedia'],
  ['NyxKeys Scarab interest check', 'keebpedia'], ['[GB] Artisan keycaps', 'keebtalk'], ['Upcoming: DSS Neon Nights R2', 'snacksclacks', { summary: 'keycaps' }],
  ["Get $70 off Keychron's K2 HE keyboard", 'tomshardware'], ['Keyboard is now just USD69', 'tomshardware'], ['Six gaming keyboard deals', 'pcgamer'],
  ['Meletrix takes $10 off every $100 for Christmas', 'keebpedia', { section: 'Events' }], ["Keychron's G24 HE Haptic mouse", 'keebpedia'],
  ['NyxKeys proposes a Scarab in WK and HHKB layouts', 'keebpedia', { url: 'https://keebpedia.com/news/nyxkeys-scarab-60-interest-check' }],
  ['Swagkeys serves up a salmon fillet', 'keebpedia', { url: 'https://keebpedia.com/news/swagkeys-salmon-deskmats' }], ['Hello? Caps closes its US$110 Vagabond sale', 'keebpedia'],
  ['GSK puts a wind-up monkey in its Toybox', 'keebpedia', { section: 'Product announcements', summary: 'A 12-hour raffle covers ten.' }],
  ['Selling a GMK set', 'keebtalk', { section: 'Classifieds' }], ['Wired or wireless?', 'keebtalk', { section: 'Custom keyboards' }],
  ['Best keyboard for SA keycaps (also best switches)', 'geekhack', { section: 'Keyboards' }], ['How do I open switches without desoldering', 'geekhack', { section: 'Keyboards' }], ['Handmade Mahogany Case', 'keebtalk', { section: 'Making keyboards' }],
  ['STINGA-60 groupbuy sold out', 'keebpedia'], ['GMK Arcade restocked', 'keebpedia'], ['[Sponsored] Topre review', 'geekhack'],
  ['Akko to Debut LINX68, a Low-Profile Keyboard', 'greenkeys'], ['What is a Mechanical Keyboard Switch?', 'treehouse'],
]) assert.equal(wanted(item(t, s, x)), false, t);
// kept
for (const [t, s, x] of [
  ['Walarc', 'kbdnews'], ['Chilkey ND75 LP Review: Impressive performance for $100', 'tomshardware'], ['Mode Prologue: their first 98% board', 'alexotos', { summary: 'A keyboard.' }], ['RongYuan keyboard software flaw lets a website change key assignments', 'keebpedia'],
  ['KBDfans refunds a group buy after the maker went bankrupt', 'keebpedia'], ['A Way Too Complex GMK TriggerKey Breakdown', 'keebtalk', { section: 'Key switches' }],
  ['Best Topre keyboard?', 'geekhack', { section: 'Keyboards' }], ['I built a switch database', 'keebtalk', { section: 'Key switches' }], ['How I film my switches', 'keebtalk', { section: 'Key switches' }], ['Is Mechboards still alive?', 'geekhack', { section: 'Keyboards' }],
  ['Constellation vs Satellite', 'treehouse'], ['KBDfans to refund unshipped Chronos R4 orders', 'greenkeys'],
]) assert.equal(wanted(item(t, s, x)), true, t);

const pts = (t, s, x) => relevance(item(t, s, x)).points;
assert.ok(pts('Neo65 Cu review') >= FOR_YOU);
assert.ok(relevance(item('Neo60cu & Neo65cu Review')).topics.includes('boards'));
assert.ok(pts('Toronto Mini Keyboard Meetup', 'alexotos') < FOR_YOU);
assert.ok(pts('Sydney keyboard meetup', 'keebpedia') >= FOR_YOU);
assert.ok(pts('DIY DynaCap build') >= FOR_YOU);
assert.ok(pts('Epomaker HE75 V2 TMR review') < FOR_YOU);
assert.ok(pts('Lazy Dragon 64') < FOR_YOU);
assert.deepEqual(relevance(item('How second-hand specs help')).topics, [], 'EC only matches as a capitalised word');
assert.equal(kindOf(item('Phenom Mini review')), 'Review');
assert.equal(kindOf(item('GKFP #80 Oblotzky, Zambumon, and Gondo!', 'gkf')), 'Podcast');
assert.ok(relevance(item('2026 Minnesota Meetup Recap With Bowl, Arfan, and Simon', 'gkf')).topics.includes('boards'), 'Bowl makes the Pangea');
assert.deepEqual(relevance(item('A ramen bowl on a Super Bowl deskmat')).topics, []);
assert.equal(pts('Topre boards and why he loves them'), pts('Topre boards and why I love them'), '"he" is not Hall effect');
assert.deepEqual(['Short; and sweet', `${'Archetype cannot say when '.repeat(4)}; KBDfans refunds`].map((title) => headline({ title })), ['Short; and sweet', 'Archetype cannot say when '.repeat(4)]);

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
assert.equal(merged[0].added, now.toISOString());
assert.deepEqual(mergeNews(merged, [article], new Date('2026-12-23T00:00:00Z')), merged, 'reading it again keeps when it was first gathered');
// a review posted to a forum with nearly the same title is the same story; one of another switch isn't
const review = (title, source, day) => item(title, source, { url: `https://${source}.test/${title}`, at: `2026-11-${day}T00:00:00.000Z`, section: 'Reviews' });
const emerald = review('Cherry MX Emerald tactile switch review', 'theremingoat', '08');
assert.deepEqual(mergeNews([], [review('Cherry MX Emerald Reef tactile switch review', 'geekhack', '09'), emerald, review('Cherry MX Jade tactile switch review', 'geekhack', '09')], now).map((i) => i.title), ['Cherry MX Jade tactile switch review', emerald.title]);
// a roundup gives way to the story's own site, whichever is read first
const own = item('Topre news', 'kbdnews', { url: 'https://kbd.news/t' });
const mention = item('Topre has news', 'newswire', { url: own.url });
for (const [old, fresh] of [[[own], [mention]], [[mention], [own]], [[], [own, mention]], [[], [mention, own]]]) assert.deepEqual(mergeNews(old, fresh, now).map((i) => i.source), ['kbdnews']);
assert.deepEqual(mergeNews([], [item('Keyboard sounds', 'newswire', { url: 'https://c.test/' }), item('Keyboard sounds', 'hackernews', { url: 'https://c.test/' })], now).map((i) => i.source), ['hackernews'], 'one roundup leaving a story out leaves it to the other');
assert.deepEqual(leads([mention], now), [], 'read first is for articles, not a line in a roundup');
// a sound test attached to a post isn't its picture, and doesn't linger from an earlier reading
const [sound] = parseFeed('<item><title>T</title><link>https://kbd.news/s</link><pubDate>Fri, 04 Dec 2026 00:00:00 +0000</pubDate><description><![CDATA[<img src="https://kbd.news/s.jpg">]]></description><enclosure url="https://kbd.news/s.mp3" length="1" type="audio/mpeg"/></item>', sourceOf('kbdnews'));
assert.equal(sound.image, 'https://kbd.news/s.jpg');
const logo = (src) => `<img src="https://www.alexotos.com/wp-content/uploads/${src}">`;
assert.equal(parseFeed(`<item><title>Keyboards</title><link>https://www.alexotos.com/k/</link><pubDate>Fri, 04 Dec 2026 00:00:00 +0000</pubDate><content:encoded><![CDATA[${logo('2024/05/Untitled-3-1-1.webp')}${logo('2026/09/DSC1.jpg')}]]></content:encoded></item>`, sourceOf('alexotos'))[0].image, 'https://www.alexotos.com/wp-content/uploads/2026/09/DSC1.jpg');
const { image, ...bare } = sound;
assert.equal(mergeNews([{ ...bare, image: 'https://kbd.news/s.mp3', added: 'before' }], [bare], now)[0].image, undefined);
assert.equal(mergeNews([{ ...bare, added: 'before' }], [bare], now)[0].added, 'before');
const picture = (u) => parseFeed(`<item><title>T</title><link>https://kbd.news/x</link><pubDate>Fri, 04 Sep 2026 00:00:00 +0000</pubDate><enclosure url="${u}"/></item>`, sourceOf('kbdnews'))[0].image;
assert.equal(picture('https://cdn.mos.cms.futurecdn.net/LN8CSse-1920-80.jpg'), 'https://cdn.mos.cms.futurecdn.net/LN8CSse-970-80.jpg');
assert.equal(picture('https://images.squarespace-cdn.com/a/cover.JPG?format=1500w'), 'https://images.squarespace-cdn.com/a/cover.JPG?format=750w');
// a WordPress feed lists each picture's sizes: take the smallest that fills a card, not the full photo
const wp = (sizes) => parseFeed(`<item><title>Keyboards</title><link>https://www.alexotos.com/k/</link><pubDate>Fri, 04 Dec 2026 00:00:00 +0000</pubDate><content:encoded><![CDATA[<img height="3000" src="https://www.alexotos.com/a.jpg" srcset="${sizes}">]]></content:encoded></item>`, sourceOf('alexotos'))[0].image;
assert.equal(wp('https://www.alexotos.com/a.jpg 2000w, https://www.alexotos.com/a-333x500.jpg 333w, https://www.alexotos.com/a-1024x1536.jpg 1024w, https://www.alexotos.com/a-768x1152.jpg 768w'), 'https://www.alexotos.com/a-768x1152.jpg');
assert.equal(wp('https://www.alexotos.com/a-333x500.jpg 333w'), 'https://www.alexotos.com/a.jpg');
assert.equal(cardImage('https://keebpedia.com/news/x.webp'), 'https://keebpedia.com/_next/image?url=%2Fnews%2Fx.webp&w=640&q=75');
assert.equal(cardImage('https://hackaday.com/wp-content/uploads/2026/12/a.jpg'), 'https://hackaday.com/wp-content/uploads/2026/12/a.jpg?w=700');
assert.equal(cardImage('https://i0.wp.com/snacksclacks.com/a.jpg?resize=1024%2C1024&ssl=1'), 'https://i0.wp.com/snacksclacks.com/a.jpg?w=700&ssl=1');
assert.equal(cardImage('https://cdn.mos.cms.futurecdn.net/LN8CSse-970-80.jpg'), 'https://cdn.mos.cms.futurecdn.net/LN8CSse-650-80.jpg');
assert.equal(cardImage('https://kbd.news/a.jpg'), 'https://kbd.news/a.jpg', 'other sites offer no smaller copy');
assert.ok(leads([1, 2, 3, 4].map((n) => item(`Topre part ${n}`)), now).length === 2, 'at most two leads from one site');
assert.equal(shorten('word '.repeat(100)).length <= 201, true);

assert.equal(wanted(item('Odd address', 'kbdnews', { url: 'https://kbd.news/%E0%A4%A' })), true, 'a malformed address is not a crash');

assert.equal(new Set(SOURCES.map((s) => s.id)).size, SOURCES.length);
const { picks } = JSON.parse(await readFile(new URL('../data/news/picks.json', import.meta.url)));
for (const p of picks) assert.ok(p.title && /^https:/.test(p.url) && p.source && p.why && p.kind && !Number.isNaN(Date.parse(p.at)), p.title);
console.log('News: all checks passed.');
