import Link from 'next/link';
import { FEE_TIERS, tierAmountLabel } from '../../../config/feeTiers';
import { JOOB_DISCOUNTS_ENABLED, JOOB_DISCOUNT_TIERS } from '../../../config/joobDiscounts';
import { PUBLIC_API_URL } from '../../../config/links';
import { WEBHOOK_EXAMPLE_PREFIX, BUSINESS_CONTACT, BUSINESS_AUDIENCES, BUSINESS_DEAL_FLOW } from '../../../config/business';

// Page B2B : escrow pour marketplaces, agences et desks OTC (decidee le 03/12/2026).
// Integration sans contrat nouveau : liens de paiement + reference prefixee + webhooks du Worker joob-api.
export const metadata = {
  title: 'Escrow for marketplaces and businesses | JoobEscrow',
  description: 'Add a non-custodial escrow to your marketplace: payment links, card payments, signed webhooks and audited smart contracts on BNB Chain. No fee for the buyer.',
  alternates: { canonical: '/business' },
};

const STEPS = [
  {
    title: 'Create a payment link',
    text: `One call to ${PUBLIC_API_URL}/paylink with the seller wallet, the amount and your order reference (ref=${WEBHOOK_EXAMPLE_PREFIX}-12345). Or add our pay button to your page.`,
  },
  {
    title: 'The buyer locks the funds',
    text: 'In USDT or USDC, by card, or from 7 networks in one signature. Email or Google sign-in works, no wallet needed. Funds stay in the audited contract, never with us.',
  },
  {
    title: 'Your server follows every step',
    text: 'A signed webhook reaches your server within about a minute: created, accepted, completed, disputed, resolved, cancelled, deadline. The seller is paid on release.',
  },
];

const WHY = [
  { title: 'Non-custodial', text: 'Funds sit in a smart contract on BNB Chain. Neither you nor we can move them outside the escrow rules.' },
  { title: 'Audited', text: 'Contracts audited by SpyWolf, verified on BscScan, owned by a 3-of-5 Safe multisig.' },
  { title: 'Fair disputes', text: 'Either side can open a dispute. The multisig settles it with a split recorded on-chain.' },
  { title: 'No fee for the buyer', text: 'The seller pays the fee on release only. No minimum fee, no wire or payout fee.' },
  { title: 'Buyers without crypto', text: 'Card payments and email or Google sign-in let anyone pay, no wallet needed.' },
  { title: 'Public track record', text: 'Every seller has an on-chain reputation page your buyers can check before paying.' },
];

const card = 'glass-panel p-5 rounded-xl';
// Colonnes en style inline : grid-cols-2/4 ne sont pas generees par la config Tailwind du site.
const feeGrid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12 };

export default function BusinessPage() {
  return (
    <div className="w-full max-w-5xl mx-auto py-16 px-4">
      <div className="text-center mb-14">
        <p className="text-sm font-bold tracking-widest mb-3" style={{ color: '#a3e635' }}>FOR MARKETPLACES AND BUSINESSES</p>
        <h1 className="text-4xl md:text-5xl font-bold mb-4">Escrow for <span className="text-gradient">your marketplace</span></h1>
        <p className="text-gray-400 text-lg max-w-3xl mx-auto">
          Protect your buyers and sellers with a non-custodial escrow on BNB Chain. Integrate with a link, follow every deal with webhooks.
        </p>
        <p className="mt-6 flex flex-wrap gap-3 justify-center">
          <a href={`mailto:${BUSINESS_CONTACT}?subject=JoobEscrow%20for%20my%20marketplace`} className="btn-primary px-6 py-3 rounded-lg font-bold">Get your partner prefix</a>
          <Link href="/try" className="px-6 py-3 rounded-lg font-bold border border-gray-600 hover:border-gray-400">Try it with $1</Link>
        </p>
      </div>

      <h2 className="text-2xl font-bold mb-6">Built for</h2>
      <div className="grid md:grid-cols-3 gap-4 mb-14">
        {BUSINESS_AUDIENCES.map((a) => (
          <div key={a.title} className={card}>
            <h3 className="font-bold text-white mb-2">{a.title}</h3>
            <p className="text-gray-400 text-sm">{a.text}</p>
          </div>
        ))}
      </div>

      <h2 className="text-2xl font-bold mb-2">The deal, step by step</h2>
      <p className="text-gray-400 mb-6">The buyer creates the escrow by paying your link. Your marketplace never holds the money.</p>
      <div className="mb-14" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
        {BUSINESS_DEAL_FLOW.map((d, i) => (
          <div key={i} className={card}>
            <div className="text-2xl font-bold mb-2" style={{ color: '#22c55e' }}>{i + 1}</div>
            <h3 className="font-bold text-white mb-2 text-sm">{d.who}</h3>
            <p className="text-gray-400 text-sm">{d.text}</p>
          </div>
        ))}
      </div>

      <h2 className="text-2xl font-bold mb-6">How to integrate</h2>
      <div className="grid md:grid-cols-3 gap-4 mb-14">
        {STEPS.map((s, i) => (
          <div key={s.title} className={card}>
            <div className="text-3xl font-bold mb-3" style={{ color: '#22c55e' }}>{String(i + 1).padStart(2, '0')}</div>
            <h3 className="font-bold text-white mb-2">{s.title}</h3>
            <p className="text-gray-400 text-sm">{s.text}</p>
          </div>
        ))}
      </div>

      <h2 className="text-2xl font-bold mb-6">Why JoobEscrow</h2>
      <div className="grid md:grid-cols-3 gap-4 mb-14">
        {WHY.map((w) => (
          <div key={w.title} className={card}>
            <h3 className="font-bold text-white mb-2">{w.title}</h3>
            <p className="text-gray-400 text-sm">{w.text}</p>
          </div>
        ))}
      </div>

      <h2 className="text-2xl font-bold mb-4">Fees</h2>
      <div className={`${card} mb-14`}>
        <h3 className="font-bold text-white mb-3">Seller fee by deal size</h3>
        <div className="mb-6" style={feeGrid}>
          {FEE_TIERS.map((t) => (
            <div key={t.bps} className="rounded-lg border border-gray-700 p-4 text-center">
              <div className="text-gray-400 text-xs mb-1">{tierAmountLabel(t)}</div>
              <div className="text-3xl font-bold" style={{ color: '#22c55e' }}>{t.bps / 100}%</div>
            </div>
          ))}
          <div className="rounded-lg border p-4 text-center" style={{ borderColor: '#a3e635' }}>
            <div className="text-gray-400 text-xs mb-1">Buyer, any amount</div>
            <div className="text-3xl font-bold" style={{ color: '#a3e635' }}>0%</div>
          </div>
        </div>
        {JOOB_DISCOUNTS_ENABLED && (
          <>
            <h3 className="font-bold text-white mb-3">JOOB holders get escrow fees back</h3>
            <div className="mb-6" style={feeGrid}>
              {JOOB_DISCOUNT_TIERS.map((d) => (
                <div key={d.minJoob} className="rounded-lg border border-gray-700 p-4 text-center">
                  <div className="text-gray-400 text-xs mb-1">{d.minJoob.toLocaleString('en-US')} JOOB held</div>
                  <div className="text-3xl font-bold" style={{ color: '#a3e635' }}>{d.pct}%</div>
                  <div className="text-gray-400 text-xs mt-1">of the fee back</div>
                </div>
              ))}
            </div>
          </>
        )}
        <p className="text-gray-400 text-sm">
          Full grid with rates read live from the contracts on the <Link href="/security#joob-discounts" className="text-gradient font-bold">security page</Link>.
          {' '}See how we compare on the <Link href="/compare" className="text-gradient font-bold">comparison page</Link>.
        </p>
      </div>

      <h2 className="text-2xl font-bold mb-4">For your developers</h2>
      <div className={`${card} mb-14`}>
        <ul className="text-gray-300 text-sm space-y-2 list-disc pl-5">
          <li>Public read-only API, no key: <a href={PUBLIC_API_URL} className="text-gradient font-bold" target="_blank" rel="noopener noreferrer">{PUBLIC_API_URL.replace('https://', '')}</a> (fees, deal status, reputation, payment links).</li>
          <li>Signed webhooks (HMAC-SHA256), retried for 2 hours, documented in <a href="/agents.md" className="text-gradient font-bold">agents.md</a>.</li>
          <li>Pay button for any page: <Link href="/pay-button" className="text-gradient font-bold">pay button generator</Link>.</li>
          <li>Free testing with the $1 demo escrow: same links, same webhooks.</li>
        </ul>
      </div>

      <div className="text-center">
        <h2 className="text-2xl font-bold mb-3">Ready to protect your deals?</h2>
        <p className="text-gray-400 mb-6">
          Write to <a href={`mailto:${BUSINESS_CONTACT}`} className="text-gradient font-bold">{BUSINESS_CONTACT}</a> with your marketplace name and webhook URL. We reply by email.
        </p>
        <Link href="/try" className="text-gradient font-bold hover:underline">Try the full cycle with $1 →</Link>
      </div>
    </div>
  );
}
