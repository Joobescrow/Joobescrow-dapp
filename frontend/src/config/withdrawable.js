// Configuration de la visibilite des fonds a retirer (modele pull des contrats V4).
// Tous les contrats escrow de la config (payants + demo + instances) sont lus en une requete Multicall3.
import { ethers } from 'ethers';
import { PAID_CONTRACTS } from './feeTiers';
import { allInstances, CONTRACT_DEMO } from './instances';

// Interrupteur du bandeau global dans l'app (src/app/(app)/layout.js).
export const WITHDRAW_BANNER_ENABLED = true;
// Interrupteur de la ligne en lecture seule sur le profil public /u/<adresse>.
export const PROFILE_WITHDRAWABLE_ENABLED = true;
// Duree du cache court (ms) pour les lectures groupees withdrawable (invalide immediatement apres un retrait).
export const WITHDRAW_CACHE_TTL_MS = 30000;
// Contrat Multicall3 standard sur BNB Smart Chain (et reseaux EVM).
export const MULTICALL3_ADDRESS = '0xcA11bde05977b3631167028862bE2a173976CA11';

// Liste dedoublonnee de tous les contrats escrow de la config : contrats payants (5/3/2/8/10 %),
// contrat demo 1 $, et tout contrat reference dans instances.js.
const rawContracts = [
  ...PAID_CONTRACTS,
  CONTRACT_DEMO,
  ...Object.values(allInstances).map((n) => n?.contractAddress),
];

const seen = new Set();
export const ALL_ESCROW_CONTRACTS = rawContracts
  .filter((addr) => typeof addr === 'string' && ethers.isAddress(addr))
  .map((addr) => ethers.getAddress(addr))
  .filter((addr) => {
    const key = addr.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
