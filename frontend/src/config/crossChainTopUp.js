// « Funds on another chain? » : l'utilisateur recoit des USDT/USDC sur son propre wallet BSC
// depuis une autre chaine EVM (LI.FI), puis cree son escrow normalement. Aucun contrat touche (V4).
// Interrupteur : false retire le lien de la page de depot sans autre changement.
export const TOPUP_ENABLED = false;
// Acces de test quand l'interrupteur est coupe : ajouter ?topup=1 a l'adresse de la page.
export const TOPUP_TEST_PARAM = 'topup';
// Gas livre avec les fonds (en USD) quand le wallet n'a presque plus de BNB sur BSC.
export const TOPUP_REFUEL_USD = 0.5;
// Seuil de BNB (unites natives) sous lequel on ajoute ce gas.
export const TOPUP_REFUEL_BELOW_BNB = '0.0005';
