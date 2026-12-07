// Page /leaderboard : deux classements calcules depuis les achats on-chain (TokensBought), cote serveur.
// Source unique des regles affichees. Les montants sont en USDT/USDC payes, jamais une valeur du JOOB.

// Achats deja lus et verifies : config/presaleBuysSnapshot.json (lu par lib/presaleLogs.js verifiedBuys,
// aussi pour Fair Share). A rafraichir de temps en temps pour garder les routes rapides :
// node scripts/leaderboard-snapshot.cjs (depuis frontend/). Les routes ne relisent que les blocs suivants.

// Top Buyers hebdomadaire (meme regles que contracts-token/top-buyers.config.json et le worker d'alertes).
export const TOP_BUYERS = {
  name: 'Top Buyers',
  anchor: '2026-11-02T14:00:00Z', // debut de la semaine 2, une semaine = 7 jours, fin lundi 14:00 UTC
  firstWeek: 2,
  poolBps: 1000, // 10 % des achats de la semaine (hors equipe)
  poolCap: 500, // USDT
  topN: 3,
  prorataFromWeek: 5, // depuis la semaine 5 : cagnotte partagee au prorata des achats du top 3
  splitBps: [5000, 3000, 2000], // avant la semaine 5
  // Fin du programme (decision du fondateur le 03/12/2026) : la semaine 6 est la derniere, elle va a son terme.
  // La semaine qui se termine a endedAt est annoncee comme « final week ». null = programme sans fin prevue.
  endedAt: '2026-12-07T14:00:00Z',
  // Paiements de la derniere semaine (verifies on-chain le 07/12/2026, USDT depuis 0x5504...8C4C).
  finalPayouts: {
    '0x746a65ac74fc7a10aaf233e255522e1833e68299': '0xf089d37302c1738a9901a97dc4146218ed4ccdc18702e54c0823ae1a6e194fd6',
    '0xcaae1dedefbeda5c5f3dc1a6fcc035fb27b016af': '0x8d226dd066480f83956319d782f44e994405873f125e0ef7bb5e91e872bbda29',
    '0xee90f8e10c1ed2f636566037c59fd7b13537654c': '0x28d4830b3bb2be932c67eb0d042920b9afc7df06921cc35238ede9b6d6bf05d0',
  },
};

// Classement des liens de parrainage (volume presale apporte par referrer).
// Pendant un concours, la fenetre et les prix du concours ; sinon le classement depuis le debut.
export const REFERRERS = {
  contests: [
    {
      name: 'Pin & Prove',
      start: '2026-11-28T00:00:00Z',
      end: '2026-12-07T14:00:00Z',
      last: true, // dernier concours de parrainage (decision du 03/12/2026), va a son terme
      minPurchaseUsd: 10, // achats plus petits ignores
      minUsdForUsdtPrize: 25,
      prizes: ['20 USDT + 3,500 JOOB', '15 USDT + 2,500 JOOB', '10 USDT + 1,500 JOOB'],
      rules: 'Valid entry required: a $1 escrow receipt and your referral link pinned on X for 24h. Every valid entry gets 500 JOOB. USDT prizes need at least 25 USDT brought. Tie: most distinct buyers.',
      rulesUrl: 'https://t.me/joobescrow_group',
      // Resultat (07/12/2026) : aucune participation valide (aucun recu d'escrow a 1 $ avec post X epingle).
      result: 'Contest closed without a valid entry: no $1 escrow receipt with a pinned post on X was submitted, so no prize is awarded. Your referral link keeps earning 2% in JOOB on every purchase it brings.',
    },
  ],
};

export const LEADERBOARD_CACHE_SEC = 600; // cache CDN de la route /api/leaderboard
