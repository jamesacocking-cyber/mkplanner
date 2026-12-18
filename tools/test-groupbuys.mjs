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
