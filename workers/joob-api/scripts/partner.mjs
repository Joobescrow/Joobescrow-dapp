// Inscription d'un partenaire webhooks (marketplace) dans le KV TRACK du Worker joob-api.
// Usage : node scripts/partner.mjs <PREFIXE> "<Nom>" <https://url-du-webhook>
// Affiche le secret a transmettre au partenaire (en prive) et la commande wrangler a lancer.
// Desactiver : meme commande avec "active": false, ou `npx wrangler kv key delete --binding TRACK partner:<PREFIXE> --remote`.
import { randomBytes } from 'node:crypto';
import { WEBHOOKS } from '../src/config.js';

const [prefixRaw, name, url] = process.argv.slice(2);
const prefix = (prefixRaw || '').toUpperCase();
if (!WEBHOOKS.prefixPattern.test(prefix) || !name || !/^https:\/\//.test(url || '')) {
  console.error('Usage : node scripts/partner.mjs <PREFIXE 2-16 lettres/chiffres> "<Nom>" <https://...>');
  process.exit(1);
}
const secret = randomBytes(32).toString('hex');
const value = JSON.stringify({ name, url, secret, active: true, since: new Date().toISOString().slice(0, 10) });
console.log(`Partenaire ${name}, prefixe ${prefix} : ses liens de paiement utilisent ref=${prefix}-<numero de commande>.`);
console.log(`\nSecret de signature (a transmettre au partenaire en prive, une seule fois) :\n${secret}`);
console.log(`\nCommande a lancer dans workers/joob-api :\nnpx wrangler kv key put --binding TRACK "partner:${prefix}" '${value}' --remote`);
console.log(`\nPuis ajouter "${prefix}" a WEBHOOKS.partners dans src/config.js et redeployer (npx wrangler deploy).`);
