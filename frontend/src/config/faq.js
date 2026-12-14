// FAQ escrow : source unique pour /faq (reponse complete) et l'accueil (extrait = summary).
// Verifie sur UniversalServiceEscrow V4 (BscScan, lecture on-chain du 2026-10-09) :
// sorties de fonds = releaseFunds (client), cancelEscrow (avant acceptation), claimTimeout
// (prestataire, apres la deadline, sans litige), resolveDispute (Safe 3/5, partage client/prestataire),
// resolveStaleDispute (50/50 apres staleDisputeTimeout = 30 jours) ; withdraw non bloque par la pause.
import { FEE_GRID_TEXT } from './feeTiers';
import { JOOB_DISCOUNT_LINE, JOOB_DISCOUNT_RULES } from './joobDiscounts';
import { LISTING_RULE_TEXT } from './presale';
import { POOL_PCT_OF_RAISE } from './tokenomics';

export const FAQ = [
  {
    id: 'funds-safety',
    q: 'Is my money safe? Can JoobEscrow access it?',
    summary:
      'Your funds sit in an audited non-custodial smart contract, not in a JoobEscrow wallet, and the team cannot send escrowed funds to an arbitrary address. Funds leave an escrow only when the client releases them, when the client cancels before the provider accepts, when the provider claims them after the deadline with no dispute open, or when a dispute is settled between client and provider.',
    details: [
      'In a dispute, the 3-of-5 Safe multisig can only split the escrowed amount between the client and the provider (any split from 0% to 100%). If a dispute stays unresolved for 30 days, either party can call resolveStaleDispute to split it 50/50 on-chain.',
      'As with any smart contract system, residual technical risks exist.',
    ],
    link: { href: '/risks', label: 'Read the full risk disclosure' },
  },
  {
    id: 'get-paid',
    q: 'I am the provider: how do I get paid?',
    summary:
      'Three steps. 1. Open the deal link the client sent you and connect the wallet that receives the payment. 2. Click Accept once. 3. When the client releases the funds, open the deal link again, click "Withdraw in the app", connect the same wallet and click the green "Withdraw" button, then confirm in your wallet.',
    details: [
      'Released funds are credited to your address in the contract and wait there until you withdraw them. They never expire, and nobody else can withdraw them. The deal page shows the amount waiting for you.',
      'You need a little BNB in that wallet for the network fee of Accept and Withdraw (a few cents). To be told when the client releases, use the "Telegram alerts" button on the escrow, or send /withdraw to @JoobEscrowBot for these steps.',
    ],
    link: { href: '/try', label: 'Try the full cycle with $1' },
  },
  {
    id: 'disputes',
    q: 'Who resolves disputes and how?',
    summary:
      'Either party can open a dispute while the escrow is funded and share evidence. The JoobEscrow arbitration team reviews it, and the 3-of-5 Safe multisig splits the funds between client and provider (any split from 0% to 100%). If a dispute stays unresolved for 30 days, either party can call resolveStaleDispute to trigger a 50/50 split on-chain.',
    details: [
      'Both parties share their evidence (deliverables, messages, requirements). The contract can record a fingerprint (hash) of each piece of evidence on-chain; in-app evidence upload is coming.',
      'The split depends on the work delivered, for example 70% to the provider and 30% to the client.',
    ],
    link: { href: '/how-disputes-work', label: 'How disputes work' },
  },
  {
    id: 'provider-disappears',
    q: 'What happens if the provider disappears?',
    summary:
      'Every escrow has a delivery deadline set at creation. If the provider never accepts, the client can cancel and get the full deposit back. If the provider accepted but stops delivering, the client should open a dispute before the deadline: after the deadline, the provider can call claimTimeout if no dispute is open.',
    details: [
      'Once a dispute is open, the arbitration team reviews the case and the Safe decides the split. If the dispute stays unresolved for 30 days, either party can call resolveStaleDispute on-chain to split the funds 50/50.',
    ],
  },
  {
    id: 'fees',
    q: 'What fees do I pay for an escrow?',
    summary:
      `Clients pay 0% fees. Providers pay a fee based on the escrow amount: ${FEE_GRID_TEXT}. It is deducted from the provider's payout only when funds are released. There is no fee for creating or funding an escrow. ${JOOB_DISCOUNT_LINE}`,
    details: [
      JOOB_DISCOUNT_RULES,
      'The fee of each escrow is read from the smart contract before you lock the funds and recorded on-chain at creation. The full grid, with rates read live from the contracts, is on our Security page.',
      'If an escrow is cancelled before the provider accepts, the client gets a full refund (minus network gas). In a dispute, the fee applies only to the provider\'s share.',
    ],
  },
  {
    id: 'contract-bug',
    q: 'What if the smart contract has a bug?',
    summary:
      'The escrow contract is built on OpenZeppelin libraries and was audited by SpyWolf: no critical or high-severity issue, and every finding was fixed and re-checked.',
    details: [
      'It uses pull-over-push payouts, reentrancy guards and a pause switch for emergencies; dispute resolution and withdrawals of credited funds keep working even when paused. An audit reduces risk but cannot rule out every bug: only escrow amounts you can afford to lose.',
    ],
    link: { href: '/security', label: 'Security & audits' },
  },
  {
    id: 'pay-links',
    q: 'How do I get paid with JoobEscrow?',
    summary:
      'Open "Get paid" in the app and create a payment link with your address, the amount, the token (USDT or USDC), the type of deal and a reference. When your client opens it, the escrow form is already filled out for them to review, approve and lock the funds. For a permanent button on your website, use "Pay button": the amount can be fixed or left to the client.',
    details: [
      'Nothing is signed or approved automatically: the client connects their wallet, verifies the provider address and terms, and remains in control of all fields.',
      'Payment links work across all supported categories and automatically apply our tiered fee rates based on the deal amount.',
    ],
  },
  {
    id: 'messages',
    q: 'Are communications with the provider secure?',
    summary:
      'The in-app chat uses the XMTP protocol: messages are end-to-end encrypted between wallets and travel over the XMTP network, not through JoobEscrow servers.',
    details: [
      'On-chain transactions, contract interactions and wallet addresses remain publicly recorded on BNB Smart Chain.',
    ],
  },
  {
    id: 'allowed-deals',
    q: 'Can I use JoobEscrow for any kind of deal?',
    summary:
      'Categories in the app only classify deals; the contract does not check what is being traded. Some items, such as online accounts or licenses, may be restricted by the terms of the platform that issues them. You are responsible for following those terms and the laws that apply to you. We do not support or encourage deals that break them.',
    link: { href: '/terms', label: 'Read the terms of use' },
  },
];

// Presale : questions deplacees de /presale (texte complet conserve ici).
FAQ.push(
  {
    id: 'presale-price',
    q: 'How is the presale price set?',
    summary: 'By the smart contract, from a public schedule: it started at 0.001 USDT and rises by 0.0002 USDT every 2 days. You pay the price at the moment your transaction executes.',
  },
  {
    id: 'presale-claim',
    q: 'When can I claim my presale tokens?',
    summary: 'The sale currently ends on January 13, 2027 at 13:59 UTC. Anyone can then finalize it on-chain, and 20% of your allocation becomes claimable on the presale page. The remaining 80% unlocks every second over 180 days, and claims cannot be paused.',
  },
  {
    id: 'presale-claim-email',
    q: 'I bought with my email or Google account. How do I claim?',
    summary: 'Sign in again on the presale page with the same email or Google account: your wallet and your JOOB are linked to it, nothing else to keep. Claims open when the sale ends. If you lose access to that account, contact us on Telegram or at contact@joobescrow.com.',
  },
  {
    id: 'presale-safety',
    q: 'Is the presale safe?',
    summary: 'The token and presale contracts are verified on BscScan and audited by SpyWolf, with no critical, high or medium issue. The full cap was locked in the contract before the sale opened, so every allocation is covered. An audit reduces risk but does not remove it.',
  },
  {
    id: 'presale-payment',
    q: 'What can I pay with in the presale?',
    summary: 'USDT or USDC on BNB Smart Chain go straight to the contract. Other tokens (BNB, ETH, POL, AVAX, ARB, OP) from 7 EVM networks are converted by LI.FI, with fees shown before you confirm.',
  },
  {
    id: 'presale-listing',
    q: 'Will JOOB be tradable after the sale?',
    summary: `A JOOB/USDT pool on PancakeSwap is planned right after the sale: ${POOL_PCT_OF_RAISE}% of the funds raised go to the pool, and the LP tokens are locked 12 months or more. Planned pool price: ${LISTING_RULE_TEXT}. Unsold presale tokens are burned in a public on-chain transaction. After that the market sets the price, which may be lower than what you paid: only contribute what you can afford to lose.`,
  },
  {
    id: 'presale-eligibility',
    q: 'Who can join the presale?',
    summary: 'Any adult (18+). Each participant is responsible for complying with the laws of their own country. There is no refund once you buy.',
    link: { href: '/presale-terms', label: 'Presale Terms' },
  },
  {
    id: 'what-is-joob',
    q: 'What is JOOB?',
    summary:
      'JOOB is the BEP-20 token of the JoobEscrow ecosystem on BNB Smart Chain (fixed supply of 1,000,000,000). It is designed to be the key to the protocol: governance (JOOB holders vote on protocol decisions such as new categories, fee tiers and ecosystem grants), fee reductions for holders (live now as rebates: 25%, 50% or 100% of the escrow fee back from 10,000, 50,000 or 250,000 JOOB, applied on-chain with Escrow V5), JOOB staking (contract already deployed and audited by SpyWolf, opening after the TGE: stake JOOB, earn JOOB rewards, two pools with a 7-day or 30-day exit), 0% fees on PerShare (our audited collective-pool app) for holders above a threshold from the TGE, plus boosts and badges, affiliate rewards in JOOB and Early Escrow points.',
    details: [
      'These features ship progressively and are not guaranteed by a given date. JOOB gives no ownership, profit or revenue right in JoobEscrow, and using JoobEscrow escrows never requires JOOB.',
    ],
    link: { href: '/tokenomics', label: 'Tokenomics' },
  },
  {
    id: 'pay-with-sol',
    q: 'I only have SOL (Solana). Can I join the presale?',
    summary:
      'Yes, in two steps. Solana cannot pay the presale contract directly, so first swap your SOL into USDT on BNB Smart Chain, sent to your own wallet on BNB Smart Chain (for example MetaMask). A cross-chain swap such as Jumper (jumper.xyz, powered by LI.FI) can do it; check the route and fees before you confirm. Then buy on the presale page with that USDT.',
    details: [
      'Never send funds directly to the presale contract address: only purchases made through the presale page are counted.',
    ],
    link: { href: '/presale', label: 'Presale' },
  },
);

// Accueil : levee d'objections sur la presale, reponse courte et lien vers le detail.
export const HOME_FAQ = [
  {
    q: 'How do I buy JOOB?',
    summary: 'Connect your wallet on the presale page, choose the token and amount you pay with (USDT, USDC or native coins from 7 EVM networks), then confirm. Your JOOB allocation appears right away.',
    href: '/presale',
  },
  {
    q: 'Can I test the product before buying?',
    summary: 'Yes, with $1. The demo runs on a contract with the same audited code as real escrows, only with 0% fees and amounts capped at $1. Run the full cycle between two of your own wallets: lock the funds, chat through the end-to-end encrypted XMTP messaging, then release the payment.',
    href: '/try',
  },
  {
    q: 'Is it safe?',
    summary: 'The token and presale contracts are verified on BscScan and audited by SpyWolf, and the founder is KYC verified by the same firm. The full presale cap was locked in the contract before the sale opened.',
    href: '/security',
  },
];

// Reponses courtes en tete de /faq (12/12/2026) : une phrase par question, lien vers le detail.
// Memes faits que ci-dessus et que /how-it-works : rien de nouveau, pas de prix ni de rendement.
export const QUICK_FAQ = [
  {
    group: 'Escrow',
    items: [
      { q: 'What is JoobEscrow?', a: 'A smart contract on BNB Chain that holds a payment until the work is approved.', href: '/how-it-works' },
      { q: 'Who holds my money?', a: 'The audited contract, not our team.', href: '#funds-safety' },
      { q: 'What do I pay with?', a: 'USDT or USDC on BNB Chain. Card and other chains work through the bridge page.', href: '/bridge' },
      { q: 'How much does it cost?', a: 'The client pays 0%. The provider pays 5%, 3% or 2% depending on the deal size, only when paid.', href: '#fees' },
      { q: 'Can the client cancel?', a: 'Yes, until the provider accepts, with a full refund.', href: '#provider-disappears' },
      { q: 'How does the provider get paid?', a: 'The client clicks Release, then the provider clicks Withdraw.', href: '#get-paid' },
      { q: 'What if the client never releases?', a: 'After the deadline, with no dispute open, the provider claims the funds.', href: '/how-it-works' },
      { q: 'What if the work is not delivered?', a: 'The client opens a dispute before the deadline.', href: '#provider-disappears' },
      { q: 'Who settles disputes?', a: 'Our 3-of-5 Safe multisig, by splitting the funds between client and provider.', href: '#disputes' },
      { q: 'What if a dispute is never settled?', a: 'After 30 days, either side can trigger a 50/50 split on-chain.', href: '/how-disputes-work' },
      { q: 'Can I try it first?', a: 'Yes, with $1 at 0% fee, between two of your own wallets.', href: '/try' },
      { q: 'Can I trade anything?', a: 'Categories only classify deals. You follow the laws and platform terms that apply to what you trade.', href: '#allowed-deals' },
      { q: 'Is the contract audited?', a: 'Yes, by SpyWolf, with no critical or high issue.', href: '/security' },
    ],
  },
  {
    group: 'JOOB presale',
    items: [
      { q: 'How is the price set?', a: 'By the contract: it started at 0.001 USDT and rises by 0.0002 USDT every 2 days.', href: '#presale-price' },
      { q: 'When does the sale end?', a: 'January 13, 2027 at 13:59 UTC.', href: '#presale-claim' },
      { q: 'When do I get my JOOB?', a: '20% when the sale ends, the rest every second over 180 days.', href: '#presale-claim' },
      { q: 'What can I pay with?', a: 'USDT or USDC on BNB Chain, tokens from 7 EVM networks, or a card.', href: '#presale-payment' },
      { q: 'Is there a maximum buy?', a: 'No limit per wallet, only the allocation left in the contract.', href: '/presale' },
      { q: 'Is the presale audited?', a: 'Yes, token and presale contracts by SpyWolf. The full cap was locked before the sale opened.', href: '#presale-safety' },
      { q: 'What happens after the sale?', a: 'A PancakeSwap pool with LP locked 12 months or more, and unsold tokens burned.', href: '#presale-listing' },
      { q: 'Can I get a refund?', a: 'No, purchases are final.', href: '/presale-terms' },
      { q: 'Do I need JOOB to use the escrow?', a: 'No. The escrow works with USDT or USDC.', href: '#what-is-joob' },
    ],
  },
];
