// Pages « reponse » pour les moteurs et les assistants IA (18/12/2026).
// Faits repris de config/faq.js, how-it-works et llms.txt (escrow V4) : rien d'invente, aucun prix du JOOB.
import { FEE_GRID_TEXT } from './feeTiers';

const COMMON_FACTS = [
  'The client pays 0% fees. The provider pays ' + FEE_GRID_TEXT + ', only on the amount paid out.',
  'Amounts from 1 to 100,000 USDT or USDC on BNB Chain. Minimum delivery deadline: 3 days.',
  'Before the provider accepts, the client can cancel and get a full refund (minus network gas).',
  'In a dispute, a 3-of-5 Safe multisig can only split the funds between the two parties, from 0% to 100%. If a dispute stays unsettled for 30 days, either side can trigger a 50/50 split.',
];

export const GUIDES = [
  {
    slug: 'pay-freelancer-usdt-safely',
    title: 'How to Pay a Freelancer in USDT Safely',
    description: 'Pay a freelancer, developer or designer in USDT or USDC without sending first: lock the funds in an audited smart contract on BNB Chain and release them on delivery.',
    intro: 'Paying a freelancer you have never met in crypto has one big risk: once USDT is sent, it cannot be pulled back. If you pay first, you depend on the freelancer. If they work first, they depend on you. An escrow smart contract removes that choice.',
    sections: [
      {
        h: 'The safe way: lock first, release on delivery',
        p: [
          'With JoobEscrow, the client locks the payment in an audited smart contract before the work starts. Nobody in the middle holds the money, not even us.',
          'The freelancer sees that the funds are locked before starting. When the work is delivered, the client clicks Release, and the freelancer withdraws the payment.',
        ],
      },
      {
        h: 'Step by step',
        list: [
          'The freelancer sends a payment link with the amount and a reference, or the client creates the escrow directly.',
          'The client locks USDT or USDC. A wallet, an email or a Google login is enough, and a card can be used to buy the funds.',
          'The freelancer accepts the deal. From then on, the client cannot cancel alone.',
          'Both sides talk in an end-to-end encrypted chat and share files there.',
          'The client releases the payment on delivery. If the client goes silent after the deadline, with no dispute open, the freelancer can claim the funds.',
        ],
      },
      {
        h: 'What it costs',
        p: ['The client pays nothing. The freelancer pays a small fee on the amount received, far below the 10% to 20% that many freelance marketplaces keep.'],
      },
    ],
    faq: [
      ['Can the escrow service run away with the money?', 'No. The funds sit in a public, audited smart contract on BNB Chain. In a dispute, the multisig can only split them between the client and the freelancer.'],
      ['What if the freelancer never delivers?', 'The client opens a dispute before the deadline. Each side shares its evidence, and the funds are split based on what was delivered.'],
      ['Do both sides need a crypto wallet?', 'No. Each side can sign in with an email or a Google login instead.'],
    ],
  },
  {
    slug: 'crypto-escrow-bnb-chain',
    title: 'Crypto Escrow on BNB Chain: How It Works',
    description: 'A non-custodial USDT and USDC escrow on BNB Chain: audited contract, public deal pages, PDF receipts and disputes that can only split funds between the two parties.',
    intro: 'A crypto escrow holds a payment until both sides have done their part. On BNB Chain, JoobEscrow does it with an audited smart contract instead of a company holding the funds.',
    sections: [
      {
        h: 'Custodial vs non-custodial escrow',
        p: [
          'A custodial escrow is a company or a person who receives your money and promises to pay it out later. You have to trust them, and many scams start with a fake "trusted middleman".',
          'A non-custodial escrow is a smart contract. The rules are public code: the money can only go to the client or the provider, and nobody else can move it.',
        ],
      },
      {
        h: 'What you get on every deal',
        list: [
          'Funds locked in an audited contract (audit and team KYC by SpyWolf), verified on BscScan.',
          'A public, read-only page for the deal and a PDF receipt built from on-chain data.',
          'A public reputation profile for every wallet, built only from on-chain facts.',
          'End-to-end encrypted chat and file sharing, with file fingerprints recorded on-chain as dispute evidence.',
          'Payment links, QR codes and a Pay button for any website.',
        ],
      },
    ],
    faq: [
      ['Which tokens are supported?', 'USDT and USDC (BEP-20) on BNB Chain. Funds can be brought in from other EVM chains or bought by card.'],
      ['Who settles disputes?', 'A 3-of-5 Safe multisig, which can only split the funds between the client and the provider. After 30 days without a decision, either side can trigger a 50/50 split.'],
      ['Can I test it first?', 'Yes. The full cycle can be tried with 1 USD between two of your own wallets, at 0% fee.'],
    ],
  },
  {
    slug: 'otc-deal-without-sending-first',
    title: 'How to Do an OTC Crypto Deal Without Sending First',
    description: 'Never send first in an OTC deal: the buyer locks USDT in an escrow smart contract, the seller sends the tokens, and the buyer releases the payment.',
    intro: 'In an OTC deal between two strangers, the oldest question is who sends first. Fake middlemen and "admin deals" exploit it every day. With an escrow smart contract, the buyer never sends first and the seller never delivers blind.',
    sections: [
      {
        h: 'How it works',
        list: [
          'Buyer and seller agree on the amount and the deadline.',
          'The buyer locks the USDT or USDC in the escrow contract. The seller can check on-chain that the payment is really there.',
          'The seller sends the tokens directly to the buyer.',
          'The buyer checks the tokens and releases the payment.',
        ],
      },
      {
        h: 'What escrow covers, and what it does not',
        p: [
          'The escrow holds the payment side of the deal. It protects both sides only if the asset being sold can actually be transferred and checked, for example a token already live on BNB Chain.',
          'It cannot make a deal on a token that is not transferable yet, or on an asset the platform does not allow to sell, any safer.',
        ],
      },
    ],
    faq: [
      ['Is there a middleman holding the money?', 'No. The payment sits in a public smart contract, and nobody can move it anywhere other than to the buyer or the seller.'],
      ['What if the seller never sends the tokens?', 'The buyer opens a dispute before the deadline, and the payment is returned based on the evidence.'],
      ['Can an OTC group or desk use it for its members?', 'Yes. Groups and desks can share payment links or a Pay button, and platforms can receive signed webhooks for each deal.'],
    ],
  },
  {
    slug: 'pay-kol-safely',
    title: 'How to Pay a KOL or Crypto Marketing Agency Safely',
    description: 'Pay KOLs, influencers and marketing agencies only when the work is published: lock the budget in escrow, release on delivery.',
    intro: 'Many crypto projects have paid a KOL or an agency upfront and never seen the posts. Many KOLs have published and never been paid. Escrow fixes both sides of the problem.',
    sections: [
      {
        h: 'Lock the budget, release on publication',
        p: [
          'The project locks the agreed budget in an escrow before the campaign. The KOL can verify that the money is there, then publishes. The project releases the payment once the posts are live.',
          'We do it ourselves: our own BSC News campaign was paid through our escrow, on the same audited contract as every user.',
        ],
      },
      {
        h: 'Good practice',
        list: [
          'Write the deliverables in the deal: number of posts, dates, links.',
          'Split a long campaign into several escrows, one per delivery.',
          'Keep proof in the encrypted chat, where files can be fingerprinted on-chain.',
        ],
      },
    ],
    faq: [
      ['What if the KOL posts and the project does not release?', 'After the deadline, with no dispute open, the KOL can claim the payment.'],
      ['What if the posts are deleted or never published?', 'The project opens a dispute before the deadline, and the funds are split based on what was delivered.'],
      ['Who pays the fee?', 'The KOL or agency, on the amount received. The project pays 0%.'],
    ],
    proof: { href: '/deal/pro/2', label: 'See our BSC News campaign deal, completed on-chain' },
  },
];

export const GUIDE_FACTS = COMMON_FACTS;

export function guideBySlug(slug) {
  return GUIDES.find((g) => g.slug === slug) || null;
}
