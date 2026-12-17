// Page /shipped : ce qui est en ligne, date par date (le plus recent en premier). Rien d'annonce ici :
// seulement des fonctions utilisables aujourd'hui, chacune avec un lien pour l'essayer ou la verifier.
import { BSCN_ARTICLE_URL, BSCN_PR_ESCROW_URL, BSCN_PR_PERSHARE_URL, TELEGRAM_BOT_URL, PUBLIC_API_URL } from './links';

export const SHIPPED = [
  { date: '2026-12-12', title: 'JOOB staking contracts and page', desc: 'Two staking pools on the same SpyWolf-audited contract, both owned by our Safe multisig: Flexible with a 7-day exit and Locked with a 30-day exit. Stake JOOB, earn JOOB in 30-day periods. Deployed and verifiable on BscScan today, staking opens after the TGE.', href: '/staking', cta: 'See staking' },
  { date: '2026-12-03', title: 'Webhooks for marketplaces', desc: 'Marketplaces can link each escrow to their own order reference and receive a signed webhook at every step: created, accepted, completed, disputed, resolved, cancelled, deadline. Retried for 2 hours.', href: '/business', cta: 'See Business' },
  { date: '2026-12-03', title: 'Escrow fees back for JOOB holders', desc: 'Providers holding JOOB get part of their escrow fee back: 10,000 JOOB for 25%, 50,000 JOOB for 50%, 250,000 JOOB for 100%. Wallet balance, presale allocation and staked JOOB all count, for as long as you hold the tier.', href: '/security#joob-discounts', cta: 'See the fee grid' },
  { date: '2026-12-02', title: 'Pay payment links by card or another chain', desc: 'Opening a payment request link with an empty wallet now offers Pay by card and Funds on another chain directly inside the escrow form, prefilled with the missing amount and returning ready to lock.', href: '/pay', cta: 'Create a payment link' },
  { date: '2026-12-02', title: 'Global withdraw banner and reminders', desc: 'Funds ready to withdraw appear in a banner on every page of the app for one-click withdrawal, on public /u/ profiles, and via Telegram release and reminder alerts.', href: '/app', cta: 'Open the app' },
  { date: '2026-12-02', title: 'Send withdrawn funds to another network', desc: 'Right after a withdrawal on BNB Chain, you can optionally bridge the exact withdrawn amount out to Arbitrum, Base or another supported network without retyping.', href: '/app', cta: 'Open the app' },
  { date: '2026-12-02', title: 'Chain top-up straight into an escrow', desc: 'Finishing a card or cross-chain top-up from the deposit page now offers Pay someone now with the received amount and token prefilled.', href: '/pro', cta: 'Open the app' },
  { date: '2026-12-02', title: 'Pay by card', desc: 'No crypto yet? Pay by card from $10 (Transak, via thirdweb): ETH on Base is sent straight to your own wallet. Then buy JOOB, or get USDT for your escrow, in one signature with gas included.', href: '/bridge', cta: 'Open the bridge' },
  { date: '2026-12-01', title: 'Bridge in and out of BNB Chain', desc: 'Bring USDT or USDC to BNB Chain from Ethereum, Arbitrum, Base, Polygon, Optimism or Avalanche, or send them out to the token and network of your choice. Same wallet, nothing held by JoobEscrow, routes by LI.FI. A little BNB for gas is added when your wallet has none.', href: '/bridge', cta: 'Open the bridge' },
  { date: '2026-11-23', title: 'Sign in with email or Google', desc: 'Start an escrow without installing a wallet: sign in with your email or Google account, no seed phrase to write down. Wallets still work as before.', href: '/app', cta: 'Open the app' },
  { date: '2026-11-23', title: 'Install JoobEscrow on your phone', desc: 'Add JoobEscrow to your home screen from your browser and open the app like any other app.', href: '/app', cta: 'Open the app' },
  { date: '2026-11-23', title: 'QR codes for payment links and buttons', desc: 'Every payment link and pay button comes with a QR code to print or share, downloadable as an image.', href: '/pay-button', cta: 'Get your button' },
  { date: '2026-11-22', title: 'Telegram bot and personal deal alerts', desc: 'Check any deal, a wallet reputation or the fees from Telegram, and track your own wallet to get an alert when one of your escrows moves.', href: TELEGRAM_BOT_URL, cta: 'Open @JoobEscrowBot' },
  { date: '2026-11-22', title: 'Public read-only API', desc: 'Fees, deal status, wallet reputation and payment links, readable by any app. No keys, no writes.', href: PUBLIC_API_URL, cta: 'See the endpoints' },
  { date: '2026-11-22', title: 'Readable by AI assistants', desc: 'A plain summary of JoobEscrow and instructions for AI agents, so assistants can explain the escrow and build a payment link for you.', href: '/llms.txt', cta: 'Read llms.txt' },
  { date: '2026-11-19', title: 'Public reputation profiles', desc: 'Completed deals, volume, disputes and counterparties of any wallet, read from our contracts. No reviews, only on-chain facts.', href: '/u', cta: 'Check a wallet' },
  { date: '2026-11-18', title: 'PDF receipts', desc: 'A receipt for every escrow, generated from on-chain data, with links to check every value on BscScan.', href: '/deal/demo/28', cta: 'See a deal page' },
  { date: '2026-11-17', title: 'Pay button for websites and communities', desc: 'A "Pay with JoobEscrow" button for your site or bio, and a "Secure your deal" button for OTC groups, forums and marketplaces.', href: '/pay-button', cta: 'Get your button' },
  { date: '2026-11-16', title: 'Pay someone or get paid in one click', desc: 'A new app home built around two intents. Every escrow card shows who pays, who gets paid and what comes next.', href: '/app', cta: 'Open the app' },
  { date: '2026-11-15', title: 'Payment request links', desc: 'Providers send a pre-filled link. The client opens it, checks the details and locks the funds.', href: '/pay', cta: 'Create a payment link' },
  { date: '2026-11-15', title: 'Encrypted files and on-chain evidence', desc: 'Share files in the end-to-end encrypted chat. In a dispute, record the fingerprint of a file on-chain, never its content.', href: '/how-disputes-work', cta: 'How disputes work' },
  { date: '2026-11-07', title: 'Fees by deal size', desc: '5% under $1,000, 3% up to $9,999.99 and 2% from $10,000, paid by the provider. 0% for the client.', href: '/security#fees', cta: 'See the fee grid' },
  { date: '2026-10-15', title: 'JOOB presale, payable from 7 chains', desc: 'A self-hosted presale with a sealed vault, payable in USDT or USDC on BNB Chain or from 6 other EVM chains.', href: '/presale', cta: 'Open the presale' },
  { date: '2026-10-10', title: 'Team KYC by SpyWolf', desc: 'Identity verification, video statement and video interview, on top of the SpyWolf audits of our contracts.', href: '/security#team', cta: 'See security' },
  { date: '2026-10-01', title: 'The $1 demo', desc: 'Run the full escrow cycle between two of your own wallets with $1, at 0% fee, on the same audited contract.', href: '/try', cta: 'Try it with $1' },
];

export const PRESS = [
  { outlet: 'BSC News', title: 'Pool Money as a Group, Pay Only When the Group Agrees: PerShare Is Live on BNB Chain (press release, Dec 2026)', href: BSCN_PR_PERSHARE_URL },
  { outlet: 'BSC News', title: 'Pay a Stranger Online Without Trusting Them: JoobEscrow Is Live on BNB Chain (press release, Dec 2026)', href: BSCN_PR_ESCROW_URL },
  { outlet: 'BSC News', title: 'JoobEscrow and the JOOB token presale (sponsored article)', href: BSCN_ARTICLE_URL },
];
