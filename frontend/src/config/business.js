// Page /business (escrow B2B pour marketplaces) : textes et parametres publics.
// Le prefixe d'exemple doit respecter WEBHOOKS.prefixPattern du Worker joob-api (2 a 16 lettres/chiffres).
export const BUSINESS_CONTACT = 'contact@joobescrow.com';
export const WEBHOOK_EXAMPLE_PREFIX = 'SHOP';

export const BUSINESS_AUDIENCES = [
  { title: 'Domain and website marketplaces', text: 'Buyer and seller do not know each other. The funds wait in escrow until the transfer is confirmed.' },
  { title: 'Audit and dev agencies', text: 'Clients pay upfront without fear, the agency is paid on delivery. For longer projects, one escrow per milestone.' },
  { title: 'OTC desks and P2P traders', text: 'Large amounts between strangers, settled by a contract instead of a middleman.' },
];

// Parcours d'un deal cote acheteur et vendeur (l'acheteur cree l'escrow en payant le lien).
export const BUSINESS_DEAL_FLOW = [
  { who: 'Your marketplace', text: 'Creates the payment link: seller wallet, amount and your order reference.' },
  { who: 'The buyer', text: 'Opens the link and pays by card or crypto. This creates the escrow: the funds are locked in the contract.' },
  { who: 'The seller', text: 'Accepts the deal. Until then, the buyer can cancel for a full refund.' },
  { who: 'The buyer', text: 'Receives the item or service, then releases the funds. The seller is paid, minus the fee.' },
  { who: 'If something goes wrong', text: 'Either side opens a dispute. The 3-of-5 Safe multisig settles it with a split recorded on-chain.' },
];
