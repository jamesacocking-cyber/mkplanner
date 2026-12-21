// Helpers for the Discord announcements feed (data/discord/announcements.json), shared by
// tools/update-discord.mjs and the group buy tracker page.

// Discord message flag: this message was published to this channel by a followed announcement channel.
export const IS_CROSSPOST = 1 << 1;

// What an announcement is about, from its words. An announcement can have several.
export const TAGS = [
  ['Group buy', /\bgroup[\s-]?buys?\b|\bGB\b|\[GB\]|pre[\s-]?orders?\b|\bpreorders?\b/i],
  ['Restock', /\brestock(?:ed|s|ing)?\b|back in stock|\bin[\s-]stock\b|\bextras?\b/i],
  ['Interest check', /\binterest check\b|\bIC\b|\[IC\]/i],
  ['Shipping', /\bshipping update\b|\bshipp(?:ed|ing) (?:out|now|soon)\b|\bfulfil(?:l)?ment\b|\barrived at\b|\btracking (?:numbers?|emails?)\b/i],
  ['Sale', /\bsale\b|\bdiscount\b|\d+\s*% off\b|\bcoupon\b|\bpromo(?:tion)? code\b/i],
  ['Giveaway', /\bgiveaway\b|\braffle\b/i],
];
export const tagsOf = (text) => TAGS.filter(([, re]) => re.test(text)).map(([t]) => t);

// Discord markup → plain text: mentions, custom emoji and timestamps.
export function plainText(s, channels = {}) {
  return String(s ?? '')
    .replace(/<@[!&]?\d+>/g, '')
    .replace(/@(everyone|here)\b/g, '')
    .replace(/<#(\d+)>/g, (_, id) => (channels[id] ? `#${channels[id]}` : '#channel'))
    .replace(/<a?:(\w+):\d+>/g, ':$1:')
    .replace(/<t:(\d+)(?::[tTdDfFR])?>/g, (_, t) => new Date(Number(t) * 1000).toISOString().slice(0, 10))
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// A followed channel posts as a webhook named "Server Name #channel-name".
export function sourceOf(author) {
  const name = String(author?.username ?? '').trim();
  const m = name.match(/^(.*\S)\s+#([\w-]+)$/);
  return m ? { server: m[1], channel: m[2] } : { server: name || 'Unknown server', channel: null };
}

const MEDIA_HOST = /(^|\.)(discordapp\.(com|net)|discord\.com)$/i;
const isLasting = (u) => { try { const h = new URL(u).hostname; return /^https:/.test(u) && !MEDIA_HOST.test(h); } catch { return false; } };

// Is this message relayed into the server rather than typed there by a person? Followed channels
// post as webhooks with the crosspost flag; relay bots and other webhooks also count.
export const isRelayed = (m, selfId = null) =>
  Boolean(m) && ![7, 12, 18].includes(m.type ?? 0) && // joins, "X followed Y", thread notices
  (Boolean((m.flags ?? 0) & IS_CROSSPOST) || Boolean(m.webhook_id) || (Boolean(m.author?.bot) && m.author?.id !== selfId));

// One Discord message → one saved announcement, or null if it isn't one (only messages relayed
// into the server count, so anything a person types in the server itself stays private).
// `where` is the server and channel it was read from, for a link when it has no original.
export function toAnnouncement(m, channels = {}, where = {}, selfId = null) {
  if (!isRelayed(m, selfId)) return null;
  const { server, channel } = sourceOf(m.author);
  const parts = [plainText(m.content, channels)];
  let title = null;
  let image = null;
  for (const e of m.embeds ?? []) {
    if (e.type && !['rich', 'article', 'link'].includes(e.type)) { image ??= [e.thumbnail?.url].find(isLasting) ?? null; continue; }
    if (e.title && !title) title = plainText(e.title);
    parts.push(plainText([e.title && e.title !== title ? e.title : null, e.description, ...(e.fields ?? []).map((f) => `${f.name}: ${f.value}`)].filter(Boolean).join('\n'), channels));
    image ??= [e.image?.url, e.thumbnail?.url].find(isLasting) ?? null;
  }
  const text = parts.filter(Boolean).join('\n\n').trim();
  const pictures = (m.attachments ?? []).filter((a) => /^image\//.test(a.content_type ?? '') || /\.(png|jpe?g|gif|webp)$/i.test(a.filename ?? '')).length;
  if (!text && !pictures) return null;
  const ref = m.message_reference;
  const links = [...new Set([...(text.match(/https?:\/\/[^\s<>()]+[^\s<>().,!?]/g) ?? []), ...(m.embeds ?? []).map((e) => e.url).filter(Boolean)])].slice(0, 6);
  return {
    id: m.id,
    at: m.timestamp,
    edited: m.edited_timestamp ?? null,
    server,
    channel,
    title,
    text: text.slice(0, 4000),
    tags: tagsOf([title, text].join('\n')),
    links,
    image,
    pictures,
    url: ref?.message_id && ref.guild_id
      ? `https://discord.com/channels/${ref.guild_id}/${ref.channel_id}/${ref.message_id}`
      : `https://discord.com/channels/${where.guild ?? m.guild_id ?? '@me'}/${where.channel ?? m.channel_id}/${m.id}`,
  };
}

// Merge newly read announcements into the saved list: edits replace, the newest first,
// nothing older than maxDays and at most max kept.
export function mergeAnnouncements(saved, fresh, { now = new Date(), maxDays = 120, max = 500 } = {}) {
  const byId = new Map((saved ?? []).map((a) => [a.id, a]));
  for (const a of fresh) byId.set(a.id, a);
  const cutoff = now.getTime() - maxDays * 864e5;
  return [...byId.values()]
    .filter((a) => new Date(a.at).getTime() >= cutoff)
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
    .slice(0, max);
}

// Does an announcement talk about this tracker item? "GMK CYL Neon Vice" matches "neon vice"
// (with "GMK" somewhere in the text when the name is a single word), "Neo80v2" matches "Neo80 V2".
const norm = (s) => ` ${String(s ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').replace(/\b([a-z]+) (\d+)\b/g, '$1$2').trim()} `;
const GENERIC = new Set(['base', 'black', 'white', 'classic', 'retro', 'nights', 'night', 'blue', 'red', 'green', 'pink', 'mono', 'dark', 'light', 'kit', 'set', 'keyboard', 'keycaps', 'r2', 'r3']);
export function itemNeedle(item) {
  const name = String(item.name ?? '').replace(/^\s*(?:gmk(?:\s+(?:cyl|mtnu))?|sp\s+dcs|dcs)\s+/i, '');
  const core = norm(name).trim();
  if (core.length < 4 || GENERIC.has(core)) return null;
  const profile = item.category === 'keycaps' ? (item.profile === 'DCS' ? 'dcs' : 'gmk') : null;
  const squashed = core.replace(/ /g, '');
  return { core: ` ${core} `, squashed: squashed.length >= 6 ? squashed : null, profile: !core.includes(' ') && profile ? ` ${profile} ` : null };
}
export function mentions(announcement, needle) {
  if (!needle) return false;
  const t = announcement._norm ??= norm([announcement.title, announcement.text].join(' '));
  const hit = t.includes(needle.core) || (needle.squashed && (announcement._squashed ??= t.replace(/ /g, '')).includes(needle.squashed));
  return Boolean(hit) && (!needle.profile || t.includes(needle.profile));
}
