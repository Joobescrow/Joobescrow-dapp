// « Funds on another chain? » : l'utilisateur recoit des USDT/USDC sur son propre wallet BSC
// depuis une autre chaine EVM (LI.FI), puis cree son escrow normalement. Aucun contrat touche (V4).
// Interrupteur : false retire le lien de la page de depot sans autre changement.
export const TOPUP_ENABLED = true;
// Acces de test quand l'interrupteur est coupe : ajouter ?topup=1 a l'adresse de la page.
export const TOPUP_TEST_PARAM = 'topup';
// Gas livre avec les fonds (en USD) quand le wallet n'a presque plus de BNB sur BSC.
export const TOPUP_REFUEL_USD = 0.5;
// Seuil de BNB (unites natives) sous lequel on ajoute ce gas.
export const TOPUP_REFUEL_BELOW_BNB = '0.0005';

// Tache 1 : proposer carte ou autre reseau dans CreateEscrowModal quand le solde est insuffisant.
export const PAY_LINK_TOPUP_ENABLED = true;
// Marge ajoutee au montant manquant (USD) lors du preremplissage du bridge « in ».
export const TOPUP_SHORTFALL_MARGIN_USD = 0.5;

// Tache 3 : proposer « Send to another network » apres un Withdraw reussi.
export const BRIDGE_OUT_AFTER_WITHDRAW_ENABLED = true;

// Tache 4 : proposer « Pay someone now » apres un bridge « in » depuis la page de depot.
export const BRIDGE_IN_TO_ESCROW_ENABLED = true;
