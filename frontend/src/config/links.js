// Liens officiels publics (un seul endroit a mettre a jour).
// 16/11/2026 : ancien groupe supprime, le nom @joobescrow_official a ete pris par un faux canal (piege Collab.Land).
// Nouveau groupe communaute cree le 16/11/2026 : @joobescrow_group.
export const TELEGRAM_URL = 'https://t.me/joobescrow_group';
// Canal d'annonces officiel (cree le 13/11/2026). Tout autre canal "JoobEscrow" est un faux.
export const TELEGRAM_CHANNEL_URL = 'https://t.me/joobescrow_channel';
export const TELEGRAM_BOT_URL = 'https://t.me/JoobEscrowBot';
// Lien profond : le bot lance /track sur ce wallet des que l'utilisateur clique « Demarrer » (prive uniquement).
export const telegramAlertsUrl = (address) => `${TELEGRAM_BOT_URL}?start=track_${address}`;
export const PUBLIC_API_URL = 'https://api.joobescrow.com';
export const X_URL = 'https://x.com/JoobEscrow';
// Article de lancement publie par BSC News (rubrique Sponsored), le 15/10/2026.
export const BSCN_ARTICLE_URL = 'https://bsc.news/sponsored/joobescrow-joob-token-presale';
// Communique produit du 15/12/2026, relaye par @BSCNWire.
export const BSCN_PR_ESCROW_URL = 'https://bsc.news/sponsored/joobescrow-live-bnb-chain-escrow';
// Communique PerShare du 17/12/2026.
export const BSCN_PR_PERSHARE_URL = 'https://bsc.news/sponsored/pershare-live-bnb-chain-group-pools';
// Fiche officielle sur DappBay (store de dApps de BNB Chain), en ligne le 30/11/2026.
export const DAPPBAY_URL = 'https://dappbay.bnbchain.org/detail/joobescrow';
export const ZEALY_URL = 'https://zealy.io/cw/joobescrow-0522';

