// Rabais de frais pour les detenteurs de JOOB (decide le 03/12/2026, grille A).
// Traitement manuel : les frais V4 sont preleves normalement, puis le Safe JoobEscrow rembourse
// le pourcentage du palier, dans le meme jeton, sur demande. Valable tant que le seuil est detenu.
// Escrow V5 automatisera ces remises on-chain (bon EIP-712, cf. contracts/docs/SPEC_V5.md).
// Seuils publics en JOOB uniquement : jamais de contre-valeur en dollars.

export const JOOB_DISCOUNTS_ENABLED = true;

// Paliers croissants : seuil en JOOB -> part des frais rendue au prestataire.
export const JOOB_DISCOUNT_TIERS = [
  { minJoob: 10000, pct: 25 },
  { minJoob: 50000, pct: 50 },
  { minJoob: 250000, pct: 100 },
];

// Adresse de demande de remboursement (deja publique sur le site).
export const JOOB_DISCOUNT_CONTACT = 'contact@joobescrow.com';

const fmt = (n) => n.toLocaleString('en-US');

// « 10,000 JOOB: 25% back, 50,000 JOOB: 50% back, 250,000 JOOB: 100% back »
export const JOOB_DISCOUNT_GRID_TEXT = JOOB_DISCOUNT_TIERS
  .map((t) => `${fmt(t.minJoob)} JOOB: ${t.pct}% back`)
  .join(', ');

export const JOOB_DISCOUNT_RULES =
  'Counted on the wallet that receives the payment: JOOB in the wallet, your presale allocation (locked and unlocked) and staked JOOB. ' +
  `Valid for as long as you hold the tier. Paid back in the deal's token (USDT or USDC on BNB Chain) from the JoobEscrow Safe: send the deal link to ${JOOB_DISCOUNT_CONTACT}.`;

export const JOOB_DISCOUNT_LINE = `JOOB holders get escrow fees back: ${JOOB_DISCOUNT_GRID_TEXT}.`;
