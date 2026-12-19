// Moderation du groupe par le bot : faux admins, liens des nouveaux venus, alertes privees aux admins, /report.
// Droit requis : "Supprimer des messages". Le bot ne bannit ni ne restreint jamais : ces decisions restent aux admins.
// Quotas Cloudflare : aucune ecriture KV sauf une par arrivee (24 h, plafonnee) et une par admin abonne.
import { MODERATION, OFFICIAL } from './config.js';

// Appel brut de l'API Bot : renvoie le JSON, ou null en cas d'echec.
export async function tg(env, method, body) {
  const token = (env.TELEGRAM_BOT_TOKEN || '').trim();
  if (env.DRY_RUN === '1' || !token) { console.log(`[DRY_RUN] ${method} ${JSON.stringify(body)}`); return env.DRY_TG?.[method] ?? { ok: true, result: [] }; }
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    const j = await res.json();
    if (!j.ok) console.error(`Telegram ${method}: ${j.description}`);
    return j;
  } catch (err) { console.error(`Telegram ${method}: ${err.message}`); return null; }
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
const cache = () => (typeof caches !== 'undefined' && caches.default) ? caches.default : null;
const mem = new Map(); // repli hors Cloudflare (tests node)

async function cacheGet(key) {
  const c = cache();
  if (!c) { const e = mem.get(key); return e && Date.now() < e.until ? e.v : null; }
  try { const hit = await c.match(key); return hit ? await hit.json() : null; } catch { return null; }
}
async function cachePut(key, v, ttl) {
  const c = cache();
  if (!c) { mem.set(key, { v, until: Date.now() + ttl * 1000 }); return; }
  try { await c.put(key, new Response(JSON.stringify(v), { headers: { 'Cache-Control': `max-age=${ttl}` } })); } catch { /* cache indisponible */ }
}
const ckey = (...parts) => `https://api.joobescrow.com/__mod/${parts.map((p) => encodeURIComponent(p)).join('/')}`;

/** Admins du groupe (cache 1 h) : [{ id, names: [nom affiche, identifiant] }]. */
export async function admins(env, chatId) {
  const key = ckey('admins', chatId);
  let list = await cacheGet(key);
  if (!list) {
    const j = await tg(env, 'getChatAdministrators', { chat_id: chatId });
    if (!j?.ok) return [];
    list = j.result.filter((m) => !m.user.is_bot).map((m) => ({
      id: m.user.id,
      names: [[m.user.first_name, m.user.last_name].filter(Boolean).join(' '), m.user.username || ''].filter(Boolean),
    }));
    await cachePut(key, list, 3600);
  }
  return list;
}

export async function isAdmin(env, msg) {
  if (msg.sender_chat && msg.sender_chat.id === msg.chat.id) return true; // admin anonyme
  const uid = msg.from?.id;
  if (!uid) return false;
  // Les bots admins (Rose, alertes d'achat) ne sont pas dans la liste : le filtre is_bot de bot.js les ignore deja.
  return (await admins(env, msg.chat.id)).some((a) => a.id === uid);
}

/** true si le nom de l'expediteur (non admin) imite l'equipe ou un admin. */
export async function isImpersonator(env, msg) {
  const u = msg.from;
  if (!u) return false;
  const names = [[u.first_name, u.last_name].filter(Boolean).join(' '), u.username || ''];
  if (names.some((n) => MODERATION.impersonationPattern.test(n))) return true;
  const mine = names.map(norm).filter((n) => n.length >= 4);
  const theirs = (await admins(env, msg.chat.id)).flatMap((a) => a.names.map(norm)).filter((n) => n.length >= 4);
  return mine.some((n) => theirs.some((a) => n === a || n.includes(a)));
}

// --- Nouveaux venus : liens et transferts interdits pendant MODERATION.newcomerSeconds.
export async function recordJoins(env, msg) {
  if (!env.TRACK || !msg.new_chat_members?.length) return;
  const day = new Date().toISOString().slice(0, 10);
  const countKey = ckey('joins', msg.chat.id, day);
  let count = (await cacheGet(countKey)) || 0;
  for (const m of msg.new_chat_members) {
    if (m.is_bot) continue;
    if (count >= MODERATION.maxJoinsPerDay) { console.log('joins: plafond du jour atteint, arrivee non enregistree'); break; }
    await env.TRACK.put(`join:${msg.chat.id}:${m.id}`, '1', { expirationTtl: MODERATION.newcomerSeconds });
    count++;
  }
  await cachePut(countKey, count, 86400);
}

const ALLOWED_LINK = /^(https?:\/\/)?(www\.)?(joobescrow\.com|bscscan\.com|t\.me\/(joobescrow_channel|joobescrow_group|joobescrowbot)\b)/i;

/** true si le message contient un lien externe (hors nos liens et BscScan) ou est transfere. */
export function hasLinkOrForward(msg) {
  if (msg.forward_origin || msg.forward_from || msg.forward_from_chat || msg.forward_sender_name) return true;
  const text = msg.text ?? msg.caption ?? '';
  const ents = msg.entities ?? msg.caption_entities ?? [];
  const urls = [];
  for (const e of ents) {
    if (e.type === 'text_link') urls.push(e.url);
    if (e.type === 'url') urls.push(text.slice(e.offset, e.offset + e.length));
  }
  for (const m of text.matchAll(/(?:https?:\/\/|www\.)\S+|\b(?:t\.me|telegram\.me|wa\.me|discord\.gg)\/\S+/gi)) urls.push(m[0]);
  return urls.some((u) => !ALLOWED_LINK.test(u));
}

export async function isNewcomer(env, msg) {
  if (!env.TRACK || !msg.from?.id) return false;
  return Boolean(await env.TRACK.get(`join:${msg.chat.id}:${msg.from.id}`));
}

// --- Alertes privees aux admins (abonnes par /adminalerts en prive).
const ADMIN_LIST_KEY = 'adminalerts';

async function adminChats(env) {
  try { return JSON.parse((await env.TRACK?.get(ADMIN_LIST_KEY)) || '[]'); } catch { return []; }
}

export async function notifyAdmins(env, html) {
  for (const chatId of await adminChats(env)) {
    await tg(env, 'sendMessage', { chat_id: chatId, text: html, parse_mode: 'HTML', disable_web_page_preview: true });
  }
}

/** /adminalerts [off] en prive : abonnement d'un admin du groupe officiel. */
export async function cmdAdminAlerts(env, msg, args) {
  const group = `@${OFFICIAL.telegramGroup.split('/').pop()}`;
  const j = await tg(env, 'getChatMember', { chat_id: group, user_id: msg.from.id });
  if (!j?.ok || !['administrator', 'creator'].includes(j.result.status)) return 'This command is for the admins of our group only.';
  const list = await adminChats(env);
  const chatId = msg.chat.id;
  if ((args[0] || '').toLowerCase() === 'off') {
    await env.TRACK.put(ADMIN_LIST_KEY, JSON.stringify(list.filter((c) => c !== chatId)));
    return 'Admin alerts turned off for this chat.';
  }
  if (!list.includes(chatId)) { list.push(chatId); await env.TRACK.put(ADMIN_LIST_KEY, JSON.stringify(list)); }
  return 'Admin alerts are on. You will receive here: questions for the admins, /report from members, and removed impersonators. Send /adminalerts off to stop.';
}

export function messageLink(msg) {
  const chat = msg.chat;
  if (chat.username) return `https://t.me/${chat.username}/${msg.message_id}`;
  return `https://t.me/c/${String(chat.id).replace(/^-100/, '')}/${msg.message_id}`;
}

export function who(user) {
  if (!user) return 'unknown';
  const name = [user.first_name, user.last_name].filter(Boolean).join(' ');
  return esc(user.username ? `${name} (@${user.username})` : `${name} (id ${user.id})`);
}

export const excerpt = (s, n = 300) => esc(String(s || '').slice(0, n)) + (String(s || '').length > n ? '…' : '');

/** Anti-repetition des lignes postees dans le groupe (cache, sans ecriture KV). */
export async function once(chatId, key, seconds) {
  const k = ckey('once', chatId, key);
  if (await cacheGet(k)) return false;
  await cachePut(k, 1, seconds);
  return true;
}
