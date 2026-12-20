// Roadmap : source unique pour l'accueil (resume par phase), /presale et le whitepaper (detail par etape).
// Statut d'une phase deduit de ses etapes : tout fait = done, une etape faite ou en cours = now, sinon next / a venir.
import { FEE_GRID_TEXT } from './feeTiers';
import { instances } from './instances';

// Nombre de categories payantes, derive de la config (16 au 08/11/2026).
const CATEGORY_COUNT = Object.keys(instances).length;

export const ROADMAP_STATUS_LABEL = { done: 'Done', now: 'In progress', next: 'Next' };

export const ROADMAP_PHASES = [
  {
    phase: '01',
    title: 'Architecture & Security',
    summary: 'Escrow contracts deployed on BNB Smart Chain, SpyWolf audits, 3-of-5 Safe multisig and on-chain vesting.',
    steps: [
      { title: 'Foundations', status: 'done', items: `The Universal Escrow V4 contract is live on BNB Smart Chain, deployed with the same audited code on five contracts plus a 0% demo contract. Fees depend on the deal size, the same for every category: ${FEE_GRID_TEXT}, in USDT or USDC, paid by the provider only. SpyWolf found no critical or high issue, every contract is verified on BscScan and owned by a 3-of-5 Safe multisig, so no single person can act alone. Users are paid through pull payments that keep working even if the contract is paused, and any change to fees sits in a public 2-day timelock. The app covers ${CATEGORY_COUNT} categories, from freelance work to OTC deals, with an end-to-end encrypted chat between client and provider.` },
      { title: 'JOOB token & vesting', status: 'done', items: 'JOOB has a fixed supply of 1,000,000,000 tokens, with no mint function and no transfer tax, audited by SpyWolf. Team tokens are locked until January 2028 and treasury tokens until July 2027 in OpenZeppelin vesting contracts owned by the Safe, so they cannot be sold early.' },
    ],
  },
  {
    phase: '02',
    title: 'Trust layer & Presale',
    summary: '$1 interactive demo (/try) and shareable escrow links are live. JOOB presale live since October 15, 2026, with a sealed vault and vesting for every participant.',
    steps: [
      { title: 'Trust layer', status: 'now', items: 'Goal: anyone can check a deal before paying or before starting work. Live today: a $1 demo that runs the full escrow cycle between two of your own wallets, public deal pages where a provider can check that the funds are locked before starting work, even without a wallet, "Get paid" payment links and a "Pay button" any website can add, and files shared in the end-to-end encrypted chat. In a dispute, either party can record the fingerprint of a file on-chain as evidence, and anyone can check that a file matches it, without the file ever being published. Also live: personal Telegram alerts for your own escrows with @JoobEscrowBot (opt-in, you link your wallet yourself), PDF receipts and public reputation profiles.' },
      { title: 'JOOB presale', status: 'now', items: 'Live since October 15, 2026, it closes on January 13, 2027 at 13:59 UTC. The price starts at 0.001 USDT and rises by 0.0002 USDT every 2 days, set by the contract, not by us. You can pay in USDT or USDC on BNB Chain, or from 6 other EVM chains through LI.FI, check any allocation without connecting a wallet, and follow purchases live on Telegram. The full 163.5M JOOB allocation was deposited before opening (sealed vault), every buyer has the same vesting, and unsold tokens will be returned to the Safe and burned in a public transaction.' },
    ],
  },
  {
    phase: '03',
    title: 'TGE & Liquidity',
    summary: 'Right after the presale closes: PancakeSwap JOOB/USDT pool with LP locked 12 months or more, unsold presale tokens burned in a public transaction, audited staking opens.',
    steps: [
      { title: 'TGE & liquidity', items: `Right after the presale closes, anyone can finalize the sale on-chain: 20% of every allocation becomes claimable, then the rest unlocks linearly over 180 days. Unsold tokens are burned in a public transaction. A JOOB/USDT pool opens on PancakeSwap at the listing price set by the public rule on our Tokenomics page, funded with part of the funds raised, with LP tokens locked 12 months or more.` },
      { title: 'First JOOB utilities', items: 'JOOB staking opens (two audited contracts already deployed): stake JOOB, earn JOOB in 30-day periods, in the Flexible pool (7-day withdrawal) or the Locked pool (30-day withdrawal). JOOB is activated on PerShare, boosts and badges arrive in the app, and Early Escrow points start rewarding real escrow usage.' },
    ],
  },
  {
    phase: '04',
    title: 'Escrow V5, Web2 & Expansion',
    summary: 'JOOB holder fee tiers, milestone payments, email sign-in and gasless payouts, AI agent tools, then multichain, co-funded escrow and JOOB governance.',
    steps: [
      { title: 'Escrow V5', items: 'JOOB holder fee tiers applied on-chain, up to a full fee waiver at the highest tier (already live as rebates since December 3, 2026). Also on-chain affiliate rewards, gasless payouts so providers do not need BNB to get paid, and verified reputation profiles that show the track record of each provider. Audited before launch.' },
      { title: 'Escrow V5.1', items: 'Milestone payments for longer projects: pay a deal in stages, release part of the funds at each step, settle amicably without a dispute, and run bulk deals for agencies managing many providers.' },
      { title: 'As easy as a Web2 app', status: 'done', items: 'Live since November 23, 2026: sign in with email or Google, no seed phrase to start, and install the app on the home screen of your phone. Wallets work as before, with the same on-chain security.' },
      { title: 'Expansion', status: 'now', items: 'Already live: a public read-only API, a pay button any website can add, a PDF receipt for every escrow, a bridge to move USDT or USDC in and out of BNB Chain from 6 other networks, and card payments for the presale and escrows (Transak, from $10). Next: one-click deposits from any chain (Escrow V5), JoobEscrow contracts on more networks and invoices for every deal.' },
      { title: 'AI agents', status: 'now', items: 'Live since December 20, 2026: a read-only MCP server at api.joobescrow.com/mcp, so AI assistants and agents can check fees, check a deal, check a wallet\'s track record and build payment links, with no key and no wallet. Agents never sign for users: funds are always locked and released in the user\'s own wallet. Next: an SDK for agents that pay people from their own wallet, with spending limits, then agents getting paid through gasless payouts and milestones (Escrow V5), and later agent-to-agent payments released on proof of delivery, audited before launch.' },
      { title: 'Joob ecosystem: co-funded escrow', items: 'With PerShare V2: several sponsors pool funds and open one JoobEscrow escrow, paid only on delivery; refunds return pro-rata in the same currency. Built on Escrow V5, audited before launch.' },
      { title: 'PerShare Distributor', items: 'A separate contract that reads PerShare contributions and pays them back pro-rata: USDT returns to contributors and several distribution rounds of the same token, which the first PerShare contract cannot do. Built on OpenZeppelin, audited before launch.' },
      { title: 'PerShare Treasury', items: 'A shared fund that stays open after the first purchase, like an investment club or an association fund, but with no treasurer holding the money. Members fund it once. Each spend is then proposed and voted separately, for example a presale ticket one month, an audit the next, then an OTC lot, and it goes out only if the vote passes. Votes are weighted by contribution, so whoever put in more weighs more. What comes back, tokens or USDT, returns to the treasury, where the group votes to reinvest it or share it pro-rata. Any member can leave at any time with their share of what has not been spent yet, and every deposit, vote, spend and return stays visible on-chain. Audited before launch.' },
      { title: 'PerShare Vault', items: 'A personal vault secured by 2 or 3 of your own wallets: funds move only when at least 2 of them approve, and only to destinations you set in advance. A refund address fixed at creation, and a delay before each transfer during which another of your wallets can cancel it. Even with 2 stolen keys, funds can only reach your own addresses. Audited before launch.' },
      { title: 'JOOB governance', items: 'JOOB holders vote on protocol decisions: new categories, fee tiers, ecosystem grants. Off-chain votes first, then on-chain governance, and staked arbitrators to settle disputes.' },
    ],
  },
];

const phaseStatus = (steps) => {
  const has = (st) => steps.some((s) => s.status === st);
  if (steps.every((s) => s.status === 'done')) return 'done';
  if (has('now') || has('done')) return 'now';
  return has('next') ? 'next' : undefined;
};

export const ROADMAP_PHASES_WITH_STATUS = ROADMAP_PHASES.map((p) => ({ ...p, status: phaseStatus(p.steps) }));

export const ROADMAP_STEPS = ROADMAP_PHASES.flatMap((p) => p.steps);
