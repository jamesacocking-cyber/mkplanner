// Keeps data/discord/announcements.json up to date with the announcement channels James follows
// into his own Discord server (Discord's "Follow" button on a server's announcements channel).
// A bot in that server reads every channel it can see, and keeps only the messages that arrived
// from a followed channel, so anything typed in the server itself never leaves it.
//
// Needs DISCORD_BOT_TOKEN (a GitHub secret). Without it the script says so and changes nothing.
//
//   DISCORD_BOT_TOKEN=... node tools/update-discord.mjs
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toAnnouncement, mergeAnnouncements } from '../src/discord-lib.js';

const OUT = fileURLToPath(new URL('../data/discord/announcements.json', import.meta.url));
const API = 'https://discord.com/api/v10';
const UA = 'DiscordBot (https://github.com/jamesacocking-cyber/mkplanner, 1.0)';
const TEXT_CHANNELS = new Set([0, 5]); // text and announcement channels
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function api(path, token, fetchImpl = fetch) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetchImpl(API + path, { headers: { authorization: `Bot ${token}`, 'user-agent': UA } });
    if (res.ok) return res.json();
    if (res.status === 429 && attempt < 5) {
      const body = await res.json().catch(() => ({}));
      await sleep(Math.ceil((body.retry_after ?? 2) * 1000) + 250);
      continue;
    }
    if (res.status >= 500 && attempt < 3) { await sleep(2000 * attempt); continue; }
    const err = new Error(`${path}: HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
}

// Reads every channel the bot can see in every server it's in. Returns the announcements and a
// note per channel (how many it read, or why it couldn't).
export async function readAll(token, fetchImpl = fetch) {
  const me = await api('/users/@me', token, fetchImpl);
  const guilds = await api('/users/@me/guilds', token, fetchImpl);
  const found = [];
  const channelsRead = [];
  for (const g of guilds) {
    const channels = await api(`/guilds/${g.id}/channels`, token, fetchImpl);
    const names = Object.fromEntries(channels.map((c) => [c.id, c.name]));
    for (const c of channels.filter((c) => TEXT_CHANNELS.has(c.type))) {
      try {
        const messages = await api(`/channels/${c.id}/messages?limit=100`, token, fetchImpl);
        const list = messages.map((m) => toAnnouncement(m, names, { guild: g.id, channel: c.id }, me.id)).filter(Boolean);
        // Message Content intent off: messages arrive with no words at all
        const blank = messages.filter((m) => m.flags & 2 && !m.content && !(m.embeds ?? []).length && !(m.attachments ?? []).length).length;
        found.push(...list);
        channelsRead.push({ channel: c.id, messages: messages.length, announcements: list.length, blank,
          crossposts: messages.filter((m) => m.flags & 2).length, webhooks: messages.filter((m) => m.webhook_id).length,
          bots: messages.filter((m) => m.author?.bot).length, follows: messages.filter((m) => m.type === 12).length,
          newest: messages[0]?.timestamp?.slice(0, 16) ?? null });
      } catch (e) {
        if (e.status !== 403 && e.status !== 404) throw e;
        channelsRead.push({ channel: c.id, error: e.status === 403 ? 'no access' : 'not found' });
      }
      await sleep(300);
    }
  }
  return { guilds: guilds.length, found, channelsRead };
}

async function main() {
  const token = process.env.DISCORD_BOT_TOKEN?.trim();
  if (!token) {
    console.log('::notice::DISCORD_BOT_TOKEN isn’t set, so Discord wasn’t read. Add it under Settings → Secrets and variables → Actions.');
    return;
  }
  const saved = await readFile(OUT, 'utf8').then(JSON.parse).catch(() => ({ items: [] }));
  let result;
  try {
    result = await readAll(token);
  } catch (e) {
    if (e.status === 401) { console.log('::error::Discord refused the bot token (401). Reset the token in the Developer Portal and save the new one as DISCORD_BOT_TOKEN.'); process.exitCode = 1; return; }
    throw e;
  }
  const { guilds, found, channelsRead } = result;
  if (!guilds) console.log('::warning::The bot isn’t in any server yet. Open the invite link from the Developer Portal (OAuth2 → URL Generator) and add it to your server.');
  const blank = channelsRead.reduce((n, c) => n + (c.blank ?? 0), 0);
  if (blank && !found.length) console.log('::warning::Followed messages arrived without their text. Turn on Message Content Intent on the bot’s page in the Developer Portal.');
  channelsRead.forEach((c, n) => console.log(c.error
    ? `  channel ${n + 1}: ${c.error}`
    : `  channel ${n + 1}: ${c.messages} messages (newest ${c.newest ?? 'none'}), ${c.crossposts} from followed channels, ${c.webhooks} by webhooks, ${c.bots} by bots, ${c.follows} "followed" notices, ${c.blank} without text → ${c.announcements} kept`));
  const noAccess = channelsRead.filter((c) => c.error).length;
  console.log(`Read ${channelsRead.length - noAccess} channels in ${guilds} server(s)${noAccess ? ` (${noAccess} it can't see)` : ''}: ${found.length} followed announcements.`);

  const items = mergeAnnouncements(saved.items, found);
  const servers = [...new Set(items.map((a) => a.server))].sort();
  const same = JSON.stringify(items) === JSON.stringify(saved.items) && JSON.stringify(servers) === JSON.stringify(saved.servers);
  if (same) { console.log('Nothing new.'); return; }
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify({ checkedAt: new Date().toISOString(), servers, items }, null, 1) + '\n');
  console.log(`Saved ${items.length} announcements from ${servers.length} server(s).`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
