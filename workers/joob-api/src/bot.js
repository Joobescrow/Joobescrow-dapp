// Bot Telegram JoobEscrow : lecture seule. Ne touche jamais aux fonds, ne demande jamais de wallet ni de signature.
// Webhook : POST /telegram (en-tete secret verifie). Alertes /track : cron chaque minute (index.js).
import { ethers } from 'ethers';
import { SITE, PAID_CONTRACTS, OFFICIAL, ALERTS, WITHDRAW_REMINDER, DECIMALS } from './config.js';
import { fees, paylink, deal, reputation } from './api.js';
import { readAllEscrows, readWithdrawable, dealUrl } from './chain.js';
import { FAQ } from './config.js';
import { matchTopic, answer, onCooldown, isPromo, isQuestion, OFFTOPIC, PROMO_NOTICE, COMMANDS as FAQ_COMMANDS } from './faq.js';
import { MODERATION } from './config.js';
import { tg, isAdmin, isImpersonator, recordJoins, hasLinkOrForward, isNewcomer, notifyAdmins, cmdAdminAlerts, messageLink, who, excerpt, once } from './moderation.js';

const MAX_TRACKED = 5; // wallets suivis par conversation
const SAFE_LINE = `Official site: joobescrow.com only. We never ask you to connect a wallet in Telegram.`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const day = (s) => (s ? new Date(s * 1000).toUTCString().slice(5, 16) : 'n/a');

export async function send(env, chatId, html, replyTo = null) {
  // Jeton nettoye : un retour a la ligne ajoute a l'enregistrement (PowerShell) casserait l'URL.
  const token = (env.TELEGRAM_BOT_TOKEN || '').trim();
  if (env.DRY_RUN === '1' || !token) { console.log(`[DRY_RUN] to ${chatId}:\n${html}`); return; }
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId, text: html, parse_mode: 'HTML', disable_web_page_preview: true,
      ...(replyTo ? { reply_parameters: { message_id: replyTo, allow_sending_without_reply: true } } : {}),
    }),
  });
  if (!res.ok) console.error(`Telegram sendMessage ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

// Etapes de retrait (modele pull) : reprises par /withdraw et rappelees dans les alertes.
const WITHDRAW_HELP = [
  '<b>How to withdraw your funds</b>',
  '',
  '1. Open the deal link you received (or joobescrow.com/pro)',
  '2. Connect the wallet that received the payment',
  '3. Click the green "Withdraw" button and confirm in your wallet',
  '',
  'Released funds stay safe in the contract until you withdraw them. They never expire. The deal page shows the amount waiting for you.',
  SAFE_LINE,
].join('\n');

const HELP = [
  '<b>JoobEscrow bot</b>: escrow on BNB Chain, read-only from here.',
  '',
  '/fees: fee grid',
  '/deal &lt;deal link&gt;: status of an escrow',
  '/rep &lt;address&gt;: on-chain track record of a wallet',
  '/getpaid &lt;address&gt; [amount] [USDT|USDC]: payment request link for your client',
  '/track &lt;address&gt;: alerts when an escrow of this wallet changes',
  '/untrack &lt;address&gt;, /mytracks',
  '/withdraw: how to withdraw a payment you received',
  '',
  '/price, /presale, /vesting, /buy: JOOB presale facts, read live',
  '/contract, /audit, /utility, /try, /links, /safety, /support',
  '/report (in the group, as a reply): flag a suspicious message to the admins',
  '',
  `Try the full cycle with $1: ${SITE}/try`,
  SAFE_LINE,
].join('\n');

// --- Suivi des wallets (KV) : track:<chatId> = [adresses] ; watchers:<adresse> = [chatIds] ; snap:<adresse> = etats connus
async function getJson(env, key, def) { try { return JSON.parse((await env.TRACK.get(key)) || 'null') ?? def; } catch { return def; } }
const putJson = (env, key, v) => env.TRACK.put(key, JSON.stringify(v));

async function track(env, chatId, address) {
  const a = ethers.getAddress(address);
  const mine = await getJson(env, `track:${chatId}`, []);
  if (mine.includes(a)) return `Already tracking ${short(a)}.`;
  if (mine.length >= MAX_TRACKED) return `You can track up to ${MAX_TRACKED} wallets. Use /untrack first.`;
  mine.push(a);
  await putJson(env, `track:${chatId}`, mine);
  const w = await getJson(env, `watchers:${a}`, []);
  if (!w.includes(chatId)) { w.push(chatId); await putJson(env, `watchers:${a}`, w); }
  const all = await getJson(env, 'tracked', []);
  if (!all.includes(a)) { all.push(a); await putJson(env, 'tracked', all); }
  return `Tracking ${short(a)}. We will message you here when one of its escrows is created, accepted, released, disputed, settled, cancelled, or when its deadline passes. Wallet data is public on BNB Chain: tracking reveals nothing private.`;
}

async function untrack(env, chatId, address) {
  const a = ethers.getAddress(address);
  await putJson(env, `track:${chatId}`, (await getJson(env, `track:${chatId}`, [])).filter((x) => x !== a));
  const w = (await getJson(env, `watchers:${a}`, [])).filter((c) => c !== chatId);
  await putJson(env, `watchers:${a}`, w);
  if (!w.length) await putJson(env, 'tracked', (await getJson(env, 'tracked', [])).filter((x) => x !== a));
  return `Stopped tracking ${short(a)}.`;
}

// --- Commandes
function parseDealArg(args) {
  const text = args.join(' ');
  const m = text.match(/\/deal\/[a-z]+\/(\d+)(?:\?c=(0x[a-fA-F0-9]{40}))?/);
  if (m) return { id: m[1], contract: m[2] || null, demo: /\/deal\/demo\//.test(text) };
  if (args.length >= 2 && ethers.isAddress(args[0]) && /^\d+$/.test(args[1])) return { contract: args[0], id: args[1] };
  if (args.length === 1 && /^\d+$/.test(args[0])) return { id: args[0], contract: null };
  return null;
}

const dealText = (d) => [
  `<b>Escrow #${d.id}</b> · ${esc(d.status)}${d.isDemo ? ' (demo)' : ''}`,
  `Amount: ${esc(d.amount)} ${esc(d.token)} · fee ${d.feePercent}% (paid by the provider)`,
  `Client: <code>${d.client}</code>`,
  `Provider: <code>${d.provider}</code>`,
  `Deadline: ${day(d.deadline)} · accepted: ${d.accepted ? 'yes' : 'no'}`,
  d.url,
].join('\n');

async function cmdDeal(env, args) {
  const p = parseDealArg(args);
  if (!p) return 'Send a deal link, for example: /deal https://www.joobescrow.com/deal/pro/10?c=0x56c2…';
  if (p.demo) return dealText(await deal(env, { contract: '0x28b80688749958241E14Fa8181274AE0E649eC0B', id: p.id }));
  if (p.contract) return dealText(await deal(env, { contract: p.contract, id: p.id }));
  // Numero seul : les numeros sont propres a chaque contrat, on montre toutes les correspondances.
  const found = [];
  for (const c of PAID_CONTRACTS) { try { found.push(await deal(env, { contract: c, id: p.id })); } catch { /* absent sur ce contrat */ } }
  if (!found.length) return `No escrow #${esc(p.id)} found. Send the full deal link to be sure.`;
  return found.map(dealText).join('\n\n') + (found.length > 1 ? '\n\nSeveral contracts have this number: use the full deal link to pick one.' : '');
}

async function cmdRep(env, args) {
  if (!args[0] || !ethers.isAddress(args[0])) return 'Usage: /rep 0x…';
  const r = await reputation(env, { address: args[0] });
  return [
    `<b>Track record of ${short(r.address)}</b>`,
    `${r.completedDeals} completed deals · ${r.volumeCompleted} USD · ${r.counterparties} different counterparties · ${r.disputes} disputes`,
    `As provider: ${r.asProvider.completed} completed · as client: ${r.asClient.completed} completed`,
    `First deal: ${day(r.firstDealAt)}`,
    r.profileUrl,
    'On-chain facts only. The $1 demo is not counted.',
  ].join('\n');
}

function cmdGetPaid(args) {
  if (!args[0] || !ethers.isAddress(args[0])) return 'Usage: /getpaid 0xYourWallet 250 USDT\nThe amount is optional: without it, your client enters it.';
  const amount = args[1] && /^\d/.test(args[1]) ? args[1] : undefined;
  const token = (amount ? args[2] : args[1]) || 'USDT';
  const { url } = paylink({ provider: args[0], amount, token });
  return [
    '<b>Your payment request link</b>',
    url,
    'Send it to your client. They open it on joobescrow.com, check your address and lock the funds. You get paid when they release, or after the deadline once you accepted.',
    `A button for your website: ${SITE}/pay-button`,
  ].join('\n');
}

function cmdFees() {
  const f = fees();
  return ['<b>Fees</b>', `Client: ${f.client}`, ...f.provider.map((t) => `Provider: ${t.percent}% from $${t.fromUsd.toLocaleString('en-US')} to $${t.toUsd.toLocaleString('en-US')}`), `Tokens: ${f.tokens.join(', ')}`, `Try with $1 at 0% fee: ${f.demo}`].join('\n');
}

// Moderation du groupe (hors admins) : true si le message a ete traite (supprime).
async function moderate(env, msg) {
  if (!FAQ.enabled) return false;
  let admin = await isAdmin(env, msg);
  const raw = msg.text ?? msg.caption ?? '';
  if (admin && FAQ.adminTestUntil && Date.now() / 1000 < FAQ.adminTestUntil && /^test:\s*/i.test(raw)) admin = false;
  if (admin) return false;
  const del = () => tg(env, 'deleteMessage', { chat_id: msg.chat.id, message_id: msg.message_id });
  // Faux admin : suppression, ligne d'alerte (au plus 1 fois / periode), alerte privee aux admins a chaque fois.
  if (msg.from && !msg.sender_chat && await isImpersonator(env, msg)) {
    const d = await del();
    if (d?.ok && await once(msg.chat.id, 'imp', MODERATION.noticeEverySec)) await send(env, msg.chat.id, MODERATION.texts.impersonator);
    await notifyAdmins(env, [`<b>Impersonator</b> ${who(msg.from)}${d?.ok ? ', message removed' : ', could not remove the message'}.`, `"${excerpt(raw || '(media)')}"`, 'Ban stays your call.'].join('\n'));
    return true;
  }
  // Nouveau venu (moins de 24 h) : pas de lien externe ni de transfert.
  if (hasLinkOrForward(msg) && await isNewcomer(env, msg)) {
    const d = await del();
    if (d?.ok && await once(msg.chat.id, 'newcomer', MODERATION.noticeEverySec)) await send(env, msg.chat.id, MODERATION.texts.newcomer);
    return Boolean(d?.ok);
  }
  return false;
}

export async function handleUpdate(env, update) {
  const msg = update.message || update.channel_post;
  if (!msg) return;
  const inGroup = ['group', 'supergroup'].includes(msg.chat?.type);
  // Arrivees : memorisees 24 h (liens et transferts interdits aux nouveaux venus).
  if (inGroup && msg.new_chat_members) { await recordJoins(env, msg); return; }
  // Groupe : moderation avant tout (faux admins, liens des nouveaux venus), y compris photos avec legende et transferts.
  if (inGroup && update.message && !msg.is_automatic_forward && !(msg.from?.is_bot && !msg.sender_chat)) {
    if (await moderate(env, msg)) return;
  }
  if (typeof msg.text !== 'string') return;
  // Posts du canal relayes dans le groupe, messages de bots ou envoyes au nom d'un chat : jamais de reponse.
  // Exception : admin anonyme du groupe (sender_chat = le groupe lui-meme), traite comme un membre.
  const otherChat = msg.sender_chat && msg.sender_chat.id !== msg.chat.id;
  if (msg.is_automatic_forward || msg.from?.is_bot && !msg.sender_chat || otherChat || update.channel_post) {
    if (!msg.text.startsWith('/') || msg.is_automatic_forward) return;
  }
  const chatId = msg.chat.id;
  const isPrivate = msg.chat.type === 'private';
  const [rawCmd, ...args] = msg.text.trim().split(/\s+/);
  const cmd = rawCmd.split('@')[0].toLowerCase();
  // Commande adressee a un autre bot (/price@AutreBot) : on l'ignore.
  const target = rawCmd.split('@')[1];
  if (target && target.toLowerCase() !== String(env.BOT_USERNAME || '').toLowerCase()) return;
  let reply;
  // Alertes personnelles : uniquement en conversation privee (sinon elles partiraient a tout le groupe).
  const privateOnly = ['/track', '/untrack', '/mytracks'];
  if (msg.chat.type !== 'private' && privateOnly.includes(cmd)) {
    await send(env, chatId, `Personal alerts work in a private chat only. Open @${env.BOT_USERNAME || 'our bot'} and send ${cmd} there.`);
    return;
  }
  try {
    switch (cmd) {
      case '/start': {
        // Lien profond du site : t.me/<bot>?start=track_0x... -> suivi immediat du wallet (prive uniquement).
        const m = /^track_(0x[0-9a-fA-F]{40})$/.exec(args[0] || '');
        reply = m && msg.chat.type === 'private' && ethers.isAddress(m[1]) ? await track(env, chatId, m[1]) : HELP;
        break;
      }
      case '/help': reply = HELP; break;
      case '/adminalerts':
        if (!isPrivate) return;
        reply = await cmdAdminAlerts(env, msg, args);
        break;
      case '/report': {
        if (isPrivate) { reply = 'Use /report in our group, as a reply to the suspicious message.'; break; }
        const target = msg.reply_to_message;
        if (!target) { await send(env, chatId, MODERATION.texts.reportUsage, msg.message_id); return; }
        await notifyAdmins(env, [
          `<b>Report</b> from ${who(msg.from)}`,
          `Reported message from ${who(target.from)}:`,
          `"${excerpt(target.text ?? target.caption ?? '(media)')}"`,
          messageLink({ ...target, chat: target.chat ?? msg.chat }),
        ].join('\n'));
        await send(env, chatId, MODERATION.texts.reportAck, msg.message_id);
        return;
      }
      case '/withdraw': reply = WITHDRAW_HELP; break;
      case '/fees': reply = cmdFees(); break;
      case '/deal': reply = await cmdDeal(env, args); break;
      case '/rep': reply = await cmdRep(env, args); break;
      case '/getpaid': reply = cmdGetPaid(args); break;
      case '/track': reply = args[0] && ethers.isAddress(args[0]) ? await track(env, chatId, args[0]) : 'Usage: /track 0x…'; break;
      case '/untrack': reply = args[0] && ethers.isAddress(args[0]) ? await untrack(env, chatId, args[0]) : 'Usage: /untrack 0x…'; break;
      case '/mytracks': {
        const mine = await getJson(env, `track:${chatId}`, []);
        reply = mine.length ? `Tracked wallets:\n${mine.map((a) => `<code>${a}</code>`).join('\n')}` : 'No wallet tracked. Use /track 0x…';
        break;
      }
      default: {
        if (FAQ_COMMANDS[cmd]) { reply = await answer(env, FAQ_COMMANDS[cmd]); break; }
        const free = FAQ.enabled && !rawCmd.startsWith('/');
        let admin = free && !isPrivate ? await isAdmin(env, msg) : false;
        // Mode test : "test: <message>" d'un admin, avant FAQ.adminTestUntil, traite comme un membre.
        if (admin && FAQ.adminTestUntil && Date.now() / 1000 < FAQ.adminTestUntil && /^test:\s*/i.test(msg.text)) {
          admin = false;
          msg.text = msg.text.replace(/^test:\s*/i, '');
        }
        // Pub et demarchage (groupe, hors admins) : suppression puis une ligne neutre (1 fois / 5 min au plus).
        if (free && !isPrivate && !admin && isPromo(msg.text)) {
          const del = await tg(env, 'deleteMessage', { chat_id: chatId, message_id: msg.message_id });
          // Lien vers le faux canal cite par un membre (souvent une victime) : on retire le lien et on previent.
          const fake = matchTopic(msg.text, { isPrivate: true })?.key === 'fake';
          if (del?.ok && !(await onCooldown(env, chatId, fake ? 'fake' : 'promo', 300))) await send(env, chatId, fake ? await answer(env, 'fake') : PROMO_NOTICE);
          return;
        }
        // Message libre : reponse FAQ si une question frequente est reconnue.
        const topic = FAQ.enabled && !rawCmd.startsWith('/') ? matchTopic(msg.text, { isPrivate }) : null;
        if (topic) {
          if (!isPrivate && await onCooldown(env, chatId, topic.key)) return;
          await send(env, chatId, await answer(env, topic.key), isPrivate ? null : msg.message_id);
          return;
        }
        // Question hors presale et app (groupe, hors admins, pas une reponse a un autre membre) : renvoi vers les admins,
        // 1 fois par membre toutes les 15 min.
        const replyToMember = msg.reply_to_message && !msg.reply_to_message.from?.is_bot;
        if (free && !isPrivate && !admin && !replyToMember && msg.text.trim().length >= 8 && isQuestion(msg.text)) {
          if (await onCooldown(env, chatId, `other-${msg.from?.id || 'anon'}`)) return;
          await send(env, chatId, OFFTOPIC, msg.message_id);
          await notifyAdmins(env, [`<b>Question for the admins</b> from ${who(msg.from)}:`, `"${excerpt(msg.text)}"`, messageLink(msg)].join('\n'));
          return;
        }
        if (!isPrivate) return; // en groupe, on ne repond qu'aux commandes connues et aux questions frequentes
        reply = HELP;
      }
    }
  } catch (err) {
    reply = `Sorry, we could not read the chain right now (${esc(err.message)}). Please try again in a minute.`;
  }
  await send(env, chatId, reply);
}

// --- Alertes : compare l'etat des escrows des wallets suivis avec le dernier etat connu
const fmtWithdrawable = (totalsBySym) => Object.entries(totalsBySym)
  .filter(([, wei]) => wei > 0n)
  .map(([sym, wei]) => `${Number(ethers.formatUnits(wei, DECIMALS)).toLocaleString('en-US', { maximumFractionDigits: 4 })} ${sym}`)
  .join(', ');

const EVENTS = {
  new: (e) => `New escrow #${e.id}: ${e.amount} ${e.token} locked.`,
  accepted: (e) => `Escrow #${e.id} accepted by the provider. Work can start.`,
  // Montant net : e.amount est le montant bloque, frais compris.
  completed: (e, role) => {
    const net = (Number(e.amount) * (1 - Number(e.feePercent) / 100)).toFixed(2);
    if (role === 'provider') {
      return `Escrow #${e.id} released, withdraw your ${e.token}: ${net} ${e.token} is ready (${e.amount} minus the ${e.feePercent}% fee). Open the deal link below and click "Withdraw".`;
    }
    return `Escrow #${e.id} released: ${net} ${e.token} credited to the provider (${e.amount} minus the ${e.feePercent}% fee).`;
  },
  disputed: (e) => `A dispute was opened on escrow #${e.id}. Share your evidence in the encrypted chat on joobescrow.com.`,
  resolved: (e) => `The dispute on escrow #${e.id} was settled. Open the deal link below to see the amount waiting for you and withdraw it.`,
  cancelled: (e) => `Escrow #${e.id} was cancelled before acceptance. Client: open the deal link below and click "Withdraw in the app" to get the refund.`,
  deadline: (e) => `The deadline of escrow #${e.id} has passed. The provider can now claim the payment, or the client can release it.`,
};

// Marqueur dans snap:<adresse> : les escrows de demo y sont deja memorises. Sans lui (snap ecrit avant
// l'ajout de la demo aux alertes), les escrows de demo existants sont memorises sans alerter.
const DEMO_SNAP_FLAG = '_demo';

export async function runAlerts(env) {
  const tracked = await getJson(env, 'tracked', []);
  if (!tracked.length) return 'no tracked wallet';
  const all = await readAllEscrows(env, { includeDemo: ALERTS.includeDemo });
  const now = Math.floor(Date.now() / 1000);
  let sent = 0;
  for (const addr of tracked) {
    const a = addr.toLowerCase();
    const mine = all.filter((e) => e.client.toLowerCase() === a || e.provider.toLowerCase() === a);
    const snap = await getJson(env, `snap:${addr}`, null);
    const demoKnown = Boolean(snap && snap[DEMO_SNAP_FLAG]);
    const next = ALERTS.includeDemo ? { [DEMO_SNAP_FLAG]: '1' } : {};
    const msgs = [];
    let providerReleased = false;
    for (const e of mine) {
      const key = `${e.contract}-${e.id}`;
      const late = e.statusCode === 1 && e.accepted && e.deadline > 0 && now > e.deadline;
      const state = `${e.statusCode}${e.accepted ? 'a' : ''}${late ? 'l' : ''}`;
      next[key] = state;
      if (!snap) continue; // premier passage : on memorise sans alerter
      if (e.isDemo && !demoKnown) continue; // premiere lecture de la demo pour ce wallet : idem
      const prev = snap[key];
      if (prev === state) continue;
      const role = e.provider.toLowerCase() === a ? 'provider' : 'client';
      let ev = null;
      if (!prev) ev = 'new';
      else if (e.statusCode === 2) ev = 'completed';
      else if (e.statusCode === 3) ev = 'disputed';
      else if (e.statusCode === 4) ev = 'resolved';
      else if (e.statusCode === 5) ev = 'cancelled';
      else if (late && !prev.includes('l')) ev = 'deadline';
      else if (e.accepted && !prev.includes('a')) ev = 'accepted';
      if (ev) {
        if (role === 'provider' && (ev === 'completed' || ev === 'resolved')) {
          providerReleased = true;
        }
        msgs.push(e.isDemo
          ? `${ALERTS.demoTag} ${EVENTS[ev](e, role)} (you are the ${role} of ${short(addr)})\n${dealUrl(e)}`
          : `${EVENTS[ev](e, role)} (you are the ${role} of ${short(addr)})\n${SITE}/deal/pro/${e.id}?c=${e.contract}`);
      }
    }
    const changed = !snap || Object.keys(next).length !== Object.keys(snap).length || Object.entries(next).some(([k, v]) => snap[k] !== v);
    if (changed) await putJson(env, `snap:${addr}`, next);

    // Relance unique apres WITHDRAW_REMINDER.delaySeconds si le prestataire n'a toujours pas retire.
    if (WITHDRAW_REMINDER.enabled) {
      const remKey = `wrem:${addr}`;
      if (providerReleased) {
        await putJson(env, remKey, { dueAt: now + WITHDRAW_REMINDER.delaySeconds, sent: false });
      } else {
        const rem = await getJson(env, remKey, null);
        if (rem && !rem.sent && now >= rem.dueAt) {
          try {
            const w = await readWithdrawable(env, addr, { includeDemo: ALERTS.includeDemo });
            if (w.hasAny) {
              const summary = fmtWithdrawable(w.totalsBySym);
              msgs.push(`Reminder: ${short(addr)} still has ${summary} ready to withdraw. Open ${SITE}/app and click "Withdraw" to receive your funds.`);
              await putJson(env, remKey, { ...rem, sent: true });
            } else {
              await env.TRACK.delete(remKey);
            }
          } catch (err) {
            console.error(`withdraw reminder check failed for ${addr}:`, err);
          }
        }
      }
    }

    if (!msgs.length) continue;
    const watchers = await getJson(env, `watchers:${addr}`, []);
    for (const chatId of watchers) {
      await send(env, chatId, `${msgs.join('\n\n')}\n\n${SAFE_LINE}`);
      sent++;
    }
  }
  return `checked ${tracked.length} wallets, ${sent} alerts`;
}

export { HELP, OFFICIAL };
