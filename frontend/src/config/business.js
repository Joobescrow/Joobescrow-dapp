// Page /business (escrow B2B pour marketplaces) : textes et parametres publics.
// Le prefixe d'exemple doit respecter WEBHOOKS.prefixPattern du Worker joob-api (2 a 16 lettres/chiffres).
export const BUSINESS_CONTACT = 'contact@joobescrow.com';
export const WEBHOOK_EXAMPLE_PREFIX = 'SHOP';

export const BUSINESS_AUDIENCES = [
  { title: 'Domain and website marketplaces', text: 'Buyer and seller do not know each other. The funds wait in escrow until the transfer is confirmed.' },
  { title: 'Audit and dev agencies', text: 'Clients pay upfront without fear, the agency is paid on delivery, milestone by milestone.' },
  { title: 'OTC desks and P2P traders', text: 'Large amounts between strangers, settled by a contract instead of a middleman.' },
];
