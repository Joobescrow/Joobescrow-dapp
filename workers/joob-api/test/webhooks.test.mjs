// Test local des webhooks partenaires : node test/webhooks.test.mjs
// KV simule en memoire, serveur HTTP local comme partenaire, lecture reelle des contrats sur BNB Chain.
import http from 'node:http';
import { ethers } from 'ethers';
import { runWebhooks, referenceFromInput, prefixOf, sign } from '../src/webhooks.js';
import { readAllEscrows } from '../src/chain.js';

let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'FAIL'} ${msg}`); if (!cond) fails++; };

// 1. Reference dans un calldata (appel direct, puis imbrique avec remplissage a zeros).
const base = '0x12345678' + '00'.repeat(128);
const direct = ethers.concat([base, ethers.toUtf8Bytes('JOOBREF:DOMX-12345')]);
ok(referenceFromInput(direct) === 'DOMX-12345', 'reference lue en fin de calldata');
const nested = ethers.concat([base, ethers.toUtf8Bytes('JOOBREF:DOMX-777'), '0x' + '00'.repeat(20)]);
ok(referenceFromInput(nested) === 'DOMX-777', 'reference lue dans un lot (zeros apres)');
ok(referenceFromInput(base) === null, 'pas de reference -> null');
ok(prefixOf('domx-1') === 'DOMX' && prefixOf('NOPREFIX') === null && prefixOf('-1') === null, 'prefixe extrait');

// 2. KV en memoire + partenaire local.
const store = new Map();
const env = {
  RPC_URLS: 'https://bsc-rpc.publicnode.com',
  WEBHOOK_PARTNERS: 'TEST',
  TRACK: {
    get: async (k) => store.get(k) ?? null,
    put: async (k, v) => { store.set(k, v); },
    delete: async (k) => { store.delete(k); },
    list: async ({ prefix }) => ({ keys: [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }),
  },
};
const received = [];
const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => { received.push({ headers: req.headers, body }); res.writeHead(200); res.end('ok'); });
});
await new Promise((r) => server.listen(0, r));
const url = `http://127.0.0.1:${server.address().port}/hook`;
const secret = 'test-secret';
store.set('partner:TEST', JSON.stringify({ name: 'Test marketplace', url, secret, active: true }));

// 3. Premier passage : memorise l'existant, n'envoie rien.
const r1 = await runWebhooks(env);
ok(/snapshot/.test(r1) && received.length === 0, `premier passage sans envoi (${r1})`);

// 4. On fait comme si un escrow reel etait un escrow du partenaire, vu a l'etat precedent « cree ».
const all = await readAllEscrows(env, { includeDemo: true });
const target = all.find((e) => e.statusCode === 2) || all[0];
const key = `${target.contract}-${target.id}`;
const snap = JSON.parse(store.get('wh:snap'));
snap[key] = { s: '1', r: 'TEST-ORDER-42', x: null };
store.set('wh:snap', JSON.stringify(snap));
const r2 = await runWebhooks(env);
ok(received.length === 1, `un webhook envoye (${r2})`);
if (received[0]) {
  const { headers, body } = received[0];
  const payload = JSON.parse(body);
  const [, t, v1] = headers['x-joobescrow-signature'].match(/^t=(\d+),v1=([0-9a-f]{64})$/) || [];
  ok(v1 === await sign(secret, Number(t), body), 'signature HMAC valide');
  ok(payload.escrow.reference === 'TEST-ORDER-42' && payload.escrow.id === target.id, 'reference et escrow dans le corps');
  ok(headers['x-joobescrow-event'] === payload.event, `evenement ${payload.event}`);
  console.log(body.slice(0, 400));
}

// 5. Passage suivant sans changement : rien de plus.
const r3 = await runWebhooks(env);
ok(received.length === 1, `aucun doublon (${r3})`);

// 6. Partenaire injoignable : mise en file d'attente.
store.set('partner:TEST', JSON.stringify({ name: 'Test', url: 'http://127.0.0.1:1/down', secret, active: true }));
const snap2 = JSON.parse(store.get('wh:snap'));
snap2[key] = { s: '1', r: 'TEST-ORDER-42', x: null };
store.set('wh:snap', JSON.stringify(snap2));
const r4 = await runWebhooks(env);
const queue = JSON.parse(store.get('wh:queue') || '[]');
ok(queue.length === 1 && queue[0].attempt === 1, `echec mis en file (${r4})`);

// 7. Recherche reelle de la transaction de creation (RPC public) : escrow retire du snapshot = nouvel escrow.
store.set('wh:queue', '[]');
if (process.env.LOGS_RPC_URL) env.LOGS_RPC_URL = process.env.LOGS_RPC_URL;
const recent = all.filter((e) => !e.isDemo).sort((x, y) => y.createdAt - x.createdAt)[0];
const snap3 = JSON.parse(store.get('wh:snap'));
delete snap3[`${recent.contract}-${recent.id}`];
store.set('wh:snap', JSON.stringify(snap3));
const r5 = await runWebhooks(env);
const meta = JSON.parse(store.get('wh:snap'))[`${recent.contract}-${recent.id}`];
console.log("r5", r5, JSON.stringify(meta)); ok(/1 lookups/.test(r5) && meta && /^0x[0-9a-f]{64}$/.test(meta.x || ''), `transaction de creation retrouvee pour #${recent.id} (ref: ${meta?.r ?? 'aucune'}, tx ${meta?.x?.slice(0, 12)}...)`);
server.close();
console.log(fails ? `${fails} echec(s)` : 'Tous les tests passent');
process.exit(fails ? 1 : 0);
