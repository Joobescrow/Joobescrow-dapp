import { DurableObject } from 'cloudflare:workers';
import { runTopBuyers, liveRanks, rankLine } from './topBuyers.js';
import { handleUtm } from './utm.js';
import { sprintLine } from './finalSprint.js';

export { UtmCounter } from './utm.js';

// Alertes Telegram des achats de la presale JOOB (VestingPresale, BNB Smart Chain).
// Cron chaque minute : lit totalRaised() ; seulement s'il a bouge, lit les events
// TokensBought depuis le dernier bloc traite (curseur en KV) et publie un message par
// achat. La plupart des executions ne font donc que deux appels RPC legers, que tous
// les RPC publics acceptent ; eth_getLogs (refuse ou limite par la plupart d'entre
// eux) n'est appele que lorsqu'il y a reellement un achat. Lecture seule.
//
// Le curseur vit dans un Durable Object (un seul exemplaire, ecritures immediatement
// visibles, une execution a la fois) : avec KV, une execution pouvait relire un
// curseur pas encore propage et republier un achat deja annonce.
//
// Secrets (wrangler secret put) : TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID,
//                                 OWNER_TELEGRAM_CHAT_ID (chat prive proprietaire),
//                                 FALLBACK_RPC_URL (optionnel, ex. Alchemy / NodeReal).
// Variables (wrangler.toml)     : PRESALE_ADDRESS, RPC_URLS (appels simples),
//                                 LOGS_RPC_URLS (eth_getLogs), FALLBACK_ORIGIN, DRY_RUN,
//                                 OWNER_ALERT_ENABLED, OWNER_ERROR_COOLDOWN_SEC,
//                                 IMAGE_URL (optionnelle).

// keccak256 des signatures (verifiees contre contracts-token/src/VestingPresale.sol).
const TOPIC_BOUGHT = '0xbd37c6c26f83ab804758436c263701c75879733903991b821180916fd6726eb6'; // TokensBought(address,uint256,uint256,bool,address,uint256)
const TOPIC_BONUS = '0x43f13eddb62d931341dc084f228017290dbd879d3b2a3e727f35921afed3a8fa'; // VolumeBonusCredited(address,uint256,uint256)
const SEL_TOTAL_RAISED = '0xc5c4744c'; // totalRaised()

const CONFIRMATIONS = 3n;
const MAX_RANGE = 2000n; // blocs par requete eth_getLogs (publicnode)
// Taille des tranches du RPC de secours : variable FALLBACK_RANGE (NodeReal : 50 000 blocs ;
// Alchemy gratuit : 10). Par defaut 10, la valeur la plus prudente.
const fallbackRange = (env) => { try { const n = BigInt(env.FALLBACK_RANGE ?? 10); return n > 0n ? n : 10n; } catch { return 10n; } };
const MAX_LOG_REQUESTS = 25; // Cloudflare gratuit : 50 sous-requetes par execution, Telegram compris
const MAX_LAG = 4000n; // ~30 min de blocs BSC (~0,45 s par bloc) : au-dela, publicnode exige une cle d'archive
const MAX_SENDS_PER_RUN = 15; // limite Telegram ~20 messages/min par groupe
const FEED_MAX = 300; // achats gardes pour le fil public (stats.joobescrow.com/recent-buys)
// KV gratuit : 1 000 ecritures/jour par compte. Le curseur n'est enregistre qu'apres un
// envoi ou tous les SAVE_EVERY blocs (~7 min) ; au pire on relit ces blocs, sans doublon.
const SAVE_EVERY = 1000n;
const CURSOR_KEY = 'cursor';
const TOP_BUYERS_CRON = '5 14 * * *'; // doit correspondre a wrangler.toml
const DECIMALS = 18; // USDT, USDC (BSC) et JOOB : 18 decimales
const BSCSCAN = 'https://bscscan.com';
const PRESALE_URL = 'https://www.joobescrow.com/presale';

const urls = (list) => (list ?? '').split(',').map((u) => u.trim()).filter(Boolean);

async function rpcAt(url, method, params, origin) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(origin ? { origin } : {}) },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const json = await res.json();
  if (json.error) throw new Error(`${method}: ${json.error.message}`);
  return json.result;
}

// Appels simples (eth_blockNumber, eth_call) : premier RPC de la liste qui repond.
async function rpc(env, method, params) {
  let lastErr;
  for (const url of urls(env.RPC_URLS)) {
    try {
      return await rpcAt(url, method, params);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

const hex = (n) => `0x${n.toString(16)}`;

// totalRaised() au bloc `block` : ne fait que monter, a chaque achat.
async function raisedAt(env, block) {
  return BigInt(await rpc(env, 'eth_call', [{ to: env.PRESALE_ADDRESS, data: SEL_TOTAL_RAISED }, hex(block)]));
}

// Events de la presale entre `from` et `to`, par tranches. RPC de logs (publicnode)
// d'abord ; en cas d'echec, RPC de secours (ex. Alchemy gratuit, 10 blocs par requete).
// S'arrete au budget de requetes : renvoie le dernier bloc entierement lu.
async function getLogs(env, from, to) {
  const filter = (a, b) => [{ address: env.PRESALE_ADDRESS, fromBlock: hex(a), toBlock: hex(b), topics: [[TOPIC_BOUGHT, TOPIC_BONUS]] }];
  const logs = [];
  let requests = 0;
  let scannedTo = from - 1n;
  while (scannedTo < to && requests < MAX_LOG_REQUESTS) {
    const a = scannedTo + 1n;
    const b = to < a + MAX_RANGE - 1n ? to : a + MAX_RANGE - 1n;
    let chunk = null;
    for (const url of urls(env.LOGS_RPC_URLS ?? env.RPC_URLS)) {
      if (requests >= MAX_LOG_REQUESTS) break;
      requests++;
      try { chunk = await rpcAt(url, 'eth_getLogs', filter(a, b)); break; } catch (err) { console.warn(`getLogs ${url}: ${err.message}`); }
    }
    if (chunk) { logs.push(...chunk); scannedTo = b; continue; }
    // Secours par petites tranches ; on avance de ce qui a pu etre lu.
    if (!env.FALLBACK_RPC_URL) break;
    const range = fallbackRange(env);
    // Secours a grandes tranches (NodeReal) : on lit directement jusqu'a `to`.
    const limit = range > MAX_RANGE ? to : b;
    let c = a;
    while (c <= limit && requests < MAX_LOG_REQUESTS) {
      const d = limit < c + range - 1n ? limit : c + range - 1n;
      requests++;
      try {
        logs.push(...await rpcAt(env.FALLBACK_RPC_URL, 'eth_getLogs', filter(c, d), env.FALLBACK_ORIGIN));
      } catch (err) {
        console.warn(`getLogs fallback: ${err.message}`);
        return { logs, scannedTo };
      }
      scannedTo = d;
      c = d + 1n;
    }
    if (scannedTo < b) break;
  }
  return { logs, scannedTo };
}

const word = (data, i) => BigInt(`0x${data.slice(2 + i * 64, 2 + (i + 1) * 64)}`);
const topicAddr = (t) => `0x${t.slice(26)}`;
const toNum = (v) => Number(v) / 10 ** DECIMALS;
const fmt = (n, max = 2) => n.toLocaleString('en-US', { maximumFractionDigits: max });
const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const ZERO = '0x0000000000000000000000000000000000000000';
const FIRE_USD = 25; // un 🔥 par tranche de 25 $ (aucun en dessous, au plus 40)
const fmtTok = (v) => { const n = toNum(v); return fmt(n, n < 1000 ? 2 : 0); };

function decodePurchases(logs) {
  // Bonus de volume emis dans la meme transaction, juste apres TokensBought.
  const bonus = new Map();
  for (const l of logs) {
    if (l.topics[0] === TOPIC_BONUS) {
      bonus.set(`${l.transactionHash}:${topicAddr(l.topics[1])}`, { tokens: word(l.data, 0), bps: word(l.data, 1) });
    }
  }
  return logs.filter((l) => l.topics[0] === TOPIC_BOUGHT).map((l) => {
    const buyer = topicAddr(l.topics[1]);
    return {
      key: `${l.transactionHash}:${BigInt(l.logIndex)}`,
      block: BigInt(l.blockNumber),
      tx: l.transactionHash,
      buyer,
      referrer: topicAddr(l.topics[2]),
      paid: word(l.data, 0),
      tokens: word(l.data, 1),
      useUSDT: word(l.data, 2) === 1n,
      referralBonus: word(l.data, 3),
      volumeBonus: bonus.get(`${l.transactionHash}:${buyer}`)?.tokens ?? 0n,
      volumeBps: bonus.get(`${l.transactionHash}:${buyer}`)?.bps ?? 0n,
    };
  });
}

function formatMessage(p, progress, rank, sprint) {
  const token = p.useUSDT ? 'USDT' : 'USDC';
  const paid = toNum(p.paid);
  const fires = Math.min(40, Math.floor(paid / FIRE_USD));
  const lines = [
    '🟢 <b>New JOOB presale purchase</b>',
    ...(fires > 0 ? ['🔥'.repeat(fires)] : []),
    '',
    `💵 <b>${fmt(paid)} ${token}</b> → <b>${fmtTok(p.tokens + p.volumeBonus)} JOOB</b>`,
  ];
  if (p.volumeBonus > 0n) {
    lines.push(`🎁 Volume bonus (${Number(p.volumeBps) / 100}% tier): +${fmtTok(p.volumeBonus)} JOOB`);
  }
  if (p.referrer !== ZERO && p.referralBonus > 0n && p.tokens > 0n) {
    const pct = Math.round(Number((p.referralBonus * 1_000_000n) / p.tokens) / 100) / 100; // arrondi (division entiere du contrat)
    lines.push(`🤝 Referral: +${pct}% to the referrer (+${fmtTok(p.referralBonus)} JOOB)`);
  }
  lines.push(`👤 Buyer: <a href="${BSCSCAN}/address/${p.buyer}">${short(p.buyer)}</a>`);
  if (rank) lines.push(rankLine(rank));
  if (sprint) lines.push(sprint);
  if (progress) lines.push(`📊 Raised so far: $${fmt(toNum(progress.raised), 0)}`);
  lines.push(`🔗 <a href="${BSCSCAN}/tx/${p.tx}">View the transaction on BscScan</a>`, '', `👉 <a href="${PRESALE_URL}">${PRESALE_URL.replace(/^https:\/\/(www\.)?/, '')}</a>`);
  return lines.join('\n');
}

const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ownerChatId = (env) => (env.OWNER_TELEGRAM_CHAT_ID || '').trim();
const ownerAlertEnabled = (env) => env.OWNER_ALERT_ENABLED !== '0' && Boolean(ownerChatId(env));
const ownerErrorCooldownMs = (env) => {
  const sec = Number(env.OWNER_ERROR_COOLDOWN_SEC ?? 900);
  return (Number.isFinite(sec) && sec > 0 ? sec : 900) * 1000;
};

async function telegram(env, method, body, chatId = env.TELEGRAM_CHAT_ID) {
  const token = (env.TELEGRAM_BOT_TOKEN || '').trim();
  const target = (chatId || '').trim();
  return fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: target, parse_mode: 'HTML', ...body }),
  });
}

// Alarme privee proprietaire : aucune identite, aucun emoji, aucun tiret cadratin,
// liens joobescrow.com et bscscan.com uniquement.
function formatOwnerPurchase(p, progress, publicStatus) {
  const token = p.useUSDT ? 'USDT' : 'USDC';
  const paid = toNum(p.paid);
  const lines = [
    '<b>[Private] JOOB presale purchase</b>',
    `Paid: <b>${fmt(paid)} ${token}</b>`,
    `Tokens: <b>${fmtTok(p.tokens + p.volumeBonus)} JOOB</b>${p.volumeBonus > 0n ? ` (includes +${fmtTok(p.volumeBonus)} volume bonus)` : ''}`,
    `Buyer: <a href="${BSCSCAN}/address/${p.buyer}">${p.buyer}</a>`,
  ];
  if (p.referrer !== ZERO) {
    lines.push(`Referrer: <a href="${BSCSCAN}/address/${p.referrer}">${p.referrer}</a> (+${fmtTok(p.referralBonus)} JOOB)`);
  }
  if (progress) lines.push(`Raised total: ${fmt(toNum(progress.raised), 2)} USD`);
  lines.push(`Public alert: ${escHtml(publicStatus)}`);
  lines.push(`Tx: <a href="${BSCSCAN}/tx/${p.tx}">${p.tx}</a>`);
  lines.push(`Presale: <a href="${PRESALE_URL}">${PRESALE_URL.replace(/^https:\/\/(www\.)?/, '')}</a>`);
  return lines.join('\n');
}

function formatOwnerError(env, kind, details) {
  const addr = (env.PRESALE_ADDRESS || '').trim();
  const lines = [
    '<b>[Private] Presale alert issue</b>',
    `Reason: ${escHtml(kind)}`,
    `Details: ${escHtml(details)}`,
  ];
  if (addr) lines.push(`Contract: <a href="${BSCSCAN}/address/${addr}">${addr}</a>`);
  lines.push(`Presale: <a href="${PRESALE_URL}">${PRESALE_URL.replace(/^https:\/\/(www\.)?/, '')}</a>`);
  return lines.join('\n');
}

async function sendOwnerAlert(env, text) {
  if (!ownerAlertEnabled(env)) return false;
  if (env.DRY_RUN === '1') { console.log(`[DRY_RUN OWNER]\n${text}`); return true; }
  const res = await telegram(env, 'sendMessage', { text, disable_web_page_preview: true }, ownerChatId(env));
  if (!res.ok) throw new Error(`Owner Telegram ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return true;
}

// Anti-spam sur erreurs RPC / Worker : au plus une alarme privee par type d'erreur toutes les OWNER_ERROR_COOLDOWN_SEC.
async function notifyOwnerError(env, errStore, kind, details) {
  if (!ownerAlertEnabled(env)) return;
  try {
    const now = Date.now();
    const cooldown = ownerErrorCooldownMs(env);
    const prev = errStore ? ((await errStore.get()) ?? {}) : {};
    if (prev[kind] && now - prev[kind] < cooldown) return;
    await sendOwnerAlert(env, formatOwnerError(env, kind, details));
    if (errStore) await errStore.put({ ...prev, [kind]: now });
  } catch (err) {
    console.error(`Owner error alert failed (${kind}): ${err.message}`);
  }
}

// Classement Top Buyers : texte seul, sans l'image des alertes d'achat.
async function sendTelegramText(env, text) {
  if (env.DRY_RUN === '1') { console.log(`[DRY_RUN]
${text}`); return; }
  const res = await telegram(env, 'sendMessage', { text, disable_web_page_preview: true });
  if (!res.ok) throw new Error(`Telegram ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

async function sendTelegram(env, text) {
  if (env.DRY_RUN === '1') { console.log(`[DRY_RUN]${env.IMAGE_URL ? ` [photo ${env.IMAGE_URL}]` : ''}\n${text}`); return; }
  let res = null;
  if (env.IMAGE_URL) {
    res = await telegram(env, 'sendPhoto', { photo: env.IMAGE_URL, caption: text });
    // Image refusee par Telegram (400) : l'alerte part quand meme, en texte.
    if (res.status === 400) res = null;
  }
  if (!res) res = await telegram(env, 'sendMessage', { text, disable_web_page_preview: true });
  if (!res.ok) throw new Error(`Telegram ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

// tbStore : etat du classement Top Buyers (Durable Object) ; absent en mode secours KV.
async function run(env, store, tbStore = null, feedStore = null, errStore = null) {
  const latest = BigInt(await rpc(env, 'eth_blockNumber', []));
  const safe = latest - CONFIRMATIONS;
  const raised = await raisedAt(env, safe);
  // cursor = { block: dernier bloc entierement traite, sent: achats deja publies dans les
  //            blocs suivants, ownerSent: achats deja envoyes au proprietaire, raised: totalRaised au bloc `block` }
  const cursor = JSON.parse((await store.get()) ?? 'null');
  if (!cursor) {
    // Premier lancement : on part du bloc courant (pas de rattrapage d'historique).
    await store.put(JSON.stringify({ block: safe.toString(), sent: [], ownerSent: [], raised: raised.toString() }));
    console.log(`Cursor initialised at block ${safe}`);
    return;
  }
  // totalRaised inchange : aucun achat depuis le curseur, rien a lire.
  if (cursor.raised !== undefined && BigInt(cursor.raised) === raised) {
    if (safe - BigInt(cursor.block) >= SAVE_EVERY) {
      await store.put(JSON.stringify({ block: safe.toString(), sent: [], ownerSent: [], raised: raised.toString() }));
    }
    return;
  }

  let from = BigInt(cursor.block) + 1n;
  if (from > safe) return;
  // Les RPC publics ne servent que les blocs recents : sans RPC de secours, apres une
  // longue panne on saute en avant (les achats manques restent visibles sur BscScan).
  if (safe - from > MAX_LAG && !env.FALLBACK_RPC_URL) {
    const msg = `Cursor too old (block ${from} to ${safe}), skipped to ${safe - MAX_LAG} without FALLBACK_RPC_URL.`;
    console.warn(msg);
    await notifyOwnerError(env, errStore, 'rpc_cursor_skipped', msg);
    from = safe - MAX_LAG;
    cursor.sent = [];
    cursor.ownerSent = [];
  }
  const { logs, scannedTo } = await getLogs(env, from, safe);
  if (scannedTo < from) {
    const delta = cursor.raised !== undefined ? raised - BigInt(cursor.raised) : null;
    const deltaText = delta !== null && delta > 0n ? ` totalRaised increased by ${fmt(toNum(delta), 2)} USD.` : '';
    const errMsg = `eth_getLogs failed from block ${from} to ${safe}.${deltaText}`;
    await notifyOwnerError(env, errStore, 'rpc_get_logs_failed', errMsg);
    throw new Error(errMsg);
  }
  // totalRaised n'est enregistre qu'une fois le retard entierement rattrape : sinon
  // l'execution suivante doit reprendre la lecture des events la ou elle s'est arretee.
  const nextRaised = scannedTo === safe ? raised.toString() : cursor.raised;

  const already = new Set(cursor.sent ?? []);
  const ownerAlready = new Set(cursor.ownerSent ?? []);
  const all = decodePurchases(logs);
  const blockOf = new Map(all.map((p) => [p.key, p.block]));
  const purchases = all.filter((p) => !already.has(p.key));
  const progress = { raised };

  // Rang Top Buyers de chaque acheteur ; en cas d'echec, les alertes partent sans cette ligne.
  let ranks = new Map();
  if (tbStore && purchases.length) {
    try {
      const st = await tbStore.get();
      const r = await liveRanks(env, st, purchases, scannedTo, Date.now());
      ranks = r.ranks;
      if (r.state !== st) await tbStore.put(r.state);
    } catch (err) {
      console.warn(`Top Buyers rank: ${err.message}`);
    }
  }

  let sends = 0;
  for (const p of purchases) {
    // Arret (erreur ou limite) : on reprend au bloc de cet achat, sans republier ceux deja envoyes.
    const stopAt = async () => {
      const sent = [...already].filter((k) => blockOf.get(k) === p.block);
      const ownerSent = [...ownerAlready].filter((k) => blockOf.get(k) === p.block);
      await store.put(JSON.stringify({ block: (p.block - 1n).toString(), sent, ownerSent, raised: cursor.raised }));
    };
    if (sends >= MAX_SENDS_PER_RUN) { await stopAt(); return; }

    let publicStatus = 'sent';
    let publicFailed = false;
    if (env.DRY_RUN === '1') {
      publicStatus = 'filtered (DRY_RUN enabled)';
      await sendTelegram(env, formatMessage(p, progress, ranks.get(p.key), sprintLine(env, p.paid, Date.now())));
    } else if (!(env.TELEGRAM_CHAT_ID || '').trim()) {
      publicStatus = 'filtered (missing TELEGRAM_CHAT_ID)';
    } else {
      try {
        await sendTelegram(env, formatMessage(p, progress, ranks.get(p.key), sprintLine(env, p.paid, Date.now())));
      } catch (err) {
        console.error(err);
        publicFailed = true;
        publicStatus = `failed (send error: ${err.message})`;
      }
    }

    // Alarme privee proprietaire : envoyee pour chaque achat, meme si l'alerte publique est filtree ou echoue.
    if (!ownerAlready.has(p.key)) {
      try {
        await sendOwnerAlert(env, formatOwnerPurchase(p, progress, publicStatus));
        ownerAlready.add(p.key);
      } catch (ownerErr) {
        console.error(`Owner purchase alert failed: ${ownerErr.message}`);
      }
    }

    if (publicFailed) {
      await stopAt();
      return;
    }

    already.add(p.key);
    sends++;
    // Fil public des derniers achats (stats.joobescrow.com) : alimente a chaque alerte envoyee.
    if (feedStore) {
      try { await feedStore.push(p, raised); } catch (err) { console.warn(`Feed: ${err.message}`); }
    }
  }
  await store.put(JSON.stringify({ block: scannedTo.toString(), sent: [], ownerSent: [], raised: nextRaised }));
}

// Curseur en KV : ancien stockage, garde a jour en copie pour le mode secours (au plus une fois par heure ;
// en secours, les achats de la derniere heure peuvent etre realertes, aucun n'est oublie).
const KV_COPY_EVERY_MS = 3600_000;
const KV_COPY_AT_KEY = 'kvCopyAt';
const kvStore = (env) => ({
  get: () => env.STATE.get(CURSOR_KEY),
  put: (value) => env.STATE.put(CURSOR_KEY, value),
});

// Execute `run` dans un seul objet : le curseur y est lu et ecrit sans delai de
// propagation, et un declenchement qui arrive pendant une execution en cours
// est ignore plutot que de traiter les memes achats en parallele.
export class AlertsRunner extends DurableObject {

  // Renvoi ponctuel d'une alerte deja publiee (variable REPLAY_TX = hash de la transaction),
  // une seule fois par hash ; retirer la variable apres usage.
  async replay() {
    const tx = (this.env.REPLAY_TX || '').trim().toLowerCase();
    if (!tx || (await this.ctx.storage.get(`replayed:${tx}`))) return;
    try {
      const receipt = await rpc(this.env, 'eth_getTransactionReceipt', [tx]);
      const logs = (receipt?.logs ?? []).filter((l) => l.address.toLowerCase() === this.env.PRESALE_ADDRESS.toLowerCase());
      const purchases = decodePurchases(logs);
      if (!purchases.length) { console.warn(`Replay ${tx}: no purchase found`); return; }
      // Levee au bloc de l'achat (RPC de secours, historique) ; a defaut, levee actuelle.
      const call = { to: this.env.PRESALE_ADDRESS, data: SEL_TOTAL_RAISED };
      const raised = BigInt(this.env.FALLBACK_RPC_URL
        ? await rpcAt(this.env.FALLBACK_RPC_URL, 'eth_call', [call, receipt.blockNumber]).catch(() => rpc(this.env, 'eth_call', [call, 'latest']))
        : await rpc(this.env, 'eth_call', [call, 'latest']));
      for (const p of purchases) {
        await sendTelegram(this.env, formatMessage(p, { raised }, null, sprintLine(this.env, p.paid, Date.now())));
      }
      await this.ctx.storage.put(`replayed:${tx}`, Date.now());
      console.log(`Replay ${tx}: ${purchases.length} alert(s) sent`);
    } catch (err) {
      console.warn(`Replay ${tx}: ${err.message}`);
    }
  }
  running = false;

  async tick() {
    if (this.running) return 'busy';
    this.running = true;
    try {
      await this.replay();
      const kv = kvStore(this.env);
      const store = {
        // Reprise du curseur KV de l'ancienne version au premier passage.
        get: async () => (await this.ctx.storage.get(CURSOR_KEY)) ?? (await kv.get()) ?? null,
        put: async (value) => {
          await this.ctx.storage.put(CURSOR_KEY, value);
          // Copie pour le mode secours, au plus une fois par heure (04/12/2026) : une ecriture par minute
          // depassait les 1 000 ecritures KV par jour de l'offre gratuite. Un echec ne bloque pas les alertes.
          const now = Date.now();
          const lastCopy = (await this.ctx.storage.get(KV_COPY_AT_KEY)) ?? 0;
          if (now - lastCopy >= KV_COPY_EVERY_MS) {
            await kv.put(value)
              .then(() => this.ctx.storage.put(KV_COPY_AT_KEY, now))
              .catch((err) => console.warn(`KV copy: ${err.message}`));
          }
        },
      };
      const tbStore = {
        get: async () => (await this.ctx.storage.get('topBuyers')) ?? null,
        put: (value) => this.ctx.storage.put('topBuyers', value),
      };
      const errStore = {
        get: async () => (await this.ctx.storage.get('ownerErrors')) ?? {},
        put: (value) => this.ctx.storage.put('ownerErrors', value),
      };
      await run(this.env, store, tbStore, this.feedStore(), errStore);
      return 'ok';
    } catch (err) {
      // Erreur de traitement (RPC, Telegram...) : renvoyee comme resultat, pour que
      // l'appelant ne la confonde pas avec un objet injoignable.
      console.error(err);
      const errStore = {
        get: async () => (await this.ctx.storage.get('ownerErrors')) ?? {},
        put: (value) => this.ctx.storage.put('ownerErrors', value),
      };
      if (!String(err.message).startsWith('eth_getLogs failed')) {
        await notifyOwnerError(this.env, errStore, 'rpc_or_worker_error', err.message);
      }
      return `error: ${err.message}`;
    } finally {
      this.running = false;
    }
  }

  // Fil des achats publies sur Telegram (FEED_MAX derniers), sans relecture de la blockchain.
  feedStore() {
    return {
      push: async (p, raised) => {
        const feed = (await this.ctx.storage.get('feed')) ?? [];
        if (feed.some((f) => f.key === p.key)) return;
        feed.push({
          key: p.key,
          buyer: p.buyer,
          usd: toNum(p.paid),
          joob: toNum(p.tokens + p.volumeBonus),
          tx: p.tx,
          time: Math.floor(Date.now() / 1000),
          raisedAfter: toNum(raised),
        });
        await this.ctx.storage.put('feed', feed.slice(-FEED_MAX));
      },
    };
  }

  async feed() {
    const feed = (await this.ctx.storage.get('feed')) ?? [];
    const tb = (await this.ctx.storage.get('topBuyers')) ?? null;
    // Equipe exclue du fil public : Safe et signataires (lus par le module Top Buyers).
    // Autres wallets d'equipe : secret TEAM_EXCLUDE (adresses separees par des virgules), hors du depot public.
    const extra = String(this.env.TEAM_EXCLUDE || '').split(',').map((a) => a.trim().toLowerCase()).filter(Boolean);
    const team = new Set([this.env.SAFE_ADDRESS.toLowerCase(), ...(tb?.owners ?? []).map((a) => a.toLowerCase()), ...extra]);
    return feed.filter((f) => !team.has(f.buyer.toLowerCase()));
  }

  // Classement Top Buyers (cron quotidien) : publie seulement aux dates de TOP_BUYERS, une fois par jour.
  async topBuyers() {
    try {
      const state = (await this.ctx.storage.get('topBuyers')) ?? null;
      const { state: next, text, postKey } = await runTopBuyers(this.env, state, Date.now());
      if (!text) { if (next !== state) await this.ctx.storage.put('topBuyers', next); return 'nothing due'; }
      await this.ctx.storage.put('topBuyers', next);
      await sendTelegramText(this.env, text);
      await this.ctx.storage.put('topBuyers', { ...next, lastPost: postKey });
      return 'posted';
    } catch (err) {
      console.error(err);
      return `error: ${err.message}`;
    }
  }
}

// Lecture publique du fil (GET /recent-buys) depuis le site : derniers achats, du plus recent au plus ancien.
const FEED_ORIGINS = ['https://www.joobescrow.com', 'https://joobescrow.com'];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // Compteur de visites par canal (utm.js), avant le fil des achats.
    const utm = await handleUtm(request, env, url);
    if (utm) return utm;
    const origin = request.headers.get('Origin');
    const headers = {
      'content-type': 'application/json',
      'cache-control': 'public, max-age=30',
      'access-control-allow-origin': FEED_ORIGINS.includes(origin) ? origin : FEED_ORIGINS[0],
      vary: 'Origin',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers });
    if (url.pathname !== '/recent-buys' || request.method !== 'GET') return new Response('Not found', { status: 404 });
    const feed = await env.ALERTS.get(env.ALERTS.idFromName('main')).feed();
    const buys = feed.slice().reverse().map((f) => ({ buyer: f.buyer, usd: f.usd, joob: f.joob, tx: f.tx, time: f.time, raisedAfter: f.raisedAfter }));
    return new Response(JSON.stringify({ buys }), { headers });
  },

  async scheduled(event, env, ctx) {
    if (event.cron === TOP_BUYERS_CRON) {
      ctx.waitUntil((async () => {
        const result = await env.ALERTS.get(env.ALERTS.idFromName('main')).topBuyers();
        console.log(`Top Buyers: ${result}`);
        if (result.startsWith('error')) throw new Error(result);
      })());
      return;
    }
    ctx.waitUntil((async () => {
      let result;
      try {
        const stub = env.ALERTS.get(env.ALERTS.idFromName('main'));
        result = await Promise.race([
          stub.tick(),
          new Promise((_, reject) => setTimeout(() => reject(new Error('no answer after 25 s')), 25_000)),
        ]);
      } catch (err) {
        // Objet injoignable ou muet : les alertes continuent avec le curseur KV
        // (risque de doublon, mais aucun achat oublie).
        console.error(`Durable Object unavailable, KV cursor fallback: ${err.message}`);
        const kvErrStore = {
          get: async () => JSON.parse((await env.STATE.get('ownerErrors')) ?? '{}'),
          put: (value) => env.STATE.put('ownerErrors', JSON.stringify(value)).catch(() => {}),
        };
        await notifyOwnerError(env, kvErrStore, 'durable_object_fallback', err.message);
        await run(env, kvStore(env), null, null, kvErrStore);
        return;
      }
      // Erreur de traitement (RPC, Telegram...) : relancee pour apparaitre dans les
      // metriques Cloudflare (auparavant comptee comme un succes).
      if (typeof result === 'string' && result.startsWith('error')) throw new Error(result);
    })());
  },
};
