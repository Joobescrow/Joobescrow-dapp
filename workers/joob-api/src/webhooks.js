// Webhooks partenaires : prevenir le serveur d'une marketplace a chaque etape d'un escrow qui porte
// sa reference (prefixe declare, ex. DOMX-12345). Lecture seule des contrats V4, aucune cle on-chain.
// La reference est lue dans le calldata de la transaction de creation (marqueur JOOBREF:, voir
// frontend/src/lib/escrowReference.js) : recherche faite une seule fois par escrow, puis memorisee.
import { ethers } from 'ethers';
import { WEBHOOKS, SITE } from './config.js';
import { readAllEscrows, provider, dealUrl } from './chain.js';

// Recherche des logs : RPC d'historique optionnel (secret LOGS_RPC_URL, ex. NodeReal), sinon le RPC public,
// qui ne garde que les blocs recents (suffisant : un escrow neuf est lu dans la minute).
const logsProvider = (env) => (env.LOGS_RPC_URL
  ? new ethers.JsonRpcProvider(env.LOGS_RPC_URL.trim(), 56, { staticNetwork: true, batchMaxCount: 1 })
  : provider(env));
// Sans log trouve, on reessaie pendant ce delai (secondes) avant de conclure « pas de reference ».
const LOOKUP_RETRY_WINDOW_SEC = 3600;

const SNAP_KEY = 'wh:snap';
const QUEUE_KEY = 'wh:queue';
const PARTNER_PREFIX = 'partner:';
const REF_MAGIC = 'JOOBREF:';
const REF_MAX_LENGTH = 64;
const REF_PATTERN = /^[A-Za-z0-9 _.\-]*$/;
const TOPIC_CREATED = ethers.id('EscrowCreated(uint256,address,address,address,uint256,uint256)');

const getJson = async (env, key, fallback) => {
  const raw = await env.TRACK.get(key);
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
};
const putJson = (env, key, value) => env.TRACK.put(key, JSON.stringify(value));

/**
 * Partenaires actifs, indexes par prefixe. Prefixes lus dans WEBHOOKS.partners (ou env.WEBHOOK_PARTNERS,
 * liste separee par des virgules, pour les tests), puis une lecture KV `partner:<PREFIXE>` par partenaire.
 * Aucun listage du KV (limite de 1 000 par jour en offre gratuite).
 */
export async function loadPartners(env) {
  const out = {};
  const prefixes = env.WEBHOOK_PARTNERS != null ? String(env.WEBHOOK_PARTNERS).split(',') : WEBHOOKS.partners;
  for (const raw of prefixes) {
    const prefix = String(raw).trim().toUpperCase();
    if (!WEBHOOKS.prefixPattern.test(prefix)) continue;
    const p = await getJson(env, PARTNER_PREFIX + prefix, null);
    if (p && p.active !== false && p.url && p.secret) out[prefix] = p;
  }
  return out;
}

/** Prefixe partenaire d'une reference (« DOMX-12345 » -> « DOMX »), ou null. */
export function prefixOf(ref) {
  if (!ref) return null;
  const i = ref.indexOf(WEBHOOKS.separator);
  if (i <= 0) return null;
  const p = ref.slice(0, i).toUpperCase();
  return WEBHOOKS.prefixPattern.test(p) ? p : null;
}

/** Reference JOOBREF: dans un calldata (appel direct ou imbrique dans un lot), ou null. */
export function referenceFromInput(input) {
  try {
    const bytes = ethers.getBytes(input);
    const magic = ethers.toUtf8Bytes(REF_MAGIC);
    for (let i = 0; i + magic.length <= bytes.length; i++) {
      let match = true;
      for (let k = 0; k < magic.length; k++) if (bytes[i + k] !== magic[k]) { match = false; break; }
      if (!match) continue;
      let end = i + magic.length;
      while (end < bytes.length && bytes[end] !== 0 && end - i - magic.length < REF_MAX_LENGTH) end++;
      const ref = ethers.toUtf8String(bytes.slice(i + magic.length, end)).trim().slice(0, REF_MAX_LENGTH);
      return ref && REF_PATTERN.test(ref) ? ref : null;
    }
    return null;
  } catch {
    return null;
  }
}

/** Reference d'un escrow : bloc retrouve par dichotomie sur createdAt, log EscrowCreated, puis calldata. */
async function readReference(p, e) {
  const target = Number(e.createdAt);
  let hi = await p.getBlockNumber();
  const head = hi;
  const latest = await p.getBlock(hi);
  let lo = Math.max(0, hi - Math.ceil((latest.timestamp - target) / 0.4) - 50000);
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const b = await p.getBlock(mid);
    if (b.timestamp < target) lo = mid + 1; else hi = mid;
  }
  const logs = await p.getLogs({
    address: e.contract,
    fromBlock: lo,
    toBlock: Math.min(lo + 9, head),
    topics: [TOPIC_CREATED, ethers.zeroPadValue(ethers.toBeHex(BigInt(e.id)), 32)],
  });
  if (!logs.length) return { ref: null, txHash: null };
  const tx = await p.getTransaction(logs[0].transactionHash);
  return { ref: tx ? referenceFromInput(tx.data) : null, txHash: logs[0].transactionHash };
}

const stateOf = (e, now) => {
  const late = e.statusCode === 1 && e.accepted && e.deadline > 0 && now > e.deadline;
  return `${e.statusCode}${e.accepted ? 'a' : ''}${late ? 'l' : ''}`;
};

function eventFor(e, prev, state) {
  if (!prev) return 'created';
  if (prev === state) return null;
  if (e.statusCode === 2) return 'completed';
  if (e.statusCode === 3) return 'disputed';
  if (e.statusCode === 4) return 'resolved';
  if (e.statusCode === 5) return 'cancelled';
  if (state.includes('l') && !prev.includes('l')) return 'deadline';
  if (e.accepted && !prev.includes('a')) return 'accepted';
  return null;
}

/** Corps envoye au partenaire : l'escrow tel que lu on-chain, avec sa reference. */
export function buildPayload(event, e, ref, txHash, now) {
  return {
    id: `${e.contract}-${e.id}-${event}`,
    event,
    sentAt: new Date(now * 1000).toISOString(),
    escrow: {
      contract: e.contract,
      id: e.id,
      reference: ref,
      status: e.status,
      accepted: e.accepted,
      client: e.client,
      provider: e.provider,
      token: e.token,
      amount: e.amount,
      feePercent: e.feePercent,
      createdAt: e.createdAt,
      deadline: e.deadline,
      isDemo: e.isDemo,
      creationTx: txHash || null,
      url: e.isDemo ? dealUrl(e) : `${SITE}/deal/pro/${e.id}?c=${e.contract}`,
    },
    verify: `https://api.joobescrow.com/deal?contract=${e.contract}&id=${e.id}`,
  };
}

/** Signature HMAC-SHA256 de `${timestamp}.${body}` avec le secret du partenaire (hex). */
export async function sign(secret, timestamp, body) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${body}`));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function deliver(partner, payload, now) {
  const body = JSON.stringify(payload);
  const sig = await sign(partner.secret, now, body);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), WEBHOOKS.timeoutMs);
  try {
    const res = await fetch(partner.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': WEBHOOKS.userAgent,
        'X-JoobEscrow-Event': payload.event,
        'X-JoobEscrow-Delivery': payload.id,
        [WEBHOOKS.signatureHeader]: `t=${now},v1=${sig}`,
      },
      body,
      signal: ctrl.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function runWebhooks(env) {
  if (!WEBHOOKS.enabled) return 'webhooks disabled';
  const partners = await loadPartners(env);
  const queue = await getJson(env, QUEUE_KEY, []);
  if (!Object.keys(partners).length && !queue.length) return 'no partner';

  const now = Math.floor(Date.now() / 1000);
  const all = await readAllEscrows(env, { includeDemo: WEBHOOKS.includeDemo });
  const snap = await getJson(env, SNAP_KEY, null);
  const next = {};
  let sent = 0;
  let failed = 0;

  // Premier passage : on memorise l'existant sans envoyer ni rechercher de reference.
  if (!snap) {
    for (const e of all) next[`${e.contract}-${e.id}`] = { s: stateOf(e, now), r: null, x: null, old: 1 };
    await putJson(env, SNAP_KEY, next);
    return `webhooks: snapshot of ${all.length} escrows`;
  }

  const p = logsProvider(env);
  let lookups = 0;
  const outbox = [];
  for (const e of all) {
    const key = `${e.contract}-${e.id}`;
    const state = stateOf(e, now);
    let meta = snap[key];
    if (!meta) {
      if (lookups >= WEBHOOKS.maxRefLookupsPerRun) continue; // nouvel escrow traite a la minute suivante
      lookups++;
      try {
        const { ref, txHash } = await readReference(p, e);
        if (!txHash && now - e.createdAt < LOOKUP_RETRY_WINDOW_SEC) continue; // log pas encore visible : minute suivante
        meta = { s: null, r: ref, x: txHash };
      } catch (err) {
        console.error(`webhooks: reference lookup failed for ${key}: ${err.message}`);
        continue;
      }
    }
    const ev = meta.old ? null : eventFor(e, meta.s, state);
    next[key] = { s: state, r: meta.r, x: meta.x, ...(meta.old ? { old: 1 } : {}) };
    const prefix = prefixOf(meta.r);
    if (!ev || !prefix || !partners[prefix] || !WEBHOOKS.events.includes(ev)) continue;
    outbox.push({ prefix, payload: buildPayload(ev, e, meta.r, meta.x, now), attempt: 0 });
  }
  // Ecriture KV seulement si quelque chose a change (quota d'ecritures du plan gratuit).
  const changed = Object.keys(next).length !== Object.keys(snap).length
    || Object.entries(next).some(([k, v]) => JSON.stringify(snap[k]) !== JSON.stringify(v));
  if (changed) await putJson(env, SNAP_KEY, next);

  // Envois du passage, puis nouvelles tentatives arrivees a echeance.
  const due = queue.filter((q) => q.dueAt <= now);
  const later = queue.filter((q) => q.dueAt > now);
  for (const item of [...outbox, ...due]) {
    const partner = partners[item.prefix];
    if (!partner) continue; // partenaire desactive entre-temps : abandon
    const ok = await deliver(partner, item.payload, now);
    if (ok) { sent++; continue; }
    failed++;
    const delay = WEBHOOKS.retryDelaysSec[item.attempt];
    if (delay !== undefined) later.push({ ...item, attempt: item.attempt + 1, dueAt: now + delay });
    else console.error(`webhooks: gave up ${item.payload.id} for ${item.prefix}`);
  }
  if (JSON.stringify(later) !== JSON.stringify(queue)) await putJson(env, QUEUE_KEY, later);
  return `webhooks: ${sent} sent, ${failed} failed, ${later.length} queued, ${lookups} lookups`;
}
