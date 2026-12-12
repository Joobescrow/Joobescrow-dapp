import Link from 'next/link';
import { FEE_GRID_TEXT } from '../../../config/feeTiers';

// Parcours d'un deal en une page, en anglais simple (12/12/2026). Faits repris de config/faq.js
// (verifies sur UniversalServiceEscrow V4) : cancel avant acceptation, claimTimeout apres la deadline
// sans litige, Safe 3/5 pour les litiges, 50/50 apres 30 jours de litige non tranche, retrait en pull.

export const metadata = {
  title: 'How a JoobEscrow Deal Works | JoobEscrow',
  description: 'One page, plain English: how clients lock funds, how providers accept and get paid, and what happens if someone goes silent or a dispute is opened.',
  alternates: { canonical: '/how-it-works' },
};

const CLIENT = [
  ['Lock the funds', 'Open the payment link your provider sent, or create the escrow yourself. Check the provider address, the amount and the deadline, then lock USDT or USDC in the contract.'],
  ['Wait for the provider', 'The provider accepts the deal. Until then, you can cancel and get everything back.'],
  ['Release when you are happy', 'When the work is delivered, click Release. The provider can then withdraw the payment.'],
];

const PROVIDER = [
  ['Send a payment link', 'Create a link with your address, the amount and a reference, or open the deal link your client sent.'],
  ['Accept the deal', 'Connect the wallet that receives the payment and click Accept once. From now on, the client cannot cancel on their own.'],
  ['Deliver, then withdraw', 'When the client releases, open the deal and click Withdraw. The fee is taken only at this point.'],
];

const WHAT_IF = [
  ['The provider never accepts', 'The client cancels and gets the full amount back.'],
  ['The provider stops delivering', 'The client opens a dispute before the deadline.'],
  ['The client goes silent after delivery', 'After the deadline, with no dispute open, the provider claims the funds.'],
  ['Client and provider disagree', 'Either side opens a dispute. Our 3-of-5 Safe multisig splits the funds between them, from 0% to 100%.'],
  ['A dispute is never settled', 'After 30 days, either side can trigger a 50/50 split on-chain.'],
];

const FACTS = [
  ['Who holds the money?', 'An audited smart contract on BNB Chain. Not us.'],
  ['Who pays fees?', `The provider, only on the amount paid out: ${FEE_GRID_TEXT}. The client pays 0%.`],
  ['Can the team take the funds?', 'No. In a dispute, the Safe can only split the funds between client and provider.'],
];

function Steps({ title, steps }) {
  return (
    <div className="glass-panel p-6">
      <h2 className="font-bold text-2xl text-white mb-4">{title}</h2>
      <ol style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {steps.map(([t, d], i) => (
          <li key={t} style={{ display: 'flex', gap: 14, marginBottom: 18 }}>
            <span style={{ flex: '0 0 32px', height: 32, borderRadius: 16, background: 'linear-gradient(90deg,#22C55E,#A3E635)', color: '#0b0f0c', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i + 1}</span>
            <div>
              <div className="font-bold text-white">{t}</div>
              <div className="text-gray-400">{d}</div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function HowItWorksPage() {
  return (
    <div className="w-full max-w-5xl mx-auto py-16 px-4">
      <div className="text-center mb-12">
        <h1 className="text-4xl md:text-5xl font-bold mb-4">How a <span className="text-gradient">deal</span> works</h1>
        <p className="text-gray-400 text-lg">Three steps for each side. Nobody can take the money in between.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20, marginBottom: 32 }}>
        <Steps title="If you pay (client)" steps={CLIENT} />
        <Steps title="If you get paid (provider)" steps={PROVIDER} />
      </div>

      <div className="glass-panel p-6" style={{ marginBottom: 32 }}>
        <h2 className="font-bold text-2xl text-white mb-4">What if something goes wrong?</h2>
        {WHAT_IF.map(([q, a]) => (
          <div key={q} style={{ display: 'grid', gridTemplateColumns: 'minmax(180px, 1fr) 2fr', gap: 16, padding: '12px 0', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            <div className="font-bold text-white">{q}</div>
            <div className="text-gray-400">{a}</div>
          </div>
        ))}
        <p style={{ marginTop: 12 }}>
          <Link href="/how-disputes-work" className="text-emerald-400 underline hover:text-emerald-300">How disputes work →</Link>
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16, marginBottom: 32 }}>
        {FACTS.map(([q, a]) => (
          <div key={q} className="glass-panel p-5">
            <div className="font-bold text-white mb-2">{q}</div>
            <div className="text-gray-400">{a}</div>
          </div>
        ))}
      </div>

      <div className="text-center" style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
        <Link href="/try" className="btn btn-primary px-8 py-3">Try the full cycle with $1</Link>
        <Link href="/faq" className="btn px-8 py-3" style={{ border: '1px solid #22C55E', color: '#22C55E' }}>Read the FAQ</Link>
      </div>
    </div>
  );
}
