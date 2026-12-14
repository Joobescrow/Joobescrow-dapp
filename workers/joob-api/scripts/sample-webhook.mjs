// Envoie un webhook de test signe (sans depot) a un partenaire, avec le secret tire de son fichier prive.
// Usage : node scripts/sample-webhook.mjs <PREFIXE> <https://url> <fichier-secret>
// Le fichier contient une ligne "Signing secret: <hex>". Le secret n'est jamais affiche.
import { readFileSync } from 'node:fs';
import { sign } from '../src/webhooks.js';
import { WEBHOOKS } from '../src/config.js';

const [prefix, url, file] = process.argv.slice(2);
const secret = readFileSync(file, 'utf8').match(/Signing secret:\s*([0-9a-f]{64})/)?.[1];
if (!prefix || !/^https:\/\//.test(url || '') || !secret) {
  console.error('Usage : node scripts/sample-webhook.mjs <PREFIXE> <https://url> <fichier-secret>');
  process.exit(1);
}
const now = Math.floor(Date.now() / 1000);
const payload = {
  id: `sample-${prefix}-${now}-created`,
  event: 'created',
  sentAt: new Date(now * 1000).toISOString(),
  test: true,
  escrow: {
    contract: '0x0000000000000000000000000000000000000000',
    id: 0,
    reference: `${prefix}-TEST-0001`,
    status: 'Active',
    accepted: false,
    client: '0x0000000000000000000000000000000000000001',
    provider: '0x0000000000000000000000000000000000000002',
    token: 'USDT',
    amount: '1.0',
    feePercent: 0,
    createdAt: now,
    deadline: now + 3 * 86400,
    isDemo: true,
    creationTx: null,
    url: 'https://www.joobescrow.com/try',
  },
  verify: null,
};
const body = JSON.stringify(payload);
const sig = await sign(secret, now, body);
const res = await fetch(url, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'User-Agent': WEBHOOKS.userAgent,
    'X-JoobEscrow-Event': payload.event,
    'X-JoobEscrow-Delivery': payload.id,
    [WEBHOOKS.signatureHeader]: `t=${now},v1=${sig}`,
  },
  body,
});
console.log(`POST ${url} -> HTTP ${res.status}`);
