// Reponses automatiques du bot aux questions frequentes (groupe et prive).
// Prix, dates et vesting lus en direct sur le contrat presale : rien n'est ecrit en dur.
// Rien sur les pools, rachats ou listings avant le TGE.
import { ethers } from 'ethers';
import { PRESALE, FAQ, OFFICIAL, TOKEN_ADDRESS } from './config.js';
import { fees } from './api.js';
import { provider } from './chain.js';

const PRESALE_ABI = [
  'function basePrice() view returns (uint256)',
  'function priceIncreaseBps() view returns (uint256)',
  'function priceIncreasePeriod() view returns (uint256)',
  'function tgeBps() view returns (uint256)',
  'function vestingDuration() view returns (uint256)',
  'function startTime() view returns (uint256)',
  'function endTime() view returns (uint256)',
  'function tgeTimestamp() view returns (uint256)',
  'function state() view returns (uint8)',
  'function getCurrentPrice() view returns (uint256)',
];

export async function readPresale(env) {
  const c = new ethers.Contract(PRESALE.address, PRESALE_ABI, provider(env));
  const [base, bps, period, tgeBps, vesting, start, end, tge, state, price] = await Promise.all([
    c.basePrice(), c.priceIncreaseBps(), c.priceIncreasePeriod(), c.tgeBps(), c.vestingDuration(),
    c.startTime(), c.endTime(), c.tgeTimestamp(), c.state(), c.getCurrentPrice(),
  ]);
  return { base, bps, period, tgeBps, vesting, start, end, tge, state: Number(state), price };
}

const usdt = (wei) => ethers.formatUnits(wei, PRESALE.paymentDecimals).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
// Fin a 13:59:59 : arrondie a la minute superieure (14:00 UTC).
const roundMin = (s) => Math.ceil(Number(s) / 60) * 60;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const hhmm = (d) => `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC`;
const dayMonth = (s) => { const d = new Date(roundMin(s) * 1000); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
const fullDate = (s) => { const d = new Date(roundMin(s) * 1000); return `${dayMonth(s)} ${d.getUTCFullYear()} at ${hhmm(d)}`; };
const shortDate = (s) => { const d = new Date(roundMin(s) * 1000); return `${dayMonth(s)}, ${hhmm(d)}`; };

const ended = (p, now) => p.state === 2 || BigInt(now) >= p.end;

export function priceText(p, now = Math.floor(Date.now() / 1000)) {
  if (ended(p, now)) return endText(p, now);
  const step = (p.base * p.bps) / 10_000n;
  const n = BigInt(now) < p.start ? 0n : (BigInt(now) - p.start) / p.period;
  const next = p.start + (n + 1n) * p.period;
  return [
    `Current presale price: ${usdt(p.price)} USDT per JOOB, read live from the contract.`,
    next < p.end
      ? `It rises by ${usdt(step)} USDT every ${Number(p.period) / 3600} hours. Next step: ${shortDate(next)}.`
      : 'This is the last price step before the close.',
    `The presale ends on ${fullDate(p.end)}.`,
    '',
    FAQ.presaleLine,
  ].join('\n');
}

export function endText(p, now = Math.floor(Date.now() / 1000)) {
  if (ended(p, now)) {
    return [
      'The presale has ended.',
      'Claims open on the presale page with the wallet or email account you bought with: joobescrow.com/presale',
    ].join('\n');
  }
  return [
    `The presale ends on ${fullDate(p.end)}. TGE follows the close.`,
    'Claims open on the presale page with the wallet or email account you bought with.',
  ].join('\n');
}

export function vestingText(p) {
  const tge = Number(p.tgeBps) / 100;
  return [
    `${tge}% of your JOOB unlock at TGE.`,
    `The remaining ${100 - tge}% vest linearly over ${Math.round(Number(p.vesting) / 86400)} days, claimable anytime from the presale page.`,
  ].join('\n');
}

const BUY = [
  'Buy on our presale page only: joobescrow.com/presale',
  'Pay with USDT or USDC on BNB Chain, from other chains through the built-in bridge, or sign in with email or Google.',
  'Your JOOB are recorded on-chain and claimable after the sale ends.',
  '',
  FAQ.presaleLine,
].join('\n');

const TRY = [
  'Try the full escrow cycle with 1 USDT at 0% fee: joobescrow.com/try',
  'Lock, accept, release, withdraw: the whole flow takes a couple of minutes between two of your wallets.',
].join('\n');

const CONTRACT = () => [
  'Official JOOB addresses on BNB Chain:',
  `Token: <code>${TOKEN_ADDRESS}</code>`,
  `Presale: <code>${PRESALE.address}</code>`,
  'Any other address is not ours. Always copy it from joobescrow.com/security, never from a DM or your transaction history.',
].join('\n');

const AUDIT = [
  'Our presale, token, escrow and staking contracts are audited by SpyWolf, and our founder is KYC verified with SpyWolf.',
  'Reports and certificate: joobescrow.com/security',
].join('\n');

const UTILITY = [
  'JOOB will serve as the utility token for fee reductions, governance, and staking.',
  '',
  FAQ.presaleLine,
].join('\n');

function feesText() {
  const f = fees();
  return ['<b>Escrow fees</b>', `Client: ${f.client}`, ...f.provider.map((t) => `Provider: ${t.percent}% from $${t.fromUsd.toLocaleString('en-US')} to $${t.toUsd.toLocaleString('en-US')}`), `Tokens: ${f.tokens.join(', ')}`, `Try with $1 at 0% fee: ${f.demo}`].join('\n');
}

const tme = (u) => u.replace(/^https:\/\//, '');
const LINKS = [
  'Official links:',
  'Website: joobescrow.com',
  `Announcements: ${tme(OFFICIAL.telegramChannel)}`,
  `Community: ${tme(OFFICIAL.telegramGroup)}`,
  `X: ${tme(OFFICIAL.x)}`,
  'Anything else is not us.',
].join('\n');

const FAKE = [
  // Nom du faux canal en texte brut, jamais en lien : Telegram rendrait t.me/... ou @... cliquable.
  'Warning: the channel named JoobEscrow_Official is a fake that drains wallets with a fake Collab.Land verification.',
  'We never ask you to connect or verify a wallet in Telegram.',
  `Our only channel is ${tme(OFFICIAL.telegramChannel)}`,
].join('\n');

const DM = [
  'We never DM first and we never ask for payment, seed phrase, or wallet connection in private.',
  'Anyone who does is a scammer: block and report them.',
  'Use joobescrow.com only.',
].join('\n');

const SUPPORT = [
  'Ask your question here and the team will answer.',
  `Email: ${FAQ.supportEmail}`,
  'For escrow issues, send the deal link and never share your seed phrase.',
].join('\n');

// Sujets par ordre de priorite (securite d'abord). always : repond meme sans tournure de question.
export const TOPICS = [
  { key: 'fake', always: true, re: /joobescrow[_ ]?official|collab\.?\s?land|verify (your |my )?wallet|wallet verification|fake (channel|group|admin|bot)/i, text: () => FAKE },
  { key: 'dm', always: true, re: /\b(dm|dms|dm'?ed|dm'?d|pm|pm'?ed)\b|private message|messaged me|inbox(ed)? me|texted me/i, text: () => DM },
  // "CA" seulement en majuscules (sinon "ca" ordinaire declencherait la reponse).
  { key: 'contract', always: true, test: (t) => /contract address|token address|presale address|\bjoob address|what is the contract/i.test(t) || /\bCA\b/.test(t), text: CONTRACT },
  { key: 'audit', re: /\baudit(s|ed)?\b|\bkyc\b|\bdoxx?ed\b|is (it|this|joob|joobescrow) safe|\bsafu\b/i, text: () => AUDIT },
  { key: 'vesting', re: /vest(ing|ed)?\b|unlock|cliff|release schedule|tokenomics/i, text: vestingText, live: true },
  { key: 'fees', re: /\bfees?\b|commission|escrow (cost|price)|how much (does|is) (the |an |your )?escrow/i, text: feesText },
  { key: 'price', re: /\bprice\b|how much (is|does|for)|cost of (a |one )?joob|next (price )?(increase|step|raise)|price (increase|rise)/i, text: priceText, live: true },
  { key: 'end', re: /\btge\b|(presale|sale) (end|close|finish)|when (does|will|is) (the )?(presale|sale) (end|close|finish|over)|end date|when (can|do|will) (we|i) (claim|get)|claim date|launch date/i, text: endText, live: true },
  { key: 'buy', re: /how (to|do i|can i|do we|can we) (buy|participate|invest|join)|where (to|can i|do i|can we) buy|\bbuy (joob|the token|the presale)|purchase joob|participate in (the )?presale/i, text: () => BUY },
  { key: 'try', re: /how (does|do) (the |your )?escrow work|(test|try) (the |your )?escrow|escrow demo|demo escrow|\$?1 (usdt )?(test|demo)/i, text: () => TRY },
  { key: 'utility', re: /\bstak(e|ing)\b|utility|use case|governance|what is joob (for|used for)|why (buy|hold) joob/i, text: () => UTILITY },
  { key: 'links', re: /official (link|links|site|website|channel|group|x|twitter|account)|\bwebsite\b|is (this|it|joob|joobescrow) (legit|real|a scam)|\bscam\b/i, text: () => LINKS },
  { key: 'support', always: true, re: /\bsupport\b|need help|\bhelp me\b|contact (the )?(team|admin|support)|\bstuck\b|problem with|not working/i, text: () => SUPPORT },
];

// Commandes directes : /safety regroupe les deux alertes.
export const COMMANDS = {
  '/price': 'price', '/presale': 'end', '/tge': 'end', '/vesting': 'vesting', '/buy': 'buy',
  '/try': 'try', '/links': 'links', '/safety': ['fake', 'dm'], '/support': 'support',
  '/contract': 'contract', '/ca': 'contract', '/audit': 'audit', '/utility': 'utility',
};

// Question hors presale et app : on ne supprime pas, les admins repondent.
export const OFFTOPIC = 'We only handle questions about the JOOB presale and the JoobEscrow app here. If your question is about something else, leave your message and our admins will get back to you with the right answer.';

// Pub et demarchage : message supprime (bot admin avec le droit "Supprimer des messages"), puis cette ligne.
export const PROMO_NOTICE = 'This message was removed: no promotion here. We only handle questions about the JOOB presale and the JoobEscrow app.';

// Liens Telegram autorises (les notres) ; tout autre lien t.me / telegram.me / wa.me / discord compte comme pub.
const OUR_TG = /^(joobescrow_channel|joobescrow_group|joobescrowbot)$/i;
const PROMO = /\b(promot(e|es|ion|ions|ing)|marketing (service|services|agency|team|plan|campaign|package)|boost (your|ur) (project|token|community|volume)|we (can|will) (pump|boost|grow) (your|ur)|listing (offer|service|services|package|deal)|get (you|your project|your token) listed|kol (service|services|package)|volume bot|shill(ing)? (service|services|team|raid)|raid (service|team)|ama (service|offer|package)|call channel|paid (post|posts|promo)|(dm|pm|inbox|contact|text) me (for|if|to get)|check (my|our) (bio|profile))\b/i;

/** true si le message ressemble a de la pub ou du demarchage. */
export function isPromo(text) {
  const t = String(text || '');
  if (PROMO.test(t)) return true;
  for (const m of t.matchAll(/(?:t\.me|telegram\.me|telegram\.dog)\/(?:\+|joinchat\/)?([A-Za-z0-9_]+)/gi)) {
    if (!OUR_TG.test(m[1])) return true;
  }
  return /wa\.me\/|chat\.whatsapp\.com|discord\.gg\//i.test(t);
}

/** true si le message a la forme d'une question (point d'interrogation ou mot interrogatif en tete). */
export const isQuestion = (text) => QUESTION.test(String(text || '').trim());

const QUESTION = /\?|^(how|what|when|where|is|are|can|could|does|do|which|who|why|any|anyone|pls|please|wen)\b|anyone know/i;

/** Sujet correspondant a un message libre, ou null. En groupe, les sujets non "always" exigent une question. */
export function matchTopic(text, { isPrivate = false } = {}) {
  const t = String(text || '').trim();
  if (!t || t.startsWith('/')) return null;
  const isQuestion = QUESTION.test(t);
  for (const topic of TOPICS) {
    if (!(topic.test ? topic.test(t) : topic.re.test(t))) continue;
    if (!isPrivate && !topic.always && !isQuestion) continue;
    return topic;
  }
  return null;
}

const byKey = Object.fromEntries(TOPICS.map((t) => [t.key, t]));

/** Texte de la reponse pour une liste de sujets (lecture du contrat seulement si un sujet en a besoin). */
export async function answer(env, keys) {
  const list = [].concat(keys).map((k) => byKey[k]);
  const p = list.some((t) => t.live) ? await readPresale(env) : null;
  return list.map((t) => t.text(p)).join('\n\n');
}

/**
 * Anti-spam de groupe : true si ce sujet a deja recu une reponse recente dans ce chat (sinon le marque).
 * Cache API du Worker (gratuit, sans quota d'ecriture) plutot que le KV (1 000 ecritures par jour en offre gratuite).
 * Cache propre a chaque datacenter : au pire une reponse en double, sans consequence.
 */
const memCooldown = new Map(); // repli hors Cloudflare (tests node)
export async function onCooldown(env, chatId, key, seconds = FAQ.cooldownSec) {
  const url = `https://api.joobescrow.com/__faq-cooldown/${encodeURIComponent(chatId)}/${key}`;
  const ttl = Math.max(60, seconds);
  if (typeof caches === 'undefined' || !caches.default) {
    const until = memCooldown.get(url) || 0;
    if (Date.now() < until) return true;
    memCooldown.set(url, Date.now() + ttl * 1000);
    return false;
  }
  try {
    if (await caches.default.match(url)) return true;
    await caches.default.put(url, new Response('1', { headers: { 'Cache-Control': `max-age=${ttl}` } }));
  } catch (err) {
    console.error(`faq cooldown cache: ${err.message}`);
  }
  return false;
}
