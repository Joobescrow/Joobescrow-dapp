// Achat de BNB par carte (thirdweb Bridge -> Transak). Le Client ID est public (restreint
// aux domaines autorises dans le dashboard thirdweb) ; la Secret Key n'est jamais utilisee.
// Interrupteur : false retire le bouton sans autre changement.
export const CARD_ONRAMP_ENABLED = true;
export const THIRDWEB_CLIENT_ID = process.env.NEXT_PUBLIC_THIRDWEB_CLIENT_ID || '15392b9d107c9f22f466681553e72c4c';
export const CARD_ONRAMP_PROVIDER = 'transak';
// Minimum en USD (decide le 02/12/2026) : sous 10 $, les frais fixes de la carte pesent trop.
export const CARD_ONRAMP_MIN_USD = 10;
export const CARD_ONRAMP_DEFAULT_USD = 50;
// BNB pour le gas (Coinbase via thirdweb, livre des BNB natifs sur BNB Chain ; compte Coinbase requis
// hors Etats-Unis). Transak ne livre que de l'USDT. Montant en USD, modifiable ici.
export const GAS_ONRAMP_PROVIDER = 'coinbase';
export const GAS_ONRAMP_USD = 5;
