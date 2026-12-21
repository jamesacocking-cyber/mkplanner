// Checks the Discord feed's message handling against hand-written messages shaped like the
// Discord API's (a followed-channel crosspost, an embed-only post, a message typed in the server).
import assert from 'node:assert/strict';
import { toAnnouncement, mergeAnnouncements, plainText, sourceOf, tagsOf, itemNeedle, mentions, IS_CROSSPOST } from '../src/discord-lib.js';
import { readAll } from './update-discord.mjs';

const crosspost = {
  id: '1310000000000000001',
  timestamp: '2026-12-19T22:00:00.000000+00:00',
  edited_timestamp: null,
  flags: IS_CROSSPOST,
  author: { id: '1', username: 'Keebz N Cables #announcements', bot: true, discriminator: '0000' },
  webhook_id: '99',
  content: '@everyone <@&123> **GMK CYL Neon Vice** extras are back in stock! Pre-orders for the Neo80 V2 open <t:1767225600:F>. Details in <#555> https://keebzncables.com/products/gmk-neon-vice.',
  embeds: [{ type: 'rich', title: 'GMK CYL Neon Vice', description: 'Base kit A$199', image: { url: 'https://cdn.shopify.com/s/files/neon.jpg' } }],
  attachments: [{ filename: 'render.png', content_type: 'image/png', url: 'https://cdn.discordapp.com/attachments/1/2/render.png?ex=1' }],
  message_reference: { type: 1, guild_id: '700', channel_id: '701', message_id: '702' },
};
const typedHere = { ...crosspost, id: '1310000000000000002', flags: 0, webhook_id: undefined, author: { id: '5', username: 'james' }, message_reference: undefined, content: 'my own note' };
const relayBot = { ...typedHere, id: '1310000000000000004', author: { id: '77', username: 'MEE6', bot: true }, content: 'GMK CYL Neon Vice restock today', guild_id: undefined };
const followNotice = { ...crosspost, id: '1310000000000000005', type: 12, content: 'Keebz N Cables #announcements' };
const embedOnly = { ...crosspost, id: '1310000000000000003', timestamp: '2026-12-18T10:00:00+00:00', author: { username: 'Mode Designs #news' }, content: '', attachments: [], embeds: [{ type: 'rich', title: '[IC] Mode Sonnet R3', description: 'Interest check is live', thumbnail: { url: 'https://media.discordapp.net/x.png' } }] };

const a = toAnnouncement(crosspost, { 555: 'gb-info' });
assert.equal(a.server, 'Keebz N Cables');
assert.equal(a.channel, 'announcements');
assert.equal(a.url, 'https://discord.com/channels/700/701/702', 'links to the original message');
assert.match(a.text, /^\*\*GMK CYL Neon Vice\*\* extras are back in stock! Pre-orders for the Neo80 V2 open 2026-01-01\. Details in #gb-info/);
assert.doesNotMatch(a.text, /@everyone|<@/);
assert.deepEqual(a.tags, ['Group buy', 'Restock']);
assert.deepEqual(a.links, ['https://keebzncables.com/products/gmk-neon-vice']);
assert.equal(a.image, 'https://cdn.shopify.com/s/files/neon.jpg', 'a shop image that lasts, not the expiring Discord attachment');
assert.equal(a.pictures, 1);
assert.equal(toAnnouncement(typedHere), null, 'messages typed in the server itself are never kept');

const c = toAnnouncement(relayBot, {}, { guild: '800', channel: '801' });
assert.equal(c?.server, 'MEE6', 'a relay bot\'s posts count');
assert.equal(c.url, 'https://discord.com/channels/800/801/1310000000000000004');
assert.equal(toAnnouncement(relayBot, {}, {}, '77'), null, 'never our own bot');
assert.equal(toAnnouncement(followNotice), null, '"X followed this channel" notices are skipped');

const b = toAnnouncement(embedOnly);
assert.equal(b.title, '[IC] Mode Sonnet R3');
assert.deepEqual(b.tags, ['Interest check']);
assert.equal(b.image, null, 'Discord media links expire, so they are not kept');

assert.equal(plainText('<:gmk:123> <a:party:456> hi  \n\n\n\nthere'), ':gmk: :party: hi\n\nthere');
assert.deepEqual(sourceOf({ username: 'Some Server' }), { server: 'Some Server', channel: null });
assert.deepEqual(tagsOf('Shipping update: kits arrived at the warehouse'), ['Shipping']);
assert.deepEqual(tagsOf('Our winter sale: 15% off'), ['Sale']);

// merging: edits replace, newest first, old ones drop off
const edited = { ...a, text: 'edited', edited: '2026-12-20T00:00:00Z' };
const old = { ...b, id: '9', at: '2026-01-01T00:00:00Z' };
const merged = mergeAnnouncements([a, old], [edited, b], { now: new Date('2026-12-20') });
assert.deepEqual(merged.map((x) => x.id), [a.id, b.id]);
assert.equal(merged[0].text, 'edited');

// matching tracker items
const neon = itemNeedle({ name: 'GMK CYL Neon Vice', category: 'keycaps', profile: 'GMK' });
assert.ok(mentions(a, neon));
assert.ok(mentions(a, itemNeedle({ name: 'Neo80v2', category: 'keyboards' })), 'Neo80v2 matches "Neo80 V2"');
assert.ok(!mentions(b, neon));
assert.equal(itemNeedle({ name: 'GMK CYL Base', category: 'keycaps', profile: 'GMK' }), null, 'too generic to match');
const oneWord = itemNeedle({ name: 'GMK CYL Sonnet', category: 'keycaps', profile: 'GMK' });
assert.ok(!mentions(b, oneWord), 'a one-word set name needs "GMK" in the text too');

// the reading loop, with a fake Discord
const routes = {
  '/users/@me': { id: '42' },
  '/users/@me/guilds': [{ id: '1' }],
  '/guilds/1/channels': [{ id: '10', type: 0, name: 'feed' }, { id: '11', type: 2, name: 'voice' }, { id: '12', type: 5, name: 'locked' }],
  '/channels/10/messages?limit=100': [crosspost, typedHere, embedOnly],
};
const fake = async (url) => {
  const path = url.replace('https://discord.com/api/v10', '');
  if (path === '/channels/12/messages?limit=100') return { ok: false, status: 403, json: async () => ({}) };
  return { ok: true, status: 200, json: async () => routes[path] };
};
const r = await readAll('token', fake);
assert.equal(r.guilds, 1);
assert.deepEqual(r.found.map((x) => x.id), [crosspost.id, embedOnly.id]);
assert.deepEqual(r.channelsRead.map((c) => c.error ?? c.announcements), [2, 'no access']);

console.log('Discord feed: all checks passed.');
