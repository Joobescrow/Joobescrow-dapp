// Achat de BNB par carte (thirdweb Bridge -> Transak). Le Client ID est public (restreint
// aux domaines autorises dans le dashboard thirdweb) ; la Secret Key n'est jamais utilisee.
// Interrupteur : false retire le bouton sans autre changement.
export const CARD_ONRAMP_ENABLED = true;
export const THIRDWEB_CLIENT_ID = process.env.NEXT_PUBLIC_THIRDWEB_CLIENT_ID || '15392b9d107c9f22f466681553e72c4c';
export const CARD_ONRAMP_PROVIDER = 'transak';
// Minimum en USD (decide le 02/12/2026) : sous 10 $, les frais fixes de la carte pesent trop.
export const CARD_ONRAMP_MIN_USD = 10;
export const CARD_ONRAMP_DEFAULT_USD = 50;
// Marge carte (bps) pour couvrir la route LI.FI Base -> BSC, le gas Base et la variation ETH
// pendant le paiement (les frais Transak et thirdweb sont deja ajoutes en sus par le fournisseur).
export const CARD_ONRAMP_FEE_BUFFER_BPS = 300;
