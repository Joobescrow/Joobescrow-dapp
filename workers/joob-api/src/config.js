// Parametres de l'API publique JoobEscrow (api.joobescrow.com) et du bot Telegram.
// Memes valeurs que le site (frontend/src/config/feeTiers.js, instances.js, payLink.js) : a garder alignees.

export const SITE = 'https://www.joobescrow.com';
export const BSCSCAN = 'https://bscscan.com';
export const CHAIN_ID = 56;

// Lecture groupee (Multicall3, meme adresse sur toutes les chaines EVM).
export const MULTICALL3 = '0xcA11bde05977b3631167028862bE2a173976CA11';

export const TOKENS = {
  USDT: '0x55d398326f99059fF775485246999027B3197955',
  USDC: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d',
};
export const DECIMALS = 18;

// Grille par montant (contrats payants ouverts).
export const FEE_TIERS = [
  { bps: 500, from: 1, to: 999.99, contract: '0x56c2227E06dBC16062179Be397839b101a8e58c7' },
  { bps: 300, from: 1000, to: 9999.99, contract: '0x3EEEA456daCF2247CB0023a70923E60C3E13D6C3' },
  { bps: 200, from: 10000, to: 100000, contract: '0x7986Bd37C4DA6d1822958fCB97E7a284b40DD7Cc' },
];
// Tous les contrats payants (ouverts et fermes) : lus pour les deals et la reputation. La demo n'est jamais comptee.
export const PAID_CONTRACTS = [
  ...FEE_TIERS.map((t) => t.contract),
  '0xa45f887b938a08B295A5b96b6559600632F09Ab0', // ancien 8 %, ferme
  '0xD5B180580D183A7A9278118312207bc8a9C9f89E', // ancien 10 %, ferme
];
export const DEMO_CONTRACT = '0x28b80688749958241E14Fa8181274AE0E649eC0B';

// Alertes /track du bot : la demo a 1 $ est incluse (un nouvel utilisateur peut tester gratuitement
// entre deux de ses wallets). La reputation, elle, n'inclut jamais la demo.
export const ALERTS = {
  includeDemo: true,
  demoTag: '(demo)',
};

// Relance unique quand un prestataire n'a pas encore retire ses fonds liberes (modele pull).
export const WITHDRAW_REMINDER = {
  enabled: true,
  delaySeconds: 86400, // 24 h
};

// Webhooks partenaires (marketplaces) : un escrow appartient au partenaire dont le prefixe ouvre
// la reference du lien de paiement (ex. ref=DOMX-12345 pour le prefixe DOMX). La reference est gravee
// dans le calldata de creation (JOOBREF:), sans toucher au contrat V4.
// Partenaires dans le KV TRACK : cle `partner:<PREFIXE>` = { name, url, secret, active }.
// Liste des prefixes actifs dans `partners` ci-dessous (04/12/2026) : plus de listage du KV chaque minute,
// qui depassait les 1 000 listages par jour de l'offre gratuite. Nouveau partenaire = ajouter son prefixe et redeployer.
export const WEBHOOKS = {
  enabled: true,
  partners: ["ZONA"],
  // Le $1 de demo est inclus : un partenaire peut tester son integration sans frais.
  includeDemo: true,
  events: ['created', 'accepted', 'completed', 'disputed', 'resolved', 'cancelled', 'deadline'],
  // Prefixe : 2 a 16 caracteres, lettres et chiffres, suivi d'un tiret dans la reference.
  prefixPattern: /^[A-Z0-9]{2,16}$/,
  separator: '-',
  timeoutMs: 5000,
  // Nouvelles tentatives apres un echec (secondes), puis abandon.
  retryDelaysSec: [60, 300, 1800, 7200],
  // Recherches de transaction de creation par passage (RPC public) ; les suivantes attendent la minute d'apres.
  maxRefLookupsPerRun: 10,
  signatureHeader: 'X-JoobEscrow-Signature',
  userAgent: 'JoobEscrow-Webhooks/1.0',
};

export const CATEGORIES = ['influence', 'talent', 'pro', 'trade', 'prime', 'audit', 'dev', 'art', 'gaming', 'realestate', 'music', 'cm', 'domain', 'mergers', 'bounty', 'otc'];
export const DEFAULT_CATEGORY = 'pro';
export const AMOUNT_MIN = 1;
export const AMOUNT_MAX = 100000;
export const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;
export const REF_PATTERN = /^[A-Za-z0-9 _.\-]{1,64}$/;

export const STATUS = { 0: 'none', 1: 'funded', 2: 'completed', 3: 'disputed', 4: 'resolved', 5: 'cancelled' };

export const OFFICIAL = {
  telegramChannel: 'https://t.me/joobescrow_channel',
  telegramGroup: 'https://t.me/joobescrow_group',
  x: 'https://x.com/joobescrow',
};

// Presale JOOB (VestingPresale) : prix, fin et vesting lus en direct par les reponses FAQ du bot.
// Token JOOB (meme adresse que frontend/src/config/presale.js).
export const TOKEN_ADDRESS = '0x4bf3D2a4d88109bBb6340f3f1B88bD0Aa17c10E2';

export const PRESALE = {
  address: '0xd3F3598Ff8efB2cF6643488e66e8df683804F63d',
  paymentDecimals: 18,
};

// Reponses automatiques du bot (groupe et prive) : une reponse par sujet et par conversation
// au plus toutes les cooldownSec dans un groupe (Cache API, zero ecriture KV), aucune limite en prive.
export const FAQ = {
  enabled: true,
  cooldownSec: 900,
  // Phrase de fin imposee pour les reponses prix / achat (regle des posts publics).
  presaleLine: 'The apps are already live. The presale funds protocol growth. JOOB will serve as the utility token for fee reductions, governance, and staking: joobescrow.com/presale?utm_source=tg&utm_campaign=bot',
  supportEmail: 'contact@joobescrow.com',
  // Mode test : timestamp jusqu'auquel un admin qui commence par "test:" est traite comme un membre (0 = desactive).
  adminTestUntil: 0,
};

// Moderation du groupe (src/moderation.js). Le bot supprime, il ne bannit ni ne restreint jamais.
export const MODERATION = {
  // Nom affiche ou identifiant d'un non-admin qui imite l'equipe : message supprime + alerte aux admins.
  impersonationPattern: /joob\s*escrow|joobescrow|\badmin|support|moderator|\bmods?\b|official/i,
  // Nouveaux venus : pas de lien externe ni de transfert pendant cette duree (une ecriture KV par arrivee).
  newcomerSeconds: 86400,
  // Plafond d'arrivees enregistrees par jour (protege le quota de 1 000 ecritures KV en cas de raid).
  maxJoinsPerDay: 500,
  // Lignes postees dans le groupe apres suppression : au plus une fois par periode.
  noticeEverySec: 300,
  texts: {
    impersonator: 'A message from an account impersonating our team was removed. Our admins are listed in the group info. We never DM first and never ask for payment or wallet connection.',
    newcomer: 'New members can share links or forwarded messages after 24 hours. Your message was removed.',
    reportAck: 'Thanks, the admins have been notified.',
    reportUsage: 'Reply to the suspicious message with /report.',
  },
};
