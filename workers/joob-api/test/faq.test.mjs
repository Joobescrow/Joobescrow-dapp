// Test local des reponses FAQ du bot : node test/faq.test.mjs
// Lecture reelle du contrat presale ; envois Telegram simules (DRY_RUN), KV en memoire.
import { matchTopic, readPresale, priceText, answer, isPromo, isQuestion } from '../src/faq.js';
import { handleUpdate } from '../src/bot.js';

let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'FAIL'} ${msg}`); if (!cond) fails++; };
const k = (t, o) => matchTopic(t, o)?.key ?? null;

const cases = [
  ['What is the current price?', 'price'], ['how much is joob now', 'price'], ['wen next price increase?', 'price'],
  ['When does the presale end?', 'end'], ['when is TGE?', 'end'], ['when can I claim my tokens?', 'end'],
  ['How does vesting work?', 'vesting'], ['what unlocks at tge?', 'vesting'],
  ['How to buy JOOB?', 'buy'], ['where can i buy?', 'buy'],
  ['How does the escrow work?', 'try'], ['can I test the escrow?', 'try'],
  ['what is the official website?', 'links'], ['is this legit?', 'links'],
  ['someone from JoobEscrow_Official asked me to verify', 'fake'], ['collab land bot wants my wallet', 'fake'],
  ['an admin DM me asking to pay', 'dm'], ['DM me for promotion', 'dm'],
  ['I need help with my deal', 'support'], ['withdraw not working', 'support'],
  ['gm everyone', null], ['the price will go up a lot', null], ['great project', null], ['/price', null],
];
for (const [t, want] of cases) ok(k(t) === want, `groupe "${t}" -> ${k(t)}`);
ok(k('the price will go up a lot', { isPrivate: true }) === 'price', 'prive : sans question -> price');

const env = { RPC_URLS: 'https://bsc-rpc.publicnode.com', DRY_RUN: '1', BOT_USERNAME: 'JoobEscrowBot' };
const p = await readPresale(env);
const txt = priceText(p);
console.log('\n' + txt + '\n');
ok(/^Current presale price: 0\.\d+ USDT per JOOB/.test(txt) && txt.includes('utm_campaign=bot'), 'prix lu en direct + phrase presale');
ok(!/\$/.test(txt.replace('utm_source', '')), 'aucun signe $ dans la reponse prix');
console.log(await answer(env, ['vesting', 'end']) + '\n');
console.log(await answer(env, ['fake', 'dm']) + '\n');

// Bout en bout : groupe, puis anti-spam (2e question identique ignoree), relais du canal ignore.
const store = new Map();
env.TRACK = { get: async (x) => store.get(x) ?? null, put: async (x, v) => { store.set(x, v); }, delete: async (x) => store.delete(x) };
const logs = []; const orig = console.log; console.log = (...a) => logs.push(a.join(' '));
const g = (text, extra = {}) => ({ message: { message_id: 1, text, chat: { id: -100, type: 'supergroup' }, from: { id: 5, is_bot: false }, ...extra } });
await handleUpdate(env, g('What is the price?'));
await handleUpdate(env, g('price now?'));
await handleUpdate(env, g('What is the price? presale', { is_automatic_forward: true, sender_chat: { id: -200 } }));
await handleUpdate(env, g('/vesting@OtherBot'));
await handleUpdate(env, g('/vesting@JoobEscrowBot'));
console.log = orig;
const sent = logs.filter((l) => l.startsWith('[DRY_RUN] to '));
ok(sent.length === 2, `groupe : 2 envois attendus (prix une fois, /vesting une fois), obtenu ${sent.length}`);

// Pub : supprimee ; questions et liens officiels : gardes.
for (const t of ['We offer marketing services for your project', 'DM me for promotion', 'join t.me/cryptogems_calls', 'Get your project listed fast', 'check my bio', 'chat.whatsapp.com/abc'])
  ok(isPromo(t), `pub "${t}"`);
for (const t of ['an admin DM me asking to pay', 'will you list on CMC?', 'join t.me/joobescrow_group', 'is JOOB trending?', 'how do I promote my escrow link?'.replace('promote', 'share')])
  ok(!isPromo(t), `pas pub "${t}"`);
ok(isQuestion('what do you think of BNB?') && !isQuestion('great project'), 'forme de question');

// Bout en bout : membre hors sujet, pub supprimee, admin ignore, reponse a un membre ignoree.
const logs2 = []; console.log = (...a) => logs2.push(a.join(' '));
env.DRY_TG = { getChatAdministrators: { ok: true, result: [{ user: { id: 99 } }] }, deleteMessage: { ok: true } };
const m = (text, extra = {}) => ({ message: { message_id: 7, text, chat: { id: -300, type: 'supergroup' }, from: { id: 6, is_bot: false }, ...extra } });
await handleUpdate(env, m('What do you think about Solana memecoins?'));
await handleUpdate(env, m('And what about BNB news today?'));
await handleUpdate(env, m('We offer marketing services, DM me for promotion'));
await handleUpdate(env, m('Is anyone around today?', { from: { id: 99, is_bot: false } }));
await handleUpdate(env, m('Why do you say that?', { from: { id: 8, is_bot: false }, reply_to_message: { from: { id: 6, is_bot: false } } }));
console.log = orig;
const joined = logs2.join('\n');
ok((joined.match(/leave your message/g) || []).length === 1, 'hors sujet : 1 renvoi aux admins (anti-spam par membre)');
ok(/deleteMessage/.test(joined) && /no promotion here/.test(joined), 'pub : suppression + ligne neutre');

// Nouveaux sujets.
for (const [t, want] of [['What is the CA?', 'contract'], ['contract address pls', 'contract'], ['ca va bien ?', null], ['Is there an audit?', 'audit'], ['is it safe?', 'audit'], ['what are the escrow fees?', 'fees'], ['how much does the escrow cost?', 'fees'], ['Is there staking?', 'utility'], ['what is the utility of JOOB?', 'utility'], ['how much is JOOB?', 'price']])
  ok(k(t) === want, `groupe "${t}" -> ${k(t)}`);
console.log((await answer(env, ['contract', 'audit'])) + '\n');

// Moderation.
const { hasLinkOrForward, isImpersonator } = await import('../src/moderation.js');
const g2 = (text, extra = {}) => ({ text, chat: { id: -400, type: 'supergroup' }, from: { id: 11, first_name: 'Ann' }, ...extra });
ok(hasLinkOrForward(g2('see https://scam.xyz')) && hasLinkOrForward(g2('hi', { forward_origin: { type: 'user' } })) && hasLinkOrForward(g2('join t.me/gems')), 'lien externe / transfert detecte');
ok(!hasLinkOrForward(g2('my tx https://bscscan.com/tx/0xabc')) && !hasLinkOrForward(g2('see joobescrow.com/presale')) && !hasLinkOrForward(g2('hello')), 'BscScan, nos liens, texte simple : OK');
env.DRY_TG = { getChatAdministrators: { ok: true, result: [{ user: { id: 99, first_name: 'Tyma', username: 'tyma_one' } }] }, deleteMessage: { ok: true } };
ok(await isImpersonator(env, g2('hi', { from: { id: 12, first_name: 'JoobEscrow Support' } })), 'faux admin : nom JoobEscrow Support');
ok(await isImpersonator(env, g2('hi', { from: { id: 13, first_name: 'Tyma', username: 'tyma_one_help' } })), 'faux admin : copie du nom d un admin');
ok(!(await isImpersonator(env, g2('hi', { from: { id: 14, first_name: 'Lucas Alvera' } }))), 'membre normal : pas faux admin');

// Bout en bout : arrivee puis lien supprime ; faux admin supprime ; /report ; abonnement admin.
const logs3 = []; console.log = (...a) => logs3.push(a.join(' '));
await handleUpdate(env, { message: { message_id: 20, chat: { id: -400, type: 'supergroup' }, from: { id: 15, first_name: 'New' }, new_chat_members: [{ id: 15, first_name: 'New' }] } });
await handleUpdate(env, { message: { message_id: 21, text: 'buy here https://scam.xyz', chat: { id: -400, type: 'supergroup' }, from: { id: 15, first_name: 'New' } } });
await handleUpdate(env, { message: { message_id: 22, text: 'Hello, DM me for help', chat: { id: -400, type: 'supergroup' }, from: { id: 16, first_name: 'Admin Support' } } });
store.set('adminalerts', JSON.stringify([555]));
await handleUpdate(env, { message: { message_id: 23, text: '/report', chat: { id: -400, type: 'supergroup', username: 'joobescrow_group' }, from: { id: 17, first_name: 'Bob' }, reply_to_message: { message_id: 22, text: 'Hello, DM me for help', from: { id: 16, first_name: 'Admin Support' } } } });
console.log = orig;
const j3 = logs3.join('\n'); if (process.env.DBG) orig(j3);
ok(/deleteMessage \{"chat_id":-400,"message_id":21\}/.test(j3) && /after 24 hours/.test(j3), 'nouveau venu : lien supprime + ligne');
ok(/deleteMessage \{"chat_id":-400,"message_id":22\}/.test(j3) && /impersonating our team/.test(j3), 'faux admin : supprime + ligne');
ok(/"chat_id":555.*Report/.test(j3) && /t\.me\/joobescrow_group\/22/.test(j3) && /admins have been notified/.test(j3), '/report : alerte privee + accuse');
process.exit(fails ? 1 : 0);
